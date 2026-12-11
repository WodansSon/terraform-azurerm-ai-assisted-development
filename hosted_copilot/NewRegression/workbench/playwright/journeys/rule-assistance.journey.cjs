const { openWorkbench, getCssTokenColor, waitForWorkbenchTooltip } = require("../helpers/workbench.cjs");
const expectedWaitingPhrases = require("../../../../workbench/assistance-waiting-phrases.json");
const expectedBrandMap = require("../../../../workbench/llm-brands.json");
const expectedNormalProfile = require("../../../../NewTools/config/workbench.json").initialModelProfiles.default;

const behaviorIds = ["WB-UX-ASSISTANCE-001"];

function workingDataOperation(request) {
  return JSON.parse(Buffer.from(request.postDataJSON().payloadBase64, "base64").toString("utf8")).operation;
}

async function assertPopupSurface(page, popup, assert) {
  const surface = await popup.evaluate(node => {
    const style = getComputedStyle(node);
    const bounds = node.getBoundingClientRect();
    return {
      shared: node.classList.contains("frosted-glass"),
      background: style.backgroundColor, blur: style.backdropFilter, opacity: style.opacity,
      border: style.borderColor, borderStyle: style.borderStyle, radius: style.borderRadius, shadow: style.boxShadow,
      extraPaintLayer: getComputedStyle(node, "::before").content !== "none",
      horizontalOverflow: node.scrollWidth > node.clientWidth, verticalOverflow: node.scrollHeight > node.clientHeight,
      normalMotion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
      layout: [bounds.x, bounds.y, bounds.width, bounds.height, node.clientWidth, node.clientHeight, node.scrollWidth, node.scrollHeight]
    };
  });
  assert(surface.shared && surface.border === "rgba(204, 204, 204, 0.2)" && surface.borderStyle === "solid"
    && surface.radius === "8px" && surface.shadow === "rgba(0, 0, 0, 0.14) 0px 0px 12px 0px",
  "Popup does not consume the shared neutral border, radius, and native shadow");
  assert(surface.background === "color(srgb 0.121569 0.121569 0.121569 / 0.8)"
    && surface.blur === "blur(12px)" && surface.opacity === "1" && !surface.extraPaintLayer && surface.normalMotion,
  "Popup lost its frosted background, opaque content, normal motion, or introduced an extra paint layer");
  assert(!surface.horizontalOverflow && !surface.verticalOverflow, "Popup surface introduced unwanted container scrollbars");
  return surface.layout;
}

async function assertPopupAccessibilityFallbacks(page, popup, assert) {
  const layout = await assertPopupSurface(page, popup, assert);
  const session = await page.context().newCDPSession(page);
  try {
    for (const feature of [
      { name: "prefers-reduced-transparency", value: "reduce" },
      { name: "forced-colors", value: "active" }
    ]) {
      await session.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "no-preference" }, feature]
      });
      const fallback = await popup.evaluate((node, feature) => {
        const style = getComputedStyle(node);
        const toast = getComputedStyle(document.getElementById("toast"));
        const bounds = node.getBoundingClientRect();
        return {
          preference: matchMedia(`(${feature.name}: ${feature.value})`).matches,
          normalMotion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
          background: style.backgroundColor, blur: style.backdropFilter, opacity: style.opacity,
          toastOpaque: toast.backdropFilter === "none" && toast.backgroundColor === style.backgroundColor,
          layout: [bounds.x, bounds.y, bounds.width, bounds.height, node.clientWidth, node.clientHeight, node.scrollWidth, node.scrollHeight]
        };
      }, feature);
      assert(fallback.preference && fallback.normalMotion && fallback.toastOpaque && fallback.blur === "none" && fallback.opacity === "1"
        && (feature.name === "forced-colors" ? fallback.background.startsWith("rgb(") : fallback.background === "rgb(31, 31, 31)"),
      `Popup did not retain an opaque fallback for ${feature.name} while preserving normal motion`);
      assert(JSON.stringify(fallback.layout) === JSON.stringify(layout),
        `Popup accessibility fallback changed geometry or scrolling for ${feature.name}`);
    }
  } finally {
    await session.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
    await session.detach();
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
  await assertPopupSurface(page, popup, assert);
}

async function assertCenteredModelPickerFooter(page, assert) {
  const layout = await page.locator(".assist-model-picker-footer").evaluate(footer => {
    if (footer.hidden) return {
      hidden: true, saveHidden: footer.querySelector("[data-assist-picker-save]").hidden,
      obsoleteLabels: Boolean(footer.querySelector("[data-assist-picker-profile], [data-assist-picker-message]"))
    };
    const picker = footer.closest(".assist-model-picker");
    const footerBounds = footer.getBoundingClientRect();
    const pickerBounds = picker.getBoundingClientRect();
    const content = [...footer.children].filter(child => !child.hasAttribute("aria-hidden") && child.getClientRects().length)
      .map(child => child.getBoundingClientRect());
    const top = Math.min(...content.map(bounds => bounds.top));
    const bottom = Math.max(...content.map(bounds => bounds.bottom));
    return {
      topGap: top - footerBounds.top - parseFloat(getComputedStyle(footer).borderTopWidth),
      bottomGap: pickerBounds.bottom - parseFloat(getComputedStyle(picker).borderBottomWidth) - bottom,
      centeredControls: content.every(bounds => Math.abs((bounds.top + bounds.bottom - top - bottom) / 2) < 0.1),
      hasStatusRow: Boolean(footer.querySelector("[data-assist-picker-message]"))
    };
  });
  if (layout.hidden) {
    assert(layout.saveHidden && !layout.obsoleteLabels, "The idle picker retained footer controls or obsolete profile labels");
    return;
  }
  assert(Math.abs(layout.topGap - 10) < 0.1 && Math.abs(layout.bottomGap - 10) < 0.1
    && layout.centeredControls && !layout.hasStatusRow,
  "Model picker footer lost balanced 10px spacing, centered controls, or retained the obsolete status row");
}

async function assertModelPickerAnchor(page, assert) {
  await page.waitForFunction(() => {
    const picker = document.getElementById("assist-model-picker")?.getBoundingClientRect();
    const anchor = document.querySelector("[data-assist-model]")?.getBoundingClientRect();
    return picker && anchor && Math.abs(picker.bottom - anchor.top) < 0.1;
  });
  assert(await page.locator("#assist-model-picker").evaluate(node => {
    const bounds = node.getBoundingClientRect();
    return bounds.left >= 12 && bounds.right <= innerWidth - 12 && bounds.top >= 12;
  }), "Flush model picker escaped its viewport insets");
}

async function assertModelPickerRows(page, assert) {
  const picker = page.locator("#assist-model-picker");
  await page.mouse.move(0, 0);
  const [success, accent, muted, warning] = await Promise.all(
    ["--success", "--accent", "--muted", "--warning-foreground"].map(token => getCssTokenColor(page, token)));
  const idle = await picker.evaluate(node => {
    const selected = node.querySelector(".assist-model-row.is-selected");
    const retiring = node.querySelector(".llm-status-retiring");
    const retired = node.querySelector('[data-retirement-status="2"]');
    return {
      selectedBackground: getComputedStyle(selected).backgroundColor,
      selectedOutline: getComputedStyle(selected).outlineStyle,
      check: getComputedStyle(selected.querySelector(".assist-model-check")).color,
      configured: getComputedStyle(selected.querySelector(".assist-model-detail")).color,
      hidden: [...node.querySelectorAll(".assist-model-detail, [data-assist-picker-configure]")]
        .every(item => getComputedStyle(item).visibility === "hidden"),
      names: [...node.querySelectorAll(".assist-model-name")].every(item => getComputedStyle(item).fontSize === "13px"),
      warning: getComputedStyle(retiring.querySelector(".llm-retirement-warning")).color,
      name: getComputedStyle(retiring.querySelector(".assist-model-name")).color,
      pills: [retiring, retired].map(row => {
        const pill = row.querySelector(".llm-retirement-status");
        const style = getComputedStyle(pill);
        const label = pill.firstElementChild;
        const labelStyle = getComputedStyle(label);
        const bounds = pill.getBoundingClientRect();
        const labelBounds = label.getBoundingClientRect();
        return { color: style.color, fill: style.backgroundColor, border: style.borderColor,
          weight: style.fontWeight, size: style.fontSize, lineHeight: style.lineHeight,
          height: bounds.height, labelSize: labelStyle.fontSize, labelWeight: labelStyle.fontWeight,
          gapDifference: Math.abs(labelBounds.top - bounds.top - (bounds.bottom - labelBounds.bottom)),
          labelPosition: labelStyle.position, labelTransform: labelStyle.transform };
      }),
      chevron: getComputedStyle(retiring.querySelector("[data-assist-picker-configure]")).color,
      ordinaryChevron: getComputedStyle(selected.querySelector("[data-assist-picker-configure]")).color,
      retiringHeight: retiring.getBoundingClientRect().height,
      nameGap: retiring.querySelector(".llm-retirement-status").getBoundingClientRect().left
        - retiring.querySelector(".assist-model-name").getBoundingClientRect().right,
      retiredSelectable: retired.querySelector("[data-assist-picker-model]").getAttribute("aria-disabled") === "false"
        && retired.querySelector(".llm-retirement-status").textContent === "Retired"
    };
  });
  assert(idle.selectedBackground === "rgba(0, 0, 0, 0)" && idle.selectedOutline === "none" && idle.check === success
    && idle.configured === accent && idle.hidden, "Selection styling is not independent of hover and keyboard focus");
  assert(idle.names && Math.abs(idle.retiringHeight - 28) < 0.1 && Math.abs(idle.nameGap - 12) < 0.1,
    `Retiring rows must keep their 28px height and 12px name-to-pill gap: ${JSON.stringify(idle)}`);
  assert(idle.pills.every((pill, index) => pill.color === "rgb(255, 255, 255)" && pill.weight === "600"
    && pill.size === (index === 0 ? "12px" : "11px") && pill.lineHeight === (index === 0 ? "16px" : "14px")
    && Math.abs(pill.height - (index === 0 ? 24 : 18)) < 0.1
    && pill.labelSize === pill.size && pill.labelWeight === "600" && pill.gapDifference < 0.1
    && pill.labelPosition === "static" && pill.labelTransform === "none"
    && pill.fill === (index === 0 ? "rgb(73, 56, 18)" : "rgb(74, 37, 43)")
    && pill.border === (index === 0 ? "rgb(214, 157, 19)" : "rgb(216, 93, 101)")),
  `Retiring and Retired pills lost their expected sizes, palettes, or centered labels: ${JSON.stringify(idle.pills)}`);
  assert(idle.warning === warning && idle.name === warning
    && idle.chevron === idle.ordinaryChevron && idle.chevron === muted && idle.retiredSelectable,
    "Retirement styling changed ordinary chevrons or model availability");
  const retiring = picker.locator(".llm-status-retiring");
  await retiring.scrollIntoViewIfNeeded();
  const bounds = await retiring.boundingBox();
  await page.mouse.move(bounds.x + bounds.width - 8, bounds.y + bounds.height / 2);
  const hover = await retiring.evaluate(node => ({
    effort: getComputedStyle(node.querySelector(".assist-model-detail")).visibility,
    chevron: getComputedStyle(node.querySelector("[data-assist-picker-configure]")).visibility,
    color: getComputedStyle(node.querySelector(".assist-model-detail")).color,
    label: node.querySelector(".assist-model-detail").textContent,
    source: node.querySelector(".assist-model-detail").dataset.effortSource
  }));
  assert(hover.effort === "visible" && hover.chevron === "visible" && hover.color === muted
    && hover.label === "Low" && hover.source === "fallback", "Whole-row hover lost the supported fallback effort or its independent muted color");
  await page.mouse.move(0, 0);
}

async function assertReadOnlyComposer(page, assert) {
  const context = page.locator(".assist-chat-context");
  await page.evaluate(() => syncTruncationTooltips());
  const presentation = await context.evaluate(node => {
    const style = getComputedStyle(node);
    const label = node.querySelector(".assist-chat-context-label");
    const labelStyle = getComputedStyle(label);
    return {
      informational: node.getAttribute("role") === "group" && node.getAttribute("aria-label") === "Current Hosted rule context"
        && !node.querySelector("button, [role='button'], [tabindex]") && !node.hasAttribute("tabindex"),
      sharedTooltip: node.dataset.workbenchTooltip === label.textContent && !node.closest("[title]")
        && !node.querySelector("[title], [data-workbench-tooltip], [data-truncation-tooltip]"),
      iconVisible: Boolean(node.querySelector(":scope > svg")?.getClientRects().length),
      solid: style.borderStyle === "solid",
      neutral: labelStyle.color === style.color && labelStyle.fontWeight === "400" && labelStyle.fontStyle === "italic",
      defaultCursor: style.cursor === "default",
      conditionalEllipsis: labelStyle.whiteSpace === "nowrap" && labelStyle.overflow === "hidden"
        && labelStyle.textOverflow === "ellipsis" && getComputedStyle(label, "::after").content === "none"
    };
  });
  assert(presentation.informational && presentation.sharedTooltip && presentation.iconVisible,
    `The context chip exposed unavailable actions or lost its shared full-label tooltip: ${JSON.stringify(presentation)}`);
  assert(presentation.solid && presentation.neutral && presentation.defaultCursor && presentation.conditionalEllipsis,
    `The context chip lost its informational styling or conditional single-line ellipsis: ${JSON.stringify(presentation)}`);
  assert(await page.locator(".assist-goal").getAttribute("placeholder") === "Chat with Copilot",
    "The assistance composer did not use the shared Chat with Copilot placeholder");
  const highlight = await getCssTokenColor(page, "--accent-soft");
  await page.mouse.move(0, 0);
  await context.hover({ position: { x: 3, y: 3 } });
  await waitForWorkbenchTooltip(page);
  const tooltip = await context.evaluate(node => {
    const tooltip = document.getElementById("status-surface-tooltip");
    const bounds = tooltip.getBoundingClientRect();
    return {
      fullLabel: tooltip.textContent === node.querySelector(".assist-chat-context-label").textContent,
      aboveGap: node.getBoundingClientRect().top - bounds.bottom,
      expectedGap: getWorkbenchPixelMetric("--tooltip-gap"),
      contained: bounds.top >= getWorkbenchPixelMetric("--tooltip-viewport-inset")
        && bounds.left >= getWorkbenchPixelMetric("--tooltip-viewport-inset")
        && bounds.right <= innerWidth - getWorkbenchPixelMetric("--tooltip-viewport-inset")
    };
  });
  assert(tooltip.fullLabel && Math.abs(tooltip.aboveGap - tooltip.expectedGap) < 1 && tooltip.contained,
    `The context chip did not show its complete label above the padding hover target: ${JSON.stringify(tooltip)}`);
  const paddingHover = await context.evaluate(node => getComputedStyle(node).backgroundColor);
  await context.locator(".assist-chat-context-label").hover();
  assert(paddingHover === highlight && await context.evaluate(node => getComputedStyle(node).backgroundColor) === highlight,
    "The context chip did not highlight its complete surface with the shared gray fill");
  assert(await page.locator("#status-surface-tooltip").textContent() === await context.locator(".assist-chat-context-label").textContent(),
    "Hovering the context label replaced its full-chip tooltip");
  await page.mouse.move(0, 0);
  await page.waitForFunction(() => !document.getElementById("status-surface-tooltip").classList.contains("visible"));
  assert(await context.evaluate(node => getComputedStyle(node).backgroundColor) === "rgba(0, 0, 0, 0)",
    "The read-only context chip retained its hover fill after pointer exit");
}

async function assertContextChipTruncation(page, assert) {
  const saved = await page.evaluate(() => ({
    title: getRuleAssistanceTarget().title,
    width: ruleAssistanceSidebarWidth,
    session: JSON.stringify(state.session)
  }));
  const title = "A longer <Rule & context> title stays complete when the sidebar changes width";
  const context = page.locator(".assist-chat-context");
  const resizer = page.locator("#assist-sidebar-resizer");
  const measure = () => context.evaluate(node => {
    const label = node.querySelector(".assist-chat-context-label");
    const range = document.createRange();
    range.selectNodeContents(label);
    const lines = [...range.getClientRects()];
    const composer = node.closest(".assist-chat-composer");
    return {
      text: label.textContent,
      tooltip: node.dataset.workbenchTooltip,
      overflow: label.scrollWidth > label.clientWidth,
      singleLine: lines.length > 0 && lines.every(line => Math.abs(line.top - lines[0].top) < 1),
      height: node.getBoundingClientRect().height,
      contained: node.getBoundingClientRect().right <= composer.getBoundingClientRect().right
        - parseFloat(getComputedStyle(composer).paddingRight) + 1,
      noMarkup: !label.querySelector("*")
    };
  });
  try {
    await page.evaluate(title => {
      getRuleAssistanceTarget().title = title;
      renderRuleAssistanceSidebar();
    }, title);
    await resizer.press("Home");
    await page.evaluate(() => syncTruncationTooltips());
    const narrow = await measure();
    assert(narrow.overflow && narrow.singleLine && narrow.contained && narrow.noMarkup
      && narrow.text === title && narrow.tooltip === title,
      `The narrow context chip wrapped, escaped its composer, or lost its complete literal label: ${JSON.stringify(narrow)}`);
    await context.hover({ position: { x: 3, y: 3 } });
    await waitForWorkbenchTooltip(page);
    assert(await page.locator("#status-surface-tooltip").textContent() === title,
      "The truncated context tooltip lost or interpreted part of the full issue title");
    await context.locator(".assist-chat-context-label").hover();
    await waitForWorkbenchTooltip(page);
    const ownership = await context.evaluate(node => ({
      wholeChip: workbenchTooltip.owner === node && !node.querySelector("[data-truncation-tooltip]"),
      above: Math.abs(node.getBoundingClientRect().top
        - document.getElementById("status-surface-tooltip").getBoundingClientRect().bottom
        - getWorkbenchPixelMetric("--tooltip-gap")) < 1
    }));
    assert(ownership.wholeChip && ownership.above,
      `Hovering the truncated context label replaced the chip's above-only tooltip: ${JSON.stringify(ownership)}`);
    await resizer.press("End");
    const wide = await measure();
    await resizer.press("Home");
    const narrowedAgain = await measure();
    assert(!wide.overflow && wide.singleLine && wide.contained && wide.text === title && wide.tooltip === title
      && narrowedAgain.overflow && narrow.height === wide.height && narrow.height === narrowedAgain.height,
      `Context truncation did not follow available sidebar width without wrapping: ${JSON.stringify({ narrow, wide, narrowedAgain })}`);
  } finally {
    await page.evaluate(saved => {
      getRuleAssistanceTarget().title = saved.title;
      setAssistanceSidebarWidth(saved.width);
      renderRuleAssistanceSidebar();
    }, saved);
    await page.mouse.move(0, 0);
    await page.waitForFunction(() => !document.getElementById("status-surface-tooltip").classList.contains("visible"));
  }
  assert(await context.getAttribute("data-workbench-tooltip") === saved.title
    && await page.evaluate(() => JSON.stringify(state.session)) === saved.session,
    "Context-title changes left a stale tooltip or changed saved decisions");
}

async function exerciseModelPicker(page, assert) {
  const base = { model: "gpt-fixture-default", reasoningEffort: "high" };
  const models = [
    ...Array.from({ length: 12 }, (_, index) => ({ model: `claude-fixture-${index}`, reasoningEfforts: ["medium"], retirementStatusId: 0 })),
    { model: base.model, reasoningEfforts: ["low", "medium", "high", "xhigh"], retirementStatusId: 0 },
    { model: "grok-fixture-model", reasoningEfforts: ["low"], retirementStatusId: 1 },
    { model: "claude-fixture-retired", reasoningEfforts: ["high"], retirementStatusId: 2 }
  ];
  const configuration = {
    revision: 0, profiles: { default: base, ruleEvaluation: base },
    effectiveProfiles: Object.fromEntries(["default", "ruleEvaluation", "chat-details", "assessment-details", "rule-issue"].map(name => [name, { ...base }])),
    chatProfiles: Object.fromEntries([["candidate-sources", "chat-details"], ["assessment-results", "assessment-details"], ["rule-issues", "rule-issue"]]
      .map(([view, profile]) => [view, { ...base, profile, inherited: true }]))
  };
  let failSave = false;
  let holdSave = false;
  let releaseSave;
  let announceSave;
  const saveStarted = new Promise(resolve => { announceSave = resolve; });
  let saves = 0;
  let cacheReads = 0;
  let refreshes = 0;
  let holdRefresh = false;
  let releaseRefresh;
  let announceRefresh;
  const refreshStarted = new Promise(resolve => { announceRefresh = resolve; });
  const runtimeHandler = async route => {
    const response = await route.fetch();
    const runtime = await response.json();
    return route.fulfill({ response, json: {
      ...runtime, ruleAssistance: { ...runtime.ruleAssistance, ...base,
        profiles: Object.fromEntries(Object.entries(configuration.chatProfiles).map(([view, profile]) =>
          [view, { ...runtime.ruleAssistance.profiles[view], ...profile }])) }
    } });
  };
  const modelHandler = async route => {
    const request = JSON.parse(Buffer.from(route.request().postDataJSON().payloadBase64, "base64").toString("utf8"));
    if (["cached-model-options", "model-options"].includes(request.operation)) {
      if (request.operation === "cached-model-options") cacheReads++;
      else {
        refreshes++;
        if (holdRefresh) await new Promise(resolve => { releaseRefresh = resolve; announceRefresh(); });
      }
      return route.fulfill({ json: { value: { configuration, models } } });
    }
    if (request.operation !== "save-model-profile") return route.continue();
    assert(request.args.expectedRevision === configuration.revision
      && request.args.profile === "chat-details", "Picker saved an unexpected operation, revision, or chat panel");
    saves++;
    if (holdSave) await new Promise(resolve => { releaseSave = resolve; announceSave(); });
    if (failSave) return route.fulfill({ status: 409, json: { error: { message: "Synthetic stale model configuration" } } });
    const settings = request.args.settings || base;
    configuration.revision++;
    configuration.effectiveProfiles["chat-details"] = settings;
    if (request.args.settings) configuration.profiles["chat-details"] = settings;
    else delete configuration.profiles["chat-details"];
    configuration.chatProfiles["candidate-sources"] = { ...settings, profile: "chat-details", inherited: request.args.settings === null };
    return route.fulfill({ json: { value: configuration } });
  };
  await page.evaluate(({ base, configuration }) => {
    globalThis.__composerFixture = {
      runtime: globalThis.__HOSTED_RULE_WORKBENCH__, options: assistanceModelOptions,
      configuration: assistanceModelConfiguration, optionsError: assistanceModelOptionsError,
      input: ruleAssistance.input, draft: ruleAssistance.modelSelectionDraft, error: ruleAssistance.modelSelectionError
    };
    const runtime = globalThis.__HOSTED_RULE_WORKBENCH__;
    globalThis.__HOSTED_RULE_WORKBENCH__ = { ...runtime, ruleAssistance: { ...runtime.ruleAssistance, ...base,
      profiles: Object.fromEntries(Object.entries(configuration.chatProfiles).map(([view, profile]) =>
        [view, { ...runtime.ruleAssistance.profiles[view], ...profile }])) } };
    assistanceModelOptions = null;
    assistanceModelConfiguration = null;
    assistanceModelOptionsError = "";
    delete ruleAssistance.modelSelectionDraft;
    delete ruleAssistance.modelSelectionError;
    syncAssistanceModelProfile();
  }, { base, configuration });
  await page.route("**/runtime-config", runtimeHandler);
  await page.route("**/working-data", modelHandler);
  try {
    const input = page.locator(".assist-goal");
    await input.fill("Pending composer question");
    const model = page.locator("[data-assist-model]");
    const effort = page.locator("[data-assist-effort]");
    await model.hover();
    await waitForWorkbenchTooltip(page);
    assert(await page.locator("#status-surface-tooltip").textContent() === "GPT-Fixture Default"
      && !await model.locator("[title]").count(), "The model tooltip exposed an internal model ID instead of the display name");
    assert(await model.evaluate(node => getComputedStyle(node.parentElement).backgroundColor === "rgb(37, 38, 39)"
      && getComputedStyle(node).backgroundColor === "rgb(54, 55, 56)"
      && !node.querySelector('use[href$="#codicon-chevron-down"]')), "Model hover lost the shared highlight or added a model-name chevron");
    await effort.hover();
    await waitForWorkbenchTooltip(page);
    assert(await page.locator("#status-surface-tooltip").evaluate(node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return node.textContent === "GPT-Fixture Default details, Effort Level: High, Chat LLM Settings: Default"
        && getComputedStyle(node).textTransform === "none" && range.getClientRects().length === 1;
    }), "The effort tooltip lost its comma-separated details, settings status, casing, or single-line layout");
    await effort.locator("[data-assist-settings-label]").hover();
    assert(await effort.evaluate(node => workbenchTooltip.owner === node), "The settings label does not share the effort tooltip");
    assert(await effort.evaluate(node => getComputedStyle(node.parentElement).backgroundColor === "rgb(37, 38, 39)"
      && getComputedStyle(node).backgroundColor === "rgb(54, 55, 56)"), "Effort hover does not highlight both segments");
    const pageScroll = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
    await model.click();
    const picker = page.locator("#assist-model-picker");
    await picker.locator("[data-assist-picker-model]").first().waitFor();
    await page.waitForFunction(() => !assistanceModelOptionsLoading);
    assert(cacheReads === 1 && refreshes === 0 && saves === 0, "Opening model choices rediscovered models or changed saved settings");
    await assertPopupAccessibilityFallbacks(page, picker, assert);
    assert(await picker.evaluate((node, before) => {
      const list = node.querySelector(".assist-model-list");
      const selected = list.querySelector('[aria-checked="true"]');
      const bounds = list.getBoundingClientRect();
      const row = selected.getBoundingClientRect();
      return list.scrollTop > 0 && row.top >= bounds.top && row.bottom <= bounds.bottom
        && document.activeElement === selected && scrollX === before.x && scrollY === before.y;
    }, pageScroll), "Opening did not reveal the selected model within its list without moving the page or changing native selected-row focus");
    await assertModelPickerRows(page, assert);
    await assertCenteredModelPickerFooter(page, assert);
    await assertModelPickerAnchor(page, assert);
    assert(await page.locator(".assist-model-controls").evaluate(node =>
      ["[data-assist-model-label]", "[data-assist-effort-label]", "[data-assist-settings-label]"].every(selector => {
        const style = getComputedStyle(node.querySelector(selector));
        return style.fontSize === "12px" && style.lineHeight === "16px";
      }) && node.querySelector("[data-assist-settings-label]").textContent === "Default"),
    "Composer model, effort, or settings labels lost their compact typography or default status");
    const searchToggle = picker.locator("[data-assist-picker-search-toggle]");
    const refresh = picker.locator("[data-assist-picker-refresh]");
    assert(await searchToggle.getAttribute("data-workbench-tooltip") === "Search models"
      && await refresh.getAttribute("data-workbench-tooltip") === "Refresh supported model choices",
    "Picker icon tooltips lost their shared owners");
    assert(await refresh.evaluate(node => node.querySelector('use[href$="#custom-restore"]')
      && getComputedStyle(node.querySelector("svg")).animationName === "none"
      && Math.abs(node.querySelector("svg").getBoundingClientRect().top
        - node.parentElement.querySelector("[data-assist-picker-search-toggle] svg").getBoundingClientRect().top + 2) < 0.1),
    "Refresh lost its stationary Restore glyph or 2px optical alignment");
    await searchToggle.hover();
    await waitForWorkbenchTooltip(page);
    assert(await page.locator("#status-surface-tooltip").textContent() === "Search models", "Search tooltip did not render");
    await refresh.hover();
    await waitForWorkbenchTooltip(page);
    assert(await page.locator("#status-surface-tooltip").textContent() === "Refresh supported model choices", "Refresh tooltip did not render");
    await picker.locator(".assist-model-list").evaluate(node => { node.scrollTop = 0; });
    await page.evaluate(() => syncAssistanceModelPicker());
    assert(await picker.locator(".assist-model-list").evaluate(node => node.scrollTop === 0),
      "An ordinary render reset the user's list scroll position");
    await page.evaluate(() => {
      __composerFixture.refreshFrames = [];
      __composerFixture.progressObserver = new MutationObserver(() => {
        const progress = document.querySelector(".assist-model-picker-progress");
        if (!progress) return;
        __composerFixture.progressObserver.disconnect();
        const sample = () => {
          const style = getComputedStyle(progress);
          const border = progress.querySelector(".waiting-panel-border");
          __composerFixture.refreshFrames.push({
            offset: parseFloat(getComputedStyle(border, "::before").maskPosition),
            length: parseFloat(style.getPropertyValue("--waiting-panel-length")),
            width: progress.getBoundingClientRect().width
          });
          if (__composerFixture.refreshFrames.length < 3) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      __composerFixture.progressObserver.observe(document.getElementById("assist-model-picker"), { childList: true, subtree: true });
    });
    holdRefresh = true;
    await refresh.click();
    await refreshStarted;
    await page.waitForFunction(() => document.querySelector(".assist-model-picker-progress")?.hasAttribute("data-waiting-panel-ready"));
    const progress = picker.locator(".assist-model-picker-progress");
    const motion = await progress.evaluate(node => ({
      height: node.getBoundingClientRect().height,
      top: node.getBoundingClientRect().top,
      dividerTop: node.parentElement.getBoundingClientRect().bottom - parseFloat(getComputedStyle(node.parentElement).borderBottomWidth),
      animation: getComputedStyle(node).animationName,
      palette: getComputedStyle(node).getPropertyValue("--waiting-panel-palette"),
      progress: getComputedStyle(node).getPropertyValue("--waiting-panel-progress")
    }));
    assert(Math.abs(motion.height - 1) < 0.1 && Math.abs(motion.top - motion.dividerTop) < 0.1
      && motion.animation === "waiting-panel-chase" && motion.palette.startsWith("linear-gradient"),
    "Refresh did not reuse the shared chase as a one-pixel divider below the header");
    await page.waitForFunction(() => __composerFixture.refreshFrames.length === 3);
    assert(await page.evaluate(() => {
      const [first, , last] = __composerFixture.refreshFrames;
      return first.offset < 0 && first.offset + first.length * 3 / 7 < first.width * 0.1 && last.offset > first.offset;
    }), "The refresh trail did not enter progressively from offscreen left under normal motion");
    await page.waitForFunction(previous => getComputedStyle(document.querySelector(".assist-model-picker-progress"))
      .getPropertyValue("--waiting-panel-progress") !== previous, motion.progress);
    assert(await picker.evaluate(node => node.getAttribute("aria-busy") === "true"
      && [...node.querySelectorAll("button")].every(button => button.getAttribute("aria-disabled") === "true")),
    "Refresh did not gate picker actions for its actual pending request");
    await assertCenteredModelPickerFooter(page, assert);
    await picker.locator('[data-assist-picker-model="gpt-fixture-default"]').press("Escape");
    assert(!await picker.count() && await model.isDisabled() && await input.evaluate(node => document.activeElement === node),
      "Dismissed refresh did not retain busy controls and return focus to the composer");
    releaseRefresh();
    holdRefresh = false;
    await page.waitForFunction(() => !assistanceModelOptionsLoading && !document.querySelector(".assist-model-picker-progress"));
    assert(await page.locator("#toast.visible #toast-message").textContent() === "Supported model choices refreshed and saved.",
      "Refresh completion lost its confirmed toaster feedback");
    await model.click();
    assert(cacheReads === 1 && refreshes === 1 && saves === 0 && !await picker.locator(".assist-model-picker-progress").count(),
      "Reopening after refresh repeated discovery, changed a profile or retained a stale progress divider");
    await assertModelPickerAnchor(page, assert);
    await picker.locator(".assist-model-picker-leading").click();
    assert(await picker.evaluate(node => document.activeElement === node && node.tabIndex === -1),
      "Clicking the picker header did not retain keyboard focus without adding a Tab stop");
    await page.keyboard.press("Escape");
    assert(!await picker.count() && await input.evaluate(node => document.activeElement === node),
      "Escape from the picker background did not dismiss to the composer");
    await model.click();
    const searchLayout = await picker.evaluate(node => ({
      height: node.getBoundingClientRect().height,
      searchX: node.querySelector("[data-assist-picker-search-toggle]").getBoundingClientRect().x,
      refreshX: node.querySelector("[data-assist-picker-refresh]").getBoundingClientRect().x
    }));
    await searchToggle.click();
    const search = picker.locator("[data-assist-picker-search]");
    assert(await picker.evaluate((node, before) => {
      const input = node.querySelector("[data-assist-picker-search]");
      return node.querySelector(".assist-model-picker-provider").hidden && !input.hidden && document.activeElement === input
        && node.querySelector(".assist-model-picker-leading").contains(input)
        && node.getBoundingClientRect().height === before.height
        && node.querySelector("[data-assist-picker-search-toggle]").getBoundingClientRect().x === before.searchX
        && node.querySelector("[data-assist-picker-refresh]").getBoundingClientRect().x === before.refreshX;
    }, searchLayout), "Search did not replace Copilot in a fixed header slot without shifting the picker or its actions");
    await search.pressSequentially("grok");
    await search.press("Control+z");
    const undoneQuery = await search.inputValue();
    const undoMatches = await picker.locator("[data-assist-picker-model]").count();
    assert(undoneQuery !== "grok" && undoMatches === models.filter(model => model.model.includes(undoneQuery)).length
      && await input.inputValue() === "Pending composer question" && saves === 0,
    `Native Search undo did not update only the query and its filter: ${JSON.stringify({ undoneQuery, undoMatches })}`);
    await search.press("Control+Shift+z");
    assert(await search.inputValue() === "grok" && await picker.locator("[data-assist-picker-model]").count() === 1,
      "Native Search redo did not restore the filter");
    await searchToggle.click();
    assert(await search.isHidden() && await search.inputValue() === ""
      && await picker.locator("[data-assist-picker-model]").count() === models.length,
    "Hiding Search left an invisible query filter");
    await searchToggle.click();
    assert(await search.inputValue() === "" && await search.evaluate(node => document.activeElement === node),
      "Reopening Search did not start empty and focused");
    await search.fill("grok");
    await search.press("Escape");
    assert(await search.isHidden() && await search.inputValue() === ""
      && await picker.locator("[data-assist-picker-model]").count() === models.length
      && await picker.evaluate(node => document.activeElement === node.querySelector('[data-assist-picker-model][aria-checked="true"]')),
    "First Escape did not clear and hide Search while retaining focus in the full model list");
    await page.keyboard.press("Escape");
    assert(!await picker.count() && await input.evaluate(node => document.activeElement === node),
      "Second Escape did not close the picker and focus the composer");
    await model.click();
    await page.locator("#search-input").click();
    assert(!await picker.count() && await page.locator("#search-input").evaluate(node => document.activeElement === node),
      "Outside-click dismissal stole focus from the clicked field");
    await model.click();
    await picker.locator('[data-assist-picker-model="gpt-fixture-default"]').press("ArrowRight");
    await picker.locator('[data-assist-picker-effort="medium"]').waitFor();
    assert(await picker.locator('[data-assist-picker-effort="high"]').evaluate(node => document.activeElement === node)
      && saves === 0, "Keyboard configuration did not use the shared action or changed the saved model");
    await page.evaluate(() => {
      const picker = document.getElementById("assist-model-picker");
      __composerFixture.controls = [...document.querySelectorAll("[data-assist-model], [data-assist-effort], #assist-model-picker button")];
      __composerFixture.popup = picker;
      __composerFixture.bounds = picker.getBoundingClientRect().toJSON();
      __composerFixture.removedControls = 0;
      __composerFixture.observer = new MutationObserver(records => {
        for (const record of records) for (const removed of record.removedNodes) {
          if (__composerFixture.controls.some(control => removed === control || removed.contains?.(control))) __composerFixture.removedControls++;
        }
      });
      __composerFixture.observer.observe(document.querySelector(".assist-chat-composer"), { childList: true, subtree: true });
      __composerFixture.observer.observe(picker, { childList: true, subtree: true });
    });
    await page.evaluate(() => {
      dismissNotification();
      setSaveIndicator("Previous confirmed save", { icon: "check-compact" });
    });
    holdSave = true;
    const medium = picker.locator('[data-assist-picker-effort="medium"]');
    await medium.click();
    await saveStarted;
    await page.waitForFunction(() => ruleAssistance.modelSelectionSaving);
    assert(await medium.evaluate(node => document.activeElement === node && node.getAttribute("aria-disabled") === "true"),
      "Pending effort save discarded focus or failed to gate repeated selection");
    assert(await picker.evaluate(node => Math.abs(node.getBoundingClientRect().top - __composerFixture.bounds.top) < 0.1
      && Math.abs(node.getBoundingClientRect().height - __composerFixture.bounds.height) < 0.1), "Saving an effort shifted the picker");
    assert(!await page.locator("#toast.visible").count()
      && !await page.locator("[data-assist-model-status]:visible").count()
      && await effort.locator("[data-assist-effort-label]").textContent() === "Medium"
      && await page.locator("#save-indicator").textContent() === "Previous confirmed save",
    "Pending cached selection showed save ceremony, delayed its UI update, or claimed an unconfirmed save");
    assert(typeof releaseSave === "function", "The fixture did not capture the effort save");
    releaseSave();
    holdSave = false;
    await page.waitForFunction(() => !ruleAssistance.modelSelectionSaving);
    assert(await medium.getAttribute("aria-pressed") === "true"
      && await medium.evaluate(node => document.activeElement === node), "Effort save lost its selected state or focused button");
    assert(await effort.locator("[data-assist-settings-label]").textContent() === "User defined"
      && await effort.getAttribute("data-workbench-tooltip") === "GPT-Fixture Default details, Effort Level: Medium, Chat LLM Settings: User Defined",
    "An explicit effort override did not update the composer's status and details tooltip");
    assert(!await page.locator("#toast.visible").count()
      && (await page.locator("#save-indicator").textContent()).startsWith("Saved ")
      && await page.locator("#save-indicator").evaluate(node => node.parentElement.dataset.workbenchTooltip === "Save Status"),
    "Successful cached selection did not quietly confirm backend persistence in the shared statusbar");
    await medium.click();
    assert(saves === 1, "Selecting the current explicit effort sent another save");
    failSave = true;
    await picker.locator('[data-assist-picker-effort="high"]').click();
    await page.waitForFunction(() => Boolean(ruleAssistance.modelSelectionError));
    assert(await page.locator("#toast.visible #toast-message").textContent() === "Synthetic stale model configuration"
      && await page.locator("#toast").getAttribute("role") === "alert"
      && await input.inputValue() === "Pending composer question"
      && await page.locator("[data-assist-send]").isDisabled(), "Failed effort save hid the error, discarded input, or enabled Send");
    assert(await page.locator("#toast").evaluate(node => {
      const style = getComputedStyle(node);
      return style.backgroundColor === "color(srgb 0.121569 0.121569 0.121569 / 0.55)" && style.backdropFilter === "blur(3px)"
        && style.color === "rgb(255, 255, 255)" && style.borderRadius === "4px";
    }), "The error toast did not retain white text and compact corners on its lighter frosted surface");
    await assertCenteredModelPickerFooter(page, assert);
    failSave = false;
    await picker.locator("[data-assist-picker-save]").click();
    await page.waitForFunction(() => !document.getElementById("assist-model-picker"));
    assert(await page.evaluate(() => __composerFixture.removedControls === 0
      && __composerFixture.controls.slice(0, 2).every(control => control.isConnected)), "Effort updates replaced mounted composer or picker buttons");
    assert(!await page.locator("#toast.visible").count()
      && (await page.locator("#save-indicator").textContent()).startsWith("Saved ")
      && configuration.chatProfiles["candidate-sources"].inherited && !configuration.profiles["chat-details"]
      && await effort.locator("[data-assist-settings-label]").textContent() === "Default",
    "Selecting the default effort did not remove the override and quietly confirm persistence");
    await page.evaluate(() => __composerFixture.observer.disconnect());
    await model.click();
    await assertCenteredModelPickerFooter(page, assert);
    await picker.locator("[data-assist-picker-search-toggle]").click();
    await assertModelPickerAnchor(page, assert);
    await picker.locator("[data-assist-picker-search]").fill("no-fixture-model");
    assert(await picker.locator(".assist-model-list-empty").textContent() === "No models match your search."
      && await picker.locator("[data-assist-picker-model]").count() === 0, "Empty model search lost its list-owned explanation");
    await assertCenteredModelPickerFooter(page, assert);
    await assertModelPickerAnchor(page, assert);
    await picker.locator("[data-assist-picker-search]").fill("grok");
    assert(await picker.locator("[data-assist-picker-model]").count() === 1, "Model search did not filter supported choices");
    await assertModelPickerAnchor(page, assert);
    await picker.locator("[data-assist-picker-model]").press("ArrowRight");
    await assertPopupSurface(page, picker, assert);
    assert(await picker.locator('[data-assist-picker-effort="low"]').getAttribute("aria-pressed") === "true"
      && saves === 3, "Unselected model configuration disagreed with its fallback label or saved prematurely");
    await picker.locator('[data-assist-picker-effort="low"]').press("Escape");
    assert(!await picker.count() && await input.evaluate(node => document.activeElement === node), "Effort Escape did not focus the composer input");
    await model.click();
    await picker.locator("[data-assist-picker-search-toggle]").click();
    await picker.locator("[data-assist-picker-search]").fill("grok");
    await picker.locator("[data-assist-picker-model]").click();
    await page.waitForFunction(() => !ruleAssistance.modelSelectionSaving && !ruleAssistance.modelSelectionDraft);
    assert(configuration.chatProfiles["candidate-sources"].model === "grok-fixture-model"
      && configuration.chatProfiles["candidate-sources"].reasoningEffort === "low" && saves === 4
      && configuration.chatProfiles["assessment-results"].model === base.model
      && configuration.chatProfiles["rule-issues"].model === base.model, "Model selection changed another panel");
    await model.click();
    assert(await picker.locator('.is-selected .assist-model-check').evaluate(node => getComputedStyle(node).color) === await getCssTokenColor(page, "--success"),
      "A selected retiring model lost its independent green check");
    await picker.locator('[data-assist-picker-model="grok-fixture-model"]').press("ArrowRight");
    await picker.locator("[data-assist-picker-default]").click();
    await page.waitForFunction(() => getAssistanceModelProfile().inherited && !ruleAssistance.modelSelectionSaving);
    await picker.locator('[data-assist-picker-effort="high"]').press("Escape");
    assert(!await picker.count() && await input.evaluate(node => document.activeElement === node), "Escape did not return to the originating chat input");
    assert(await page.evaluate(() => !matchMedia("(prefers-reduced-motion: reduce)").matches), "Picker checks disabled motion");
  } finally {
    releaseSave?.();
    releaseRefresh?.();
    await page.evaluate(() => ruleAssistance.persistence);
    await page.unroute("**/working-data", modelHandler);
    await page.unroute("**/runtime-config", runtimeHandler);
    await page.evaluate(async () => {
      closeAssistanceModelPicker(false);
      __composerFixture.observer?.disconnect();
      __composerFixture.progressObserver?.disconnect();
      globalThis.__HOSTED_RULE_WORKBENCH__ = __composerFixture.runtime;
      assistanceModelOptions = __composerFixture.options;
      assistanceModelConfiguration = __composerFixture.configuration;
      assistanceModelOptionsError = __composerFixture.optionsError;
      ruleAssistance.input = __composerFixture.input;
      ruleAssistance.modelSelectionDraft = __composerFixture.draft;
      ruleAssistance.modelSelectionError = __composerFixture.error;
      delete globalThis.__composerFixture;
      await persistChatComposer(ruleAssistance);
      syncRuleAssistance();
    });
  }
}

async function run({ page, baseUrl, assert }) {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openWorkbench(page, baseUrl);
  assert(await page.evaluate(() => assistanceModelOptions?.length > 0 && assistanceModelConfiguration?.revision >= 0),
    "UI initialization did not load SQL-cached startup choices");
  assert(await page.evaluate(() => !matchMedia("(prefers-reduced-motion: reduce)").matches),
    "Assistance journey requires normal motion");
  const startup = await page.evaluate(() => {
    const toggle = document.getElementById("assist-panel-toggle");
    return {
      hidden: document.getElementById("rule-assistance-panel").hidden,
      disabled: toggle.disabled,
      visible: toggle.getBoundingClientRect().width > 0,
      beforeClose: toggle.nextElementSibling?.id === "close-button",
      outsideTablist: !toggle.closest('[role="tablist"]'),
      inHeader: Boolean(toggle.closest(".topbar-actions"))
    };
  });
  assert(startup.hidden && !startup.disabled && startup.visible && startup.beforeClose && startup.outsideTablist && startup.inHeader,
    "Startup must hide empty assistance and retain one enabled preference toggle immediately before Close Workbench");
  const phrases = await page.evaluate(() => ruleAssistanceWaitingPhrases);
  assert(phrases.length > 0 && new Set(phrases).size === phrases.length
    && JSON.stringify(phrases) === JSON.stringify(expectedWaitingPhrases), "The complete waiting-phrase catalog did not load");
  const invalidCatalogs = await page.evaluate(() => [null, {}, [], [""], [" spaced "], ["two\nlines"], ["same", "same"], [42]].map((value) => {
    try {
      validateRuleAssistanceWaitingPhrases(value);
      return false;
    } catch (error) {
      return error.message.startsWith("Assistance waiting phrases must be");
    }
  }));
  assert(invalidCatalogs.every(Boolean), "Invalid waiting-phrase catalog entries were accepted");
  const phraseBags = await page.evaluate(() => {
    const catalog = ruleAssistanceWaitingPhrases;
    const bag = ruleAssistanceWaitingPhraseBag;
    const lastPhrase = ruleAssistanceLastWaitingPhrase;
    const random = Math.random;
    const results = [];
    try {
      for (const boundary of [0, 0.999999]) {
        Math.random = () => boundary;
        for (const phrases of [catalog, ["First waiting message.", "Second waiting message."], ["Only waiting message."]]) {
          const expectedCatalog = JSON.stringify(phrases);
          ruleAssistanceWaitingPhrases = validateRuleAssistanceWaitingPhrases(phrases);
          ruleAssistanceWaitingPhraseBag = [];
          ruleAssistanceLastWaitingPhrase = null;
          const cycles = Array.from({ length: 3 }, (_, cycleIndex) => {
            Math.random = () => cycleIndex % 2 === 0 ? boundary : 0.999999 - boundary;
            return Array.from({ length: phrases.length }, () => nextRuleAssistanceWaitingPhrase());
          });
          const selections = cycles.flat();
          results.push({
            boundary,
            size: phrases.length,
            completeCycles: cycles.every(cycle => cycle.length === new Set(cycle).size && cycle.every(phrase => phrases.includes(phrase))),
            noAdjacentRepeats: phrases.length === 1 || selections.every((phrase, index) => index === 0 || phrase !== selections[index - 1]),
            catalogUnchanged: JSON.stringify(ruleAssistanceWaitingPhrases) === expectedCatalog,
            singletonStable: phrases.length !== 1 || selections.every(phrase => phrase === phrases[0])
          });
        }
      }
      return results;
    } finally {
      Math.random = random;
      ruleAssistanceWaitingPhrases = catalog;
      ruleAssistanceWaitingPhraseBag = bag;
      ruleAssistanceLastWaitingPhrase = lastPhrase;
    }
  });
  assert(phraseBags.every(result => result.completeCycles && result.catalogUnchanged), `Waiting phrases repeated within a shuffle cycle or mutated the catalog (${JSON.stringify(phraseBags)})`);
  assert(phraseBags.every(result => result.noAdjacentRepeats && result.singletonStable), `Waiting phrase cycle boundaries or singleton catalogs are incorrect (${JSON.stringify(phraseBags)})`);
  assert(await page.evaluate(() => JSON.stringify(llmBrandMap)) === JSON.stringify(expectedBrandMap), "The presentation branding map did not load");
  const branding = await page.evaluate(async () => {
    const cases = [["gpt-example", "llm-openai"], ["claude-example", "llm-claude"], ["gemini-example", "llm-gemini"], ["grok-example", "llm-grok"], ["future-example", "codicon-question"]];
    const probe = document.createElement("span");
    probe.className = "assist-chat-profile sr-only";
    document.body.append(probe);
    try {
      const results = [];
      for (const [model, expected] of cases) {
        probe.innerHTML = renderLlmModelIcon(model);
        const glyph = probe.querySelector("svg");
        const deadline = performance.now() + 5000;
        do {
          await new Promise(requestAnimationFrame);
        } while (glyph.querySelector("use").getBBox().width === 0 && performance.now() < deadline);
        results.push({ expected, reference: glyph.querySelector("use").getAttribute("href"), painted: glyph.querySelector("use").getBBox().width > 0, width: glyph.getBoundingClientRect().width, height: glyph.getBoundingClientRect().height });
      }
      return results;
    } finally { probe.remove(); }
  });
  assert(branding.every(result => result.reference.endsWith(`#${result.expected}`) && result.painted && result.width === 12 && result.height === 12), `Mapped brands or the Codicons fallback failed: ${JSON.stringify(branding)}`);
  const invalidBrandMaps = await page.evaluate(() => [null, {}, [], [{ prefix: "gpt-", icon: "../invalid" }], [{ prefix: "gpt-", icon: "openai" }, { prefix: "gpt-", icon: "claude" }], [{ prefix: "gpt-", icon: "openai" }, { prefix: "gpt-6-", icon: "openai" }]].map(value => {
    try { validateLlmBrandMap(value); return false; } catch { return true; }
  }));
  assert(invalidBrandMaps.every(Boolean), "Invalid or ambiguous branding mappings were accepted");
  const contextNotes = await page.evaluate(async () => {
    const session = JSON.stringify(state.session);
    const chat = JSON.stringify(ruleAssistance);
    const message = "Assessment, sources, and catalog snapshot; excludes other drafts and Plan changes. <img src=x onerror=alert(1)> remains literal text.";
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:-10000px;top:0;width:240px";
    document.body.append(probe);
    try {
      const notes = [];
      for (const iconName of ["tools", "terminal-compact", "edit-compact"]) {
        probe.innerHTML = renderAssistanceContextNote(message, iconName);
        const note = probe.querySelector(".assist-chat-scope");
        const glyph = note.querySelector("svg");
        const reference = glyph.querySelector("use");
        const deadline = performance.now() + 5000;
        do {
          await new Promise(requestAnimationFrame);
        } while (reference.getBBox().width === 0 && performance.now() < deadline);
        const text = note.querySelector("span");
        const range = document.createRange();
        range.selectNodeContents(text);
        const lines = [...range.getClientRects()];
        const textLeft = text.getBoundingClientRect().left;
        notes.push({
          reference: reference.getAttribute("href"),
          painted: reference.getBBox().width > 0,
          iconFirst: note.firstElementChild === glyph && glyph.nextElementSibling === text,
          decorative: glyph.getAttribute("aria-hidden") === "true",
          escaped: text.textContent === message && !note.querySelector("img"),
          color: getComputedStyle(note).color,
          iconColor: getComputedStyle(glyph).color,
          width: glyph.getBoundingClientRect().width,
          height: glyph.getBoundingClientRect().height,
          gap: textLeft - glyph.getBoundingClientRect().right,
          wrapped: lines.length > 1 && lines.every(line => Math.abs(line.left - textLeft) < 1),
          contained: note.scrollWidth <= note.clientWidth
        });
      }
      let missingIconRejected = false;
      try { renderAssistanceContextNote(message); } catch { missingIconRejected = true; }
      let invalidIconRejected = false;
      try { renderAssistanceContextNote(message, 'tools" onload="alert(1)'); } catch { invalidIconRejected = true; }
      return { notes, missingIconRejected, invalidIconRejected, unchanged: JSON.stringify(state.session) === session && JSON.stringify(ruleAssistance) === chat };
    } finally { probe.remove(); }
  });
  assert(contextNotes.notes.every((note, index) => note.reference === `sprite/sprite.svg#codicon-${["tools", "terminal-compact", "edit-compact"][index]}`
    && note.painted && note.iconFirst && note.decorative), "Context-note helper lost its explicit, painted, or decorative Codicon");
  assert(contextNotes.notes.every(note => note.escaped) && contextNotes.missingIconRejected && contextNotes.invalidIconRejected && contextNotes.unchanged,
    "Context-note helper accepted markup, a missing or unsafe icon name, or mutated chat or draft state");
  assert(contextNotes.notes.every(note => note.color === "rgb(115, 115, 115)" && note.iconColor === note.color
    && note.width === 14 && note.height === 14 && Math.abs(note.gap - 8) < 1 && note.wrapped && note.contained),
    "Context notes lost their approved muted-gray inline layout, stable icon size, gap, or aligned wrapping");
  const setup = await page.evaluate(() => {
    const candidate = state.candidates.find((item) => getCatalogStatus(item).key === "mapped");
    selectCandidate(candidate.key);
    showCandidatePane("details");
    return { key: candidate.key, ruleId: getEffectiveHostedRuleId(candidate), text: getDecision(candidate).proposedText, session: JSON.stringify(state.session) };
  });
  const root = page.locator("[data-rule-assistance]");
  const input = root.locator(".assist-goal");
  const send = root.locator("[data-assist-send]");
  const clear = root.locator("[data-assist-clear]");
  const newChatDialog = page.locator("[data-assist-new-chat-dialog]");
  async function confirmNewChat(afterConfirm) {
    await page.waitForFunction(() => !ruleAssistance.active && !ruleAssistance.clearing);
    const readiness = await page.evaluate(() => ({
      turns: ruleAssistance.turns.length, error: ruleAssistance.persistenceError?.message || null,
      enabled: !document.querySelector("[data-assist-clear]").disabled, contextKey: ruleAssistance.contextKey
    }));
    assert(readiness.enabled && readiness.turns > 0,
      `New Chat requires a completed conversation: ${JSON.stringify(readiness)}`);
    const before = await page.evaluate(() => JSON.stringify(ruleAssistance.turns));
    await clear.click();
    await assertPopupSurface(page, newChatDialog, assert);
    assert(await newChatDialog.locator("#assist-new-chat-title").textContent() === "Start a New Copilot Chat?"
      && await newChatDialog.locator("#assist-new-chat-description").textContent()
        === "Starting a new chat will permanently clear the current chat history. This cannot be undone. Your unsent message will be kept."
      && await page.evaluate((turns) => JSON.stringify(ruleAssistance.turns) === turns, before),
    "New Chat lost its concise confirmation wording or cleared history before confirmation");
    assert(await newChatDialog.locator(".assist-new-chat-title use").getAttribute("href") === "sprite/sprite.svg#codicon-chat-sparkle"
      && await newChatDialog.locator("[data-assist-new-chat-confirm] use").getAttribute("href") === "sprite/sprite.svg#codicon-add"
      && await newChatDialog.locator("[data-assist-new-chat-confirm]").textContent().then(text => text.trim()) === "New Chat",
    "New Chat lost its approved chat-sparkle heading, plus icon, or action label");
    assert(await newChatDialog.evaluate(node => {
      const bounds = node.getBoundingClientRect();
      const trigger = document.querySelector("[data-assist-clear]");
      const anchor = trigger.getBoundingClientRect();
      const title = getComputedStyle(node.querySelector("#assist-new-chat-title"));
      const heading = node.querySelector(".assist-new-chat-heading");
      const headingBounds = heading.getBoundingClientRect();
      const titleBounds = node.querySelector(".assist-new-chat-title").getBoundingClientRect();
      const description = node.querySelector(".assist-new-chat-description");
      const above = headingBounds.bottom - parseFloat(getComputedStyle(heading).borderBottomWidth) - titleBounds.bottom;
      const below = description.getBoundingClientRect().top + parseFloat(getComputedStyle(description).paddingTop) - headingBounds.bottom;
      const action = getComputedStyle(node.querySelector("[data-assist-new-chat-confirm]"));
      return node.tagName === "DIV" && node.getAttribute("role") === "dialog" && node.getAttribute("aria-modal") === "false"
        && !document.querySelector("dialog:modal") && trigger.getAttribute("aria-expanded") === "true"
        && node.getAttribute("aria-describedby") === "assist-new-chat-description" && title.fontWeight === "600"
        && bounds.width === Math.min(360, innerWidth - 24)
        && Math.abs(bounds.right - anchor.right) < 1 && Math.abs(bounds.top - anchor.bottom - 8) < 1
        && bounds.left >= 12 && bounds.right <= innerWidth - 12 && bounds.bottom <= innerHeight - 12
        && getComputedStyle(heading).borderBottomStyle === "solid" && Math.abs(above - below) < 0.5 && Math.abs(below - 11) < 0.5
        && getComputedStyle(node.querySelector(".assist-new-chat-actions")).borderTopStyle === "none"
        && action.backgroundColor === "rgb(15, 29, 19)" && action.borderColor === "rgb(44, 102, 67)" && action.height === "36px";
    }), "New Chat lost its shared green action, matched divider spacing, semibold heading, or anchored non-modal geometry");
    await newChatDialog.locator("[data-assist-new-chat-confirm]").hover();
    assert(await newChatDialog.locator("[data-assist-new-chat-confirm]").evaluate(button => {
      const style = getComputedStyle(button);
      return style.backgroundColor === "rgb(21, 41, 27)" && style.borderColor === "rgb(97, 226, 148)";
    }), "New Chat does not use the shared green hover palette");
    await newChatDialog.locator("#assist-new-chat-title").hover();
    await page.waitForFunction(() => [...document.querySelectorAll("[data-assist-new-chat-dialog] svg use")].every(use => use.getBBox().width > 0));
    let releaseClear;
    const gate = new Promise(resolve => { releaseClear = resolve; });
    const holdClear = async route => {
      if (workingDataOperation(route.request()) === "new-chat") await gate;
      await route.fallback();
    };
    if (afterConfirm) await page.route("**/working-data", holdClear);
    try {
      const requested = afterConfirm ? page.waitForRequest(request => request.url().endsWith("/working-data")
        && request.method() === "POST" && workingDataOperation(request) === "new-chat") : null;
      await page.evaluate(() => dismissNotification());
      await newChatDialog.locator("[data-assist-new-chat-confirm]").click();
      if (afterConfirm) {
        await requested;
        assert(await page.evaluate(key => ruleAssistanceChats.get(key).turns.length > 0, readiness.contextKey)
          && !await page.locator("#toast.visible").count(),
        "New Chat cleared history or showed success before SQL confirmation");
        await afterConfirm();
        releaseClear();
      }
      await newChatDialog.waitFor({ state: "detached" });
      await page.waitForFunction(key => !ruleAssistanceChats.get(key).clearing, readiness.contextKey);
      assert(await page.evaluate(key => {
        const chat = ruleAssistanceChats.get(key);
        return chat.turns.length === 0 && !chat.persistenceError;
      }, readiness.contextKey), "New Chat did not confirm the originating conversation was cleared in SQL");
      assert(await page.locator("#toast.visible").count() === 1
        && await page.locator("#toast-message").textContent() === "New chat started."
        && !await page.locator("#toast").evaluate(node => node.classList.contains("error")),
      "Confirmed New Chat did not show its success toast");
      assert(await page.locator("#toast").evaluate(node => getComputedStyle(node).backdropFilter === "blur(3px)"
        && getComputedStyle(node).backgroundColor.endsWith("/ 0.55)")), "Success did not use the global toast surface");
    } finally {
      releaseClear();
      if (afterConfirm) await page.unroute("**/working-data", holdClear);
    }
  }
  const editor = page.locator('[data-decision-field="proposedText"]');
  const editorSizing = await editor.evaluate((node) => {
    const originalText = node.value;
    const measure = () => ({
      height: node.getBoundingClientRect().height,
      clientHeight: node.clientHeight,
      scrollHeight: node.scrollHeight,
      overflow: getComputedStyle(node).overflowY
    });
    const container = node.closest(".hosted-rule-comparison");
    const originalWidth = container.style.width;
    try {
      node.value = "";
      const empty = measure();
      node.value = "Keep the existing rule.";
      const short = measure();
      node.value = "Preserve every required obligation, condition, and exception in the proposed Hosted rule. ".repeat(40);
      const long = measure();
      container.style.width = "280px";
      const narrow = measure();
      container.style.width = originalWidth;
      const restoredWidth = measure();
      node.value = "Keep the existing rule.";
      return { empty, short, long, narrow, restoredWidth, shortened: measure() };
    } finally {
      node.value = originalText;
      container.style.width = originalWidth;
    }
  });
  assert(editorSizing.empty.height === 84 && editorSizing.short.height === 84,
    `Empty and short proposed wording lost the 84px minimum: ${JSON.stringify(editorSizing)}`);
  assert(editorSizing.long.height > 84 && editorSizing.long.scrollHeight <= editorSizing.long.clientHeight
    && editorSizing.long.overflow === "hidden", `Long proposed wording did not fit without scrolling: ${JSON.stringify(editorSizing)}`);
  assert(editorSizing.narrow.height > editorSizing.long.height && editorSizing.narrow.scrollHeight <= editorSizing.narrow.clientHeight,
    `Proposed wording did not grow when its container narrowed: ${JSON.stringify(editorSizing)}`);
  assert(editorSizing.restoredWidth.height === editorSizing.long.height && editorSizing.shortened.height === 84,
    `Proposed wording did not shrink back to fit: ${JSON.stringify(editorSizing)}`);
  assert(await page.evaluate(() => JSON.stringify(state.session)) === setup.session,
    "Content sizing changed saved rule decisions");
  assert(await page.locator("#assist-panel-toggle").getAttribute("aria-expanded") === "true"
    && await root.locator("[data-assist-body]").isVisible()
    && !await page.locator("#assessment-panel [data-rule-assistance]").count()
    && await page.locator(".topbar-actions #assist-panel-toggle").isEnabled(), "Selected Candidate Details did not use its titlebar sidebar control");
  assert(await clear.isDisabled() && await send.isDisabled(), "Empty chat offers Clear or Send");
  assert(await root.locator(".assist-header > .section-label").textContent() === "AI Assistance:", "Assistance heading changed");
  assert(!await page.locator('#assessment-panel [data-evidence-kind="coverage"]').count(), "Candidate Details retained inferred coverage");
  const expectedBrand = expectedBrandMap.find(entry => expectedNormalProfile.model.toLowerCase().startsWith(entry.prefix));
  const expectedModelIconReference = expectedBrand ? `sprite/sprite.svg#llm-${expectedBrand.icon}` : "sprite/sprite.svg#codicon-question";
  await page.waitForFunction(() => document.querySelector(".assist-chat-profile svg use")?.getBBox().width > 0
    && document.querySelector(".assist-chat-identity .codicon use")?.getBBox().width > 0);
  const modelIcon = await root.locator(".assist-chat-profile svg").evaluate((node) => ({
    reference: node.querySelector("use").getAttribute("href"),
    width: node.getBoundingClientRect().width,
    height: node.getBoundingClientRect().height,
    color: getComputedStyle(node).color,
    profileColor: getComputedStyle(node.parentElement).color,
    decorative: node.getAttribute("aria-hidden") === "true"
  }));
  assert(modelIcon.reference === expectedModelIconReference && modelIcon.width === 12 && modelIcon.height === 12
    && modelIcon.color === modelIcon.profileColor && modelIcon.decorative && !await root.locator(".assist-chat-profile img").count(),
  `Configured model branding did not paint from its local sprite: ${JSON.stringify(modelIcon)}`);
  await exerciseModelPicker(page, assert);
  const presentation = await root.evaluate((node) => {
    const heading = node.querySelector(".assist-header");
    const guidance = heading.nextElementSibling.querySelector(":scope > .information-panel");
    const paragraph = guidance.querySelector("p");
    const reference = document.querySelector(".assessment-context.information-panel");
    const sharedPanelStyle = getComputedStyle(reference);
    const guidanceStyle = getComputedStyle(guidance);
    const identity = node.querySelector(".assist-chat-identity");
    const context = node.querySelector(".assist-chat-context");
    const identityStyle = getComputedStyle(identity);
    const contextStyle = getComputedStyle(context);
    const rule = identity.querySelector("em");
    const glyph = identity.querySelector(".codicon");
    const clear = node.querySelector("[data-assist-clear]");
    const clearBounds = clear.getBoundingClientRect();
    const sidebarCloseBounds = node.querySelector("[data-assist-sidebar-close]").getBoundingClientRect();
    const titlebarBounds = document.getElementById("assist-panel-toggle").getBoundingClientRect();
    const titlebarCloseBounds = document.getElementById("close-button").getBoundingClientRect();
    return {
      guidanceFirst: guidance.matches(".information-panel.section-guidance")
        && guidance.nextElementSibling.matches(".assist-chat-reply-window"),
      guidanceText: paragraph.textContent,
      emphasis: !paragraph.querySelector("strong") && getComputedStyle(paragraph).fontWeight === "400",
      sharedPanel: ["backgroundColor", "borderColor", "borderLeftWidth", "padding", "borderRadius"].every((property) => guidanceStyle[property] === sharedPanelStyle[property])
        && guidanceStyle.marginBottom === "12px"
        && guidance.querySelector(".fluent-icon").getAttribute("aria-hidden") === "true",
      noFooter: !node.querySelector(".assist-chat-note"),
      reference: glyph.querySelector("use").getAttribute("href"),
      glyphSize: glyph.getBoundingClientRect().width === 16 && glyph.getBoundingClientRect().height === 16,
      decorative: glyph.getAttribute("aria-hidden") === "true",
      identityPrefix: identity.querySelector("span").textContent,
      muted: getComputedStyle(glyph).color === contextStyle.color
        && getComputedStyle(identity.querySelector("span")).color === contextStyle.color,
      chatLabel: rule.textContent,
      composerContext: context.querySelector(".assist-chat-context-label").textContent,
      ruleStyle: getComputedStyle(rule).color === "rgb(255, 255, 255)"
        && getComputedStyle(rule).fontStyle === "italic"
        && getComputedStyle(rule).fontSize === "12px"
        && getComputedStyle(identity.querySelector("span")).fontSize === "12px",
      matchingChip: ["borderColor", "borderWidth", "borderRadius", "padding"].every((property) => identityStyle[property] === contextStyle[property]),
      newChatInHeader: clear.parentElement.classList.contains("assist-sidebar-heading-actions")
        && clear.nextElementSibling.matches("[data-assist-sidebar-close]")
        && clear.querySelector("use").getAttribute("href") === "sprite/sprite.svg#codicon-add"
        && clear.querySelector("use").getBBox().width > 0
        && !node.querySelector(".assist-chat-conversation-toolbar [data-assist-clear]"),
      matchingHeaderSpacing: Math.abs(clearBounds.width - titlebarBounds.width) < 0.5
        && Math.abs(clearBounds.height - titlebarBounds.height) < 0.5
        && Math.abs((sidebarCloseBounds.left - clearBounds.right) - (titlebarCloseBounds.left - titlebarBounds.right)) < 0.5,
      transparent: [".assist-chat-reply-window", ".assist-chat-composer", ".assist-goal"].every((selector) => {
        const style = getComputedStyle(node.querySelector(selector));
        return style.backgroundColor === "rgba(0, 0, 0, 0)" && style.backgroundImage === "none";
      })
    };
  });
  assert(presentation.guidanceFirst && presentation.sharedPanel && presentation.noFooter,
    `Assistance guidance did not use the shared information panel beneath its heading: ${JSON.stringify(presentation)}`);
  assert(presentation.guidanceText === "This response is AI-generated. Please review it for accuracy and relevance before use."
    && presentation.emphasis, "Assistance guidance lost its approved wording or regular weight");
  assert(presentation.reference === "sprite/sprite.svg#codicon-copilot" && presentation.glyphSize && presentation.decorative
    && presentation.identityPrefix === "Copilot ·" && presentation.muted, "Copilot identity lost its native glyph or muted prefix");
  assert(presentation.chatLabel === "Chat" && presentation.composerContext === setup.ruleId
    && presentation.ruleStyle && presentation.matchingChip && presentation.newChatInHeader && presentation.matchingHeaderSpacing,
    `Copilot identity or header New Chat control lost its approved structure: ${JSON.stringify(presentation)}`);
  assert(presentation.transparent, "The assistance reply or composer retained a filled background");
  await assertReadOnlyComposer(page, assert);
  assert(await root.locator(".assist-chat-context .assist-chat-context-label").evaluate(node => node.scrollWidth <= node.clientWidth),
    "The fitting rule ID was clipped instead of displaying without an ellipsis");
  const geometry = await root.evaluate((node) => {
    const composer = node.querySelector(".assist-chat-composer");
    const reply = node.querySelector(".assist-chat-reply-window");
    const goal = node.querySelector(".assist-goal");
    return {
      sized: composer.getBoundingClientRect().height === 160 && reply.getBoundingClientRect().height > 160
        && Math.abs(reply.getBoundingClientRect().bottom + parseFloat(getComputedStyle(reply).marginBottom) - composer.getBoundingClientRect().top) < 1
        && getComputedStyle(goal).resize === "none",
      scrolling: node.querySelector(".assist-chat-response").classList.contains("scroll-surface")
        && goal.classList.contains("scroll-surface"),
      metadata: getComputedStyle(node.querySelector(".assist-chat-profile")).fontSize === "12px"
        && getComputedStyle(node.querySelector(".assist-chat-context-label")).fontSize === "12px"
        && getComputedStyle(node.querySelector(".assist-chat-context-label")).fontStyle === "italic",
      placeholder: getComputedStyle(goal, "::placeholder").color === "rgb(115, 115, 115)",
      profileModel: node.querySelector("[data-assist-model-brand]").dataset.model,
      profileLabel: node.querySelector("[data-assist-model-label]").textContent,
      profileTooltip: node.querySelector("[data-assist-model]").getAttribute("data-workbench-tooltip"),
      profileEffort: node.querySelector("[data-assist-effort-label]").textContent,
      profileControls: node.querySelector(".assist-model-controls").querySelectorAll("button").length === 2
        && !node.querySelector(".assist-chat-profile select"),
      runtimeModel: globalThis.__HOSTED_RULE_WORKBENCH__.ruleAssistance.model,
      runtimeEffort: globalThis.__HOSTED_RULE_WORKBENCH__.ruleAssistance.reasoningEffort
    };
  });
  const expectedModelLabel = { "gpt-6.2-astra": "GPT-6.2 Astra", "gpt-5.4": "GPT-5.4" }[expectedNormalProfile.model] || expectedNormalProfile.model;
  const expectedEffortLabel = expectedNormalProfile.reasoningEffort[0].toUpperCase() + expectedNormalProfile.reasoningEffort.slice(1);
  assert(geometry.sized && geometry.scrolling && geometry.metadata && geometry.placeholder
    && geometry.runtimeModel === expectedNormalProfile.model && geometry.runtimeEffort === expectedNormalProfile.reasoningEffort
    && geometry.profileModel === expectedNormalProfile.model && geometry.profileLabel === expectedModelLabel
    && geometry.profileTooltip === expectedModelLabel
    && geometry.profileEffort === expectedEffortLabel && geometry.profileControls, `Accepted assistance layout or runtime readout changed: ${JSON.stringify(geometry)}`);
  const sidebar = page.locator("#rule-assistance-panel");
  const resizer = page.locator("#assist-sidebar-resizer");
  assert(await resizer.getAttribute("aria-orientation") === "vertical"
    && await resizer.getAttribute("aria-controls") === "rule-assistance-panel"
    && await resizer.getAttribute("aria-valuemin") === "320", "Sidebar resizing lost accessible separator semantics");
  let edge = await resizer.boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 - 64, edge.y + edge.height / 2, { steps: 4 });
  await page.mouse.up();
  assert(await resizer.getAttribute("aria-valuenow") === "484"
    && await sidebar.evaluate((node) => node.getBoundingClientRect().width) === 484
    && await root.locator(".assist-chat-composer").evaluate((node) => node.getBoundingClientRect().height) === 160,
  "Dragging the sidebar divider did not resize the panel without changing the composer");
  await resizer.focus();
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(() => getComputedStyle(document.getElementById("assist-sidebar-resizer"), "::before").opacity === "1");
  assert(await resizer.getAttribute("data-splitter-edge") === "left"
    && await resizer.evaluate(node => node.getBoundingClientRect().width) === 8
    && await resizer.evaluate(node => getComputedStyle(node, "::before").width) === "4px"
    && await resizer.evaluate(node => getComputedStyle(node, "::before").backgroundColor) === await getCssTokenColor(page, "--accent")
    && await resizer.evaluate(node => getComputedStyle(node).backgroundColor) === "rgba(0, 0, 0, 0)"
    && await sidebar.evaluate(node => parseFloat(getComputedStyle(node).borderLeftWidth) <= 1),
    "The shared sidebar splitter lost its left edge, 8px hit area, transparent background, or 4px active highlight");
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  await resizer.evaluate(node => node.addEventListener("pointerdown", event => {
    node.dataset.testPointerId = String(event.pointerId);
  }, { once: true }));
  edge = await resizer.boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 - 16, edge.y + edge.height / 2);
  const canceledHeight = await resizer.getAttribute("aria-valuenow");
  await resizer.evaluate((node) => node.dispatchEvent(new PointerEvent("pointercancel", {
    bubbles: true, pointerId: Number(node.dataset.testPointerId)
  })));
  await page.mouse.move(edge.x + edge.width / 2 - 48, edge.y + edge.height / 2);
  await page.mouse.up();
  assert(await resizer.getAttribute("aria-valuenow") === canceledHeight
    && await resizer.evaluate(node => !node.hasPointerCapture(Number(node.dataset.testPointerId)))
    && await page.evaluate(() => !document.documentElement.hasAttribute("data-workbench-splitter-dragging")),
  "Pointer cancellation left a captured or moving sidebar resize");
  await resizer.evaluate(node => delete node.dataset.testPointerId);
  edge = await resizer.boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 - 8, edge.y + edge.height / 2);
  const rerenderHeight = await resizer.getAttribute("aria-valuenow");
  await page.evaluate(() => syncRuleAssistance());
  await page.mouse.up();
  assert(await resizer.getAttribute("aria-valuenow") === rerenderHeight
    && await page.evaluate(() => !document.documentElement.hasAttribute("data-workbench-splitter-dragging")),
  "Rerendering during a drag lost the chosen width or left pointer state behind");
  await resizer.press("Home");
  await resizer.press("ArrowRight");
  assert(await resizer.getAttribute("aria-valuenow") === "320", "Keyboard resizing did not enforce the minimum width");
  await resizer.press("ArrowLeft");
  assert(await resizer.getAttribute("aria-valuenow") === "336"
    && await resizer.getAttribute("aria-valuetext") === "Panel width 336 pixels", "Keyboard resizing did not use accessible 16-pixel steps");
  await resizer.press("End");
  await resizer.press("ArrowLeft");
  assert(await resizer.getAttribute("aria-valuenow") === "680", "Keyboard resizing exceeded the maximum width");
  await page.setViewportSize({ width: 900, height: 600 });
  await page.waitForFunction(() => document.querySelector("#assist-sidebar-resizer").getAttribute("aria-valuemax") === "500");
  assert(await resizer.getAttribute("aria-valuenow") === "500"
    && await sidebar.evaluate(node => getComputedStyle(node).position === "fixed" && node.getBoundingClientRect().width === 500),
  "A narrower supported viewport did not clamp sidebar width and switch to a drawer");
  await page.setViewportSize({ width: 768, height: 900 });
  await page.waitForFunction(() => document.querySelector("#assist-sidebar-resizer").getAttribute("aria-valuenow") === "368");
  const narrowDrawer = await sidebar.evaluate(node => {
    const bounds = node.getBoundingClientRect();
    const header = document.querySelector(".topbar").getBoundingClientRect();
    const footer = document.querySelector(".ide-statusbar").getBoundingClientRect();
    const close = node.querySelector("[data-assist-sidebar-close]");
    const control = close.getBoundingClientRect();
    return Math.abs(bounds.top - header.bottom) < 1 && Math.abs(bounds.bottom - footer.top) < 1
      && close.contains(document.elementFromPoint(control.x + control.width / 2, control.y + control.height / 2))
      && document.querySelector(".app-shell").scrollTop === 0
      && document.documentElement.scrollWidth <= innerWidth;
  });
  assert(narrowDrawer, "The 768px drawer lost full shell height, its reachable X, or fixed-shell bounds");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => setAssistanceSidebarWidth(420));
  await page.evaluate(() => syncRuleAssistance());
  assert(await resizer.getAttribute("aria-valuenow") === "420", "Rerendering lost the chosen sidebar width");
  assert(await page.evaluate((session) => JSON.stringify(state.session) === session, setup.session)
    && await editor.inputValue() === setup.text, "Sidebar resizing mutated the draft or saved session");
  await input.fill("   ");
  assert(await send.isDisabled(), "Whitespace enabled Send");
  await input.fill("Check this rule against the Hosted catalog.");
  await input.press("Shift+Enter");
  assert((await input.inputValue()).endsWith("\n"), "Shift+Enter submitted instead of adding a newline");

  const requests = [];
  let pending = null;
  let failNext = false;
  let holdNext = true;
  let staleNext = false;
  async function waitForHeldReply() {
    for (let attempt = 0; !pending && attempt < 200; attempt += 1) await page.waitForTimeout(25);
    const failure = pending ? null : await page.evaluate(() => ({
      active: Boolean(ruleAssistance?.active),
      clearing: Boolean(ruleAssistance?.clearing),
      error: ruleAssistance?.turns.at(-1)?.error ?? null,
      persistenceError: ruleAssistance?.persistenceError?.message ?? null
    }));
    assert(Boolean(pending), `Assistance request did not reach the held synthetic endpoint: ${JSON.stringify(failure)}`);
  }
  await page.route("**/assist-rule", async (route) => {
    const envelope = route.request().postDataJSON();
    const request = JSON.parse(Buffer.from(envelope.payloadBase64, "base64").toString("utf8"));
    requests.push(request);
    const fail = failNext;
    const stale = staleNext;
    failNext = false;
    staleNext = false;
    const deliver = async () => {
      if (fail) return route.fulfill({ status: 500, json: {
        error: { code: "synthetic-failure", message: "Synthetic assistance failure.", diagnosticId: "d".repeat(32) }
      } });
      const response = await route.fetch();
      if (!response.ok()) {
        assert(route.request().failure()?.errorText === "net::ERR_ABORTED",
          `The isolated assistance worker rejected a submitted request with HTTP ${response.status()}`);
        return route.fulfill({ response });
      }
      const answer = await response.json();
      return route.fulfill({ response, json: stale ? { ...answer, requestId: "stale" } : answer });
    };
    if (holdNext) {
      holdNext = false;
      await new Promise((resolve) => { pending = async () => { await deliver(); resolve(); }; });
      pending = null;
    } else await deliver();
  });

  await page.evaluate(() => {
    globalThis.__assistanceStableChrome = {
      root: document.querySelector("[data-rule-assistance]"),
      header: document.querySelector(".assist-header"),
      composer: document.querySelector(".assist-chat-composer"),
      input: document.querySelector(".assist-goal"),
      toggle: document.querySelector("#assist-panel-toggle svg")
    };
    globalThis.__assistanceOriginalRandom = Math.random;
    Math.random = () => 0;
  });
  await input.press("Enter");
  await page.waitForFunction(() => Boolean(ruleAssistance?.active));
  await root.locator(".waiting-panel[data-waiting-panel-ready]").waitFor();
  assert(await clear.isDisabled() && await input.getAttribute("readonly") !== null
    && await send.getAttribute("aria-label") === "Cancel operation", "Running assistance lost cancellation or read-only controls");
  assert(await input.inputValue() === ""
    && await root.locator(".assist-chat-user-message").last().textContent() === "Check this rule against the Hosted catalog.",
    "Enter did not immediately move submitted text from the composer into the transcript");
  assert(await page.evaluate(() => Object.values(globalThis.__assistanceStableChrome).every(node => node.isConnected)),
    "Starting a request replaced the shared sidebar controls instead of updating their state");
  await page.waitForFunction(() => document.querySelector(".assist-chat-send .codicon use")?.getBBox().width > 0);
  const running = await root.evaluate((node) => {
    const glyph = node.querySelector(".assist-chat-send .codicon");
    const reference = glyph.querySelector("use");
    const bounds = glyph.getBoundingClientRect();
    return {
      color: getComputedStyle(node.querySelector(".assist-chat-send")).color,
      animation: getComputedStyle(node.querySelector(".waiting-panel")).animationName,
      reference: reference.getAttribute("href"),
      width: bounds.width,
      height: bounds.height,
      fill: getComputedStyle(glyph).fill,
      glyphWidth: reference.getBBox().width
    };
  });
  assert(running.color === "rgb(140, 140, 140)" && running.animation === "waiting-panel-chase"
    && running.reference === "sprite/sprite.svg#codicon-stop-circle"
    && running.width === 16 && running.height === 16 && running.glyphWidth > 0 && running.fill === running.color,
    `Running assistance did not use the native border or gray 16px Codicon stop symbol: ${JSON.stringify(running)}`);
  await waitForHeldReply();
  const waiting = root.locator(".assist-chat-operation-message .shimmer-heading");
  assert(await waiting.locator(".sr-only").textContent() === phrases[0], "The request did not consume the first phrase from the seeded shuffle");
  assert(await waiting.locator(".shimmer-character").first().evaluate((node) => getComputedStyle(node).animationName.startsWith("shimmer-heading-")),
    "Waiting text did not reuse the shared shimmer animation");
  await page.evaluate(() => {
    globalThis.__assistanceWaitingLayer = document.querySelector(".assist-chat-animation-layer");
    Math.random = () => 0.999999;
    syncRuleAssistance();
  });
  await page.waitForTimeout(5200);
  assert(await waiting.locator(".sr-only").textContent() === phrases[0], "A waiting phrase changed during rerender or rotated during a request");
  const shimmerMotion = await waiting.locator(".shimmer-character").first().evaluate(async (node) => {
    const animations = node.getAnimations();
    const initialTimes = animations.map((animation) => animation.currentTime);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      normalMotion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
      advancing: animations.some((animation, index) => animation.playState === "running"
        && typeof initialTimes[index] === "number" && animation.currentTime > initialTimes[index])
    };
  });
  assert(shimmerMotion.normalMotion && shimmerMotion.advancing
    && await waiting.locator(".sr-only").textContent() === phrases[0], "Waiting text stopped animating or lost its phrase during normal motion");
  assert(await page.evaluate(() => globalThis.__assistanceWaitingLayer.isConnected
    && Object.values(globalThis.__assistanceStableChrome).every(node => node.isConnected)),
  "An unchanged pending request recreated its border animation or shared controls");
  await pending();
  await page.waitForFunction(() => !ruleAssistance?.active && Boolean(ruleAssistance?.turns[0]?.answer));
  assert(!await root.locator(".assist-chat-operation-message .shimmer-heading").count(), "Completed assistance retained animated waiting text");
  assert(await root.locator(".assist-chat-ai-message").textContent().then((text) => text.includes("<img src=x onerror=alert(1)>"))
    && !await root.locator(".assist-chat-ai-message img").count(), "AI reply was interpreted as HTML");
  assert(await input.inputValue() === "" && !await clear.isDisabled(), "Completed reply did not reset input or enable Clear");
  assert(await page.evaluate(() => Object.values(globalThis.__assistanceStableChrome).every(node => node.isConnected)),
    "A genuine reply failed to preserve the shared sidebar controls");
  assert(await page.evaluate((session) => JSON.stringify(state.session) === session, setup.session), "Reading an answer mutated persisted draft state");
  assert(await editor.inputValue() === setup.text, "AI completion edited the rule automatically");
  const replyLayout = await root.evaluate((node) => {
    const transcript = node.querySelector(".assist-chat-response");
    const transcriptStyle = getComputedStyle(transcript);
    const availableWidth = transcript.clientWidth - parseFloat(transcriptStyle.paddingLeft) - parseFloat(transcriptStyle.paddingRight);
    const bubble = transcript.querySelector(".assist-chat-user-message").getBoundingClientRect();
    const rightEdge = transcript.getBoundingClientRect().left + parseFloat(transcriptStyle.paddingLeft) + availableWidth;
    const answer = transcript.querySelector(".assist-chat-ai-message");
    const scope = getComputedStyle(answer.querySelector(".assist-chat-scope"));
    return {
      shortBubble: bubble.width < availableWidth * 0.9 - 1 && Math.abs(bubble.right - rightEdge) < 1,
      fullReply: Math.abs(answer.getBoundingClientRect().width - availableWidth) < 1,
      spacing: getComputedStyle(answer.querySelector(".assist-chat-message-author")).marginBottom === "16px"
        && scope.marginTop === "16px" && scope.marginBottom === "16px"
    };
  });
  assert(replyLayout.shortBubble && replyLayout.fullReply, "Short user text did not shrink to fit at the right edge, or the AI reply lost full width");
  assert(replyLayout.spacing, "Completion time and Context did not retain their accepted 16-pixel gaps");
  const contextNote = await root.locator(".assist-chat-scope").evaluate(node => ({
    reference: node.querySelector("use").getAttribute("href"),
    iconFirst: node.firstElementChild.matches("svg") && node.lastElementChild.matches("span"),
    color: getComputedStyle(node).color,
    expectedText: node.querySelector("span").textContent === "Assessment, sources, and catalog snapshot; excludes other drafts and Plan changes."
  }));
  assert(contextNote.reference === "sprite/sprite.svg#codicon-tools" && contextNote.iconFirst
    && contextNote.color === "rgb(115, 115, 115)" && contextNote.expectedText,
    "Successful reply did not render the concise grounding scope through the shared muted icon-first note helper");
  const suggestion = root.locator(".assist-chat-inline-wording");
  const copy = root.locator("[data-assist-copy]");
  const suggestionLayout = await suggestion.evaluate((node) => {
    const wording = node.querySelector("pre");
    const message = node.closest(".assist-chat-ai-message");
    const style = getComputedStyle(wording);
    return {
      inline: node.firstElementChild.textContent === "I suggest updating the rule to:" && !node.querySelector("details,summary,[data-assist-use]"),
      exact: wording.textContent === ruleAssistance.turns[0].answer.suggestedWording,
      unscrolled: style.maxHeight === "none" && style.overflowY === "visible" && wording.scrollHeight <= wording.clientHeight + 1,
      metadataOrder: message.children[0].matches(".assist-chat-message-author") && message.children[1].matches(".assist-chat-scope")
        && message.children[2].matches(".assist-chat-message-text") && message.children[3] === node
    };
  });
  assert(suggestionLayout.inline && suggestionLayout.exact && suggestionLayout.unscrolled && suggestionLayout.metadataOrder,
    `Inline wording or reply metadata lost the accepted layout: ${JSON.stringify(suggestionLayout)}`);
  await root.locator(".assist-chat-conversation-toolbar").hover();
  assert(await suggestion.locator(".assist-chat-floating-toolbar").evaluate(node => getComputedStyle(node).opacity) === "0",
    "The wording action toolbar remained visible away from hover and keyboard focus");
  await copy.focus();
  assert(await suggestion.locator(".assist-chat-floating-toolbar").evaluate(node => getComputedStyle(node).opacity) === "1",
    "Keyboard focus did not reveal the wording action toolbar");
  await input.focus();
  await suggestion.hover();
  await copy.hover();
  const copyLayout = await copy.evaluate(button => {
    const toolbar = button.parentElement;
    const bounds = toolbar.getBoundingClientRect();
    const action = button.getBoundingClientRect();
    const style = getComputedStyle(toolbar);
    return {
      visible: style.opacity === "1",
      vertical: Math.abs(action.top - bounds.top - parseFloat(style.borderTopWidth)) < 1
        && Math.abs(bounds.bottom - action.bottom - parseFloat(style.borderBottomWidth)) < 1,
      gutters: Math.abs(action.left - bounds.left - parseFloat(style.borderLeftWidth) - 3) < 1
        && Math.abs(bounds.right - action.right - parseFloat(style.borderRightWidth) - 3) < 1,
      tooltip: !button.hasAttribute("title") && button.dataset.workbenchTooltip === "Copy suggested wording"
    };
  });
  assert(copyLayout.visible && copyLayout.vertical && copyLayout.gutters && copyLayout.tooltip,
    `The floating copy action lost its hover geometry or custom-only tooltip: ${JSON.stringify(copyLayout)}`);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
    writeText: async text => { globalThis.__assistanceCopiedWording = text; }
  } }));
  await copy.click();
  await page.waitForFunction(() => document.querySelector("[data-assist-copy]").dataset.workbenchTooltip === "Copied");
  assert(await page.evaluate(() => globalThis.__assistanceCopiedWording === ruleAssistance.turns[0].answer.suggestedWording)
    && await editor.inputValue() === setup.text
    && await page.evaluate(session => JSON.stringify(state.session) === session, setup.session), "Copy changed the editor or draft, or copied different wording");
  assert(await copy.getAttribute("title") === null && await copy.getAttribute("aria-label") === "Suggested rule wording copied",
    "Copy feedback restored a native tooltip or lost its accessible label");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
    writeText: async () => { throw new Error("Synthetic clipboard denial"); }
  } }));
  await copy.click();
  await page.waitForFunction(() => document.querySelector("[data-assist-copy]").dataset.workbenchTooltip === "Unable to copy");
  assert(await copy.getAttribute("title") === null && await editor.inputValue() === setup.text
    && await copy.locator("use").getAttribute("href") === "sprite/sprite.svg#codicon-copy",
    "Clipboard failure retained a success icon, restored a native tooltip or changed the editor");
  await input.fill("Follow up on that advice. ".repeat(50));
  holdNext = true;
  await send.click();
  await waitForHeldReply();
  assert(await input.inputValue() === ""
    && await root.locator(".assist-chat-user-message").last().textContent() === requests[1].messages.at(-1).content,
    "Send did not immediately move submitted text from the composer into the transcript");
  assert(await waiting.locator(".sr-only").textContent() === phrases.at(-1), "A new request did not consume the next unused phrase from the existing shuffle");
  await page.evaluate(() => { Math.random = globalThis.__assistanceOriginalRandom; delete globalThis.__assistanceOriginalRandom; });
  await pending();
  await page.waitForFunction(() => !ruleAssistance?.active && ruleAssistance?.turns.filter((turn) => turn.answer).length === 2);
  const longBubble = await root.evaluate((node) => {
    const transcript = node.querySelector(".assist-chat-response");
    const style = getComputedStyle(transcript);
    const width = transcript.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return Math.abs(Array.from(transcript.querySelectorAll(".assist-chat-user-message")).at(-1).getBoundingClientRect().width - width * 0.9) < 1;
  });
  assert(longBubble, "Long user text did not fill its 90-percent maximum without the old character-width cap");
  assert(requests[1].messages.length === 3 && requests[1].messages[1].role === "assistant", "Follow-up omitted completed conversation context");
  const scrolling = await root.evaluate((node) => {
    const transcript = node.querySelector(".assist-chat-response");
    const toolbar = node.querySelector(".assist-chat-conversation-toolbar");
    transcript.scrollTop = 0;
    const top = toolbar.getBoundingClientRect().top;
    transcript.scrollTop = transcript.scrollHeight;
    return {
      scrollable: transcript.scrollHeight > transcript.clientHeight && transcript.scrollTop > 0,
      fixed: toolbar.getBoundingClientRect().top === top && !transcript.contains(toolbar),
      singleIdentity: node.querySelectorAll(".assist-chat-identity").length === 1
    };
  });
  assert(scrolling.scrollable && scrolling.fixed && scrolling.singleIdentity,
    `Conversation scrolling moved or repeated the Copilot header: ${JSON.stringify(scrolling)}`);
  const latest = root.locator("[data-assist-scroll-latest]");
  await page.waitForFunction(() => document.querySelector("[data-assist-scroll-latest]").hidden);
  await root.locator(".assist-chat-response").evaluate(node => { node.scrollTop = 0; });
  await latest.waitFor({ state: "visible" });
  const latestLayout = await latest.evaluate(button => {
    const response = button.parentElement.querySelector(".assist-chat-response");
    const bounds = button.getBoundingClientRect();
    const viewport = response.getBoundingClientRect();
    let surface = response;
    while (surface && getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)") surface = surface.parentElement;
    return {
      circular: bounds.width === 28 && bounds.height === 28 && getComputedStyle(button).borderRadius === "50%",
      bottomRight: Math.abs(viewport.right - bounds.right - 12) < 1 && bounds.bottom <= viewport.bottom,
      background: Boolean(surface) && getComputedStyle(button).backgroundColor === getComputedStyle(surface).backgroundColor,
      chevron: getComputedStyle(button.querySelector("svg")).transform === "matrix(1, 0, 0, 1, 0, 1)",
      tooltip: !button.hasAttribute("title") && button.dataset.workbenchTooltip === "Scroll to latest reply"
    };
  });
  assert(Object.values(latestLayout).every(Boolean), `Scroll-to-latest lost its accepted appearance: ${JSON.stringify(latestLayout)}`);
  await page.evaluate(() => syncRuleAssistance());
  assert(await latest.isVisible() && await root.locator(".assist-chat-response").evaluate(node => node.scrollTop) === 0,
    "Rerendering pulled the reader down instead of retaining the earlier reply");
  await page.locator("#assist-panel-toggle").click();
  await page.locator("#assist-panel-toggle").click();
  await page.waitForFunction(() => !ruleAssistance.followOutput && !document.querySelector("[data-assist-scroll-latest]").hidden);
  assert(await root.locator(".assist-chat-response").evaluate(node => node.scrollTop) === 0,
    "Hiding and showing the sidebar lost the earlier reading position");
  await latest.click();
  await page.waitForFunction(() => document.querySelector("[data-assist-scroll-latest]").hidden);
  assert(await page.evaluate(() => ruleAssistance.followOutput) && await root.locator(".assist-chat-response").evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop <= 4),
    "Scroll-to-latest did not reach the bottom and restore output following");

  await input.fill("Keep this unsent text.");
  await page.evaluate(() => ruleAssistance.persistence);
  await clear.click();
  const originalViewport = page.viewportSize();
  await page.setViewportSize({ width: 1100, height: 720 });
  await page.waitForFunction(() => {
    const bounds = document.querySelector("[data-assist-new-chat-dialog]").getBoundingClientRect();
    const anchor = document.querySelector("[data-assist-clear]").getBoundingClientRect();
    return Math.abs(bounds.right - anchor.right) < 1 && bounds.right <= innerWidth - 12 && bounds.bottom <= innerHeight - 12;
  });
  assert(await newChatDialog.evaluate(node => node.getBoundingClientRect().width === 360),
    "New Chat did not retain its shared picker width after a viewport resize");
  await page.setViewportSize(originalViewport);
  await root.locator("[data-assist-model]").click();
  assert(!await newChatDialog.count() && await page.locator("#assist-model-picker").isVisible(),
    "Opening the model picker left competing New Chat confirmation controls");
  await clear.click();
  assert(!await page.locator("#assist-model-picker").count() && await newChatDialog.isVisible(),
    "Opening New Chat left the model picker open");
  await newChatDialog.press("Escape");
  for (const dismissal of ["cancel", "keyboard-cancel", "close", "escape", "outside", "toggle"]) {
    const before = await page.evaluate(() => JSON.stringify({ chat: ruleAssistance, session: state.session }));
    if (dismissal === "cancel") {
      await input.focus();
      await clear.focus();
      await page.waitForFunction(() => document.getElementById("status-surface-tooltip").classList.contains("visible"));
    }
    await clear.click();
    assert(await newChatDialog.locator(".button[data-assist-new-chat-cancel]").evaluate(button => button === document.activeElement),
      "New Chat confirmation did not default focus to Cancel");
    const closedConfirm = await newChatDialog.locator("[data-assist-new-chat-confirm]").elementHandle();
    if (dismissal === "escape") await newChatDialog.press("Escape");
    else if (dismissal === "outside") await input.click();
    else if (dismissal === "toggle") await clear.click();
    else if (dismissal === "keyboard-cancel") await newChatDialog.locator(".button[data-assist-new-chat-cancel]").press("Enter");
    else await newChatDialog.locator(dismissal === "cancel" ? ".button[data-assist-new-chat-cancel]" : ".assist-new-chat-close").click();
    await newChatDialog.waitFor({ state: "detached" });
    await closedConfirm.evaluate(button => button.click());
    assert(await page.evaluate(snapshot => JSON.stringify({ chat: ruleAssistance, session: state.session }) === snapshot, before),
      `${dismissal} or a closed confirmation changed the chat or saved rule state`);
    assert(dismissal === "outside" ? await input.evaluate(node => node === document.activeElement)
      : await clear.evaluate(node => node === document.activeElement), `${dismissal} redirected focus from its intended control`);
    if (["cancel", "keyboard-cancel", "escape"].includes(dismissal)) {
      assert(await clear.evaluate(node => !node.matches(":focus-visible") && getComputedStyle(node).outlineStyle === "none"),
        `${dismissal} left a focus rectangle on the New Chat trigger`);
    }
    if (dismissal === "cancel") {
      await page.waitForTimeout(await page.evaluate(() => WORKBENCH_TOOLTIP_DELAY_MS + 100));
      assert(!await page.locator("#status-surface-tooltip").evaluate(node => node.classList.contains("visible")),
        "Cancel immediately resurfaced the New Chat tooltip after restoring focus");
    }
    if (dismissal === "escape") {
      await clear.press("Tab");
      await page.keyboard.press("Shift+Tab");
      assert(await clear.evaluate(node => node === document.activeElement && node.matches(":focus-visible")
        && getComputedStyle(node).outlineStyle !== "none"),
      "New Chat lost its normal keyboard focus indicator after programmatic focus restoration");
      assert(await clear.evaluate(node => {
        const style = getComputedStyle(node);
        const bounds = node.getBoundingClientRect();
        const clip = node.closest(".assist-sidebar-content").getBoundingClientRect();
        const extent = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
        return bounds.top - extent >= clip.top && bounds.bottom + extent <= clip.bottom
          && bounds.left - extent >= clip.left && bounds.right + extent <= clip.right;
      }), "The sidebar clipped the New Chat keyboard focus rectangle");
    }
  }
  const retainedBeforeNavigation = await page.evaluate(() => JSON.stringify(ruleAssistance.turns));
  await clear.click();
  await page.evaluate(key => selectCandidate(state.candidates.find(candidate => candidate.key !== key).key), setup.key);
  assert(!await newChatDialog.count(), "Changing chat context left a stale New Chat confirmation open");
  await page.evaluate(key => selectCandidate(key), setup.key);
  assert(await page.evaluate(before => JSON.stringify(ruleAssistance.turns) === before, retainedBeforeNavigation),
    "Dismissing New Chat through navigation cleared its originating conversation");
  const beforeFailedClear = await page.evaluate(() => JSON.stringify({
    turns: ruleAssistance.turns, input: ruleAssistance.input, conversationId: ruleAssistance.conversationId, session: state.session
  }));
  const failClear = async route => {
    if (workingDataOperation(route.request()) !== "new-chat") return route.fallback();
    await route.fulfill({ status: 409, json: { error: { code: "conflict", message: "Synthetic chat clear failure." } } });
  };
  await page.route("**/working-data", failClear);
  try {
    await clear.click();
    await newChatDialog.locator("[data-assist-new-chat-confirm]").click();
    await page.getByText("Chat was not cleared: Synthetic chat clear failure.", { exact: true }).waitFor();
    await page.waitForFunction(() => !ruleAssistance.clearing);
    assert(await page.evaluate(before => JSON.stringify({
      turns: ruleAssistance.turns, input: ruleAssistance.input, conversationId: ruleAssistance.conversationId, session: state.session
    }) === before, beforeFailedClear), "A failed SQL clear discarded history, input, conversation ownership, or decisions");
    await page.getByRole("button", { name: "Dismiss Notification", exact: true }).click();
  } finally {
    await page.unroute("**/working-data", failClear);
  }
  await confirmNewChat();
  assert(await clear.isDisabled() && await input.inputValue() === "Keep this unsent text."
    && await editor.inputValue() === setup.text, "Clear did not preserve unsent input and draft");
  failNext = true;
  await send.click();
  await root.locator(".assist-chat-error").getByText("Synthetic assistance failure.", { exact: true }).waitFor();
  assert(await input.inputValue() === "Keep this unsent text." && requests[2].messages.length === 1, "Clearing did not reset model context or failure lost input");
  assert(!await root.locator(".assist-chat-operation-message .shimmer-heading").count(), "A genuine failure was rendered as an animated waiting phrase");
  const errorPanel = root.locator(".assist-chat-error");
  const errorFillsReply = await errorPanel.evaluate(node => {
    const transcript = node.parentElement;
    const style = getComputedStyle(transcript);
    const availableWidth = transcript.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return Math.abs(node.getBoundingClientRect().width - availableWidth) <= 1;
  });
  assert(errorFillsReply, "Assistance error panel did not fill the reply area's available width");
  assert(await errorPanel.locator(".assist-chat-error-reference").textContent() === `Diagnostic Reference: ${"d".repeat(32)}`
    && await errorPanel.evaluate(node => node.parentElement.id === "rule-assistance-conversation")
    && !await root.locator(".error-banner").count(), "Assistance failure lost its dedicated inline notification or diagnostic reference");
  async function assertCompactChatError() {
    const presentation = await errorPanel.evaluate(node => {
      const style = getComputedStyle(node);
      const content = node.querySelector(".assist-chat-error-content");
      const retry = node.querySelector("[data-assist-error-retry]");
      return {
        compact: style.padding === "8px 12px" && node.querySelector(":scope > .codicon").getBoundingClientRect().width === 16,
        noRetiredControls: !node.querySelector(".assist-chat-error-title,[data-assist-error-dismiss]"),
        labelSemibold: getComputedStyle(node.querySelector(".assist-chat-error-reference-label")).fontWeight === "600",
        identifierRegular: getComputedStyle(node.querySelector(".assist-chat-error-reference")).fontWeight === "400",
        retryAtRight: Math.abs(retry.getBoundingClientRect().right - content.getBoundingClientRect().right) < 1
      };
    });
    assert(Object.values(presentation).every(Boolean), `Compact chat error reverted or lost alignment: ${JSON.stringify(presentation)}`);
  }
  await assertCompactChatError();
  const genericFallback = await page.evaluate(() => {
    const turn = ruleAssistance.turns.at(-1);
    const failure = turn.error;
    try {
      turn.error = null;
      syncRuleAssistance();
      const error = document.querySelector(".assist-chat-error");
      return error.querySelector(".assist-chat-error-message > p").textContent === "The AI chat request could not be completed."
        && getComputedStyle(error).padding === "8px 12px"
        && !error.querySelector(".assist-chat-error-title,.assist-chat-error-reference,[data-assist-error-dismiss]");
    } finally {
      turn.error = failure;
      syncRuleAssistance();
    }
  });
  assert(genericFallback, "Generic fallback revived the old card or fabricated diagnostic details");
  const failedState = await page.evaluate(() => ({ session: JSON.stringify(state.session), input: ruleAssistance.input, turns: ruleAssistance.turns.length }));
  const requestsBeforeRetry = requests.length;
  await input.fill("Preserve this different unsent input.");
  failNext = true;
  holdNext = true;
  pending = null;
  await errorPanel.locator("[data-assist-error-retry]").click();
  await waitForHeldReply();
  await pending();
  await page.waitForFunction(() => !ruleAssistance.active && ruleAssistance.turns.at(-1).failed);
  await assertCompactChatError();
  assert(requests.length === requestsBeforeRetry + 1
    && await page.evaluate(before => JSON.stringify(state.session) === before.session && ruleAssistance.turns.length === before.turns, failedState)
    && await input.inputValue() === "Preserve this different unsent input.",
  "A failed Retry duplicated history, changed saved decisions, or discarded newer input");
  await editor.fill(setup.text + " Changed after failure.");
  assert(await errorPanel.locator("[data-assist-error-retry]").isDisabled(), "Retry remained enabled for a different wording snapshot");
  await editor.fill(setup.text);
  assert(await errorPanel.locator("[data-assist-error-retry]").isEnabled(), "Restoring request wording did not re-enable Retry");
  await input.fill("Preserve this different unsent input.");
  holdNext = true;
  pending = null;
  await errorPanel.locator("[data-assist-error-retry]").click();
  await waitForHeldReply();
  assert(await input.inputValue() === "Preserve this different unsent input.", "Starting Retry cleared an unrelated unsent draft");
  await pending();
  await page.waitForFunction(() => !ruleAssistance.active && Boolean(ruleAssistance.turns.at(-1).answer));
  assert(requests.length === requestsBeforeRetry + 2 && requests.at(-1).messages.at(-1).content === "Keep this unsent text."
    && await page.evaluate(count => ruleAssistance.turns.length === count, failedState.turns)
    && await input.inputValue() === "Preserve this different unsent input.", "Explicit Retry duplicated the turn, retried another question or discarded unsent input");
  await input.fill("Keep this unsent text.");
  await confirmNewChat();
  staleNext = true;
  await send.click();
  await page.waitForFunction(() => !ruleAssistance.active && Boolean(ruleAssistance.turns.at(-1)?.answer));
  assert(!await root.locator(".assist-chat-error").count()
    && await page.evaluate(() => ruleAssistance.turns.at(-1).answer.requestId !== "stale"),
    "A malformed delivery hid the SQL-accepted answer instead of recovering its originating request");

  await confirmNewChat();
  await input.fill("Check the suggestion handoff race.");
  await send.click();
  await page.waitForFunction(() => !ruleAssistance?.active);
  const handoffReply = await page.evaluate(() => ({
    answered: Boolean(ruleAssistance?.turns[0]?.answer),
    status: ruleAssistance?.turns[0]?.status,
    input: ruleAssistance?.input
  }));
  assert(handoffReply.answered, `Suggestion race fixture did not receive a successful reply: ${JSON.stringify(handoffReply)}`);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
    writeText: text => new Promise(resolve => {
      globalThis.__assistanceCopiedWording = text;
      globalThis.__assistanceReleaseCopy = resolve;
    })
  } }));
  await suggestion.hover();
  await copy.click();
  await page.waitForFunction(() => typeof globalThis.__assistanceReleaseCopy === "function");
  await confirmNewChat();
  await page.evaluate(() => { globalThis.__assistanceReleaseCopy(); delete globalThis.__assistanceReleaseCopy; });
  assert(await editor.inputValue() === setup.text && await copy.count() === 0
    && await page.evaluate(session => JSON.stringify(state.session) === session, setup.session), "Completing a cleared copy mutated the editor, draft or conversation");
  await input.fill("Keep this unsent text.");

  holdNext = true;
  await send.click();
  await waitForHeldReply();
  await send.click();
  await page.waitForFunction(() => !ruleAssistance.active);
  assert(await root.locator(".assist-chat-operation-message").textContent() === "Operation canceled.",
    "Cancellation did not render its completed status");
  await pending();
  assert(!await root.locator(".assist-chat-ai-message").count() && await input.inputValue() === "Keep this unsent text.",
    "Cancellation accepted a late reply or discarded the request text");
  assert(!await root.locator(".assist-chat-operation-message .shimmer-heading").count(), "Cancellation retained animated waiting text");

  const disclosure = page.locator("#assist-panel-toggle");
  const sidebarClose = root.locator("[data-assist-sidebar-close]");
  const savedBeforeNavigation = await page.evaluate(() => JSON.stringify(state.session));
  const headerGeometry = () => disclosure.evaluate((node) => ({ left: node.getBoundingClientRect().left, width: node.getBoundingClientRect().width }));
  await sidebarClose.click();
  assert(!await sidebar.isVisible() && await disclosure.getAttribute("data-workbench-tooltip") === "Show AI assistance"
    && await disclosure.getAttribute("aria-pressed") === "false"
    && await disclosure.locator("use").getAttribute("href") === "sprite/sprite.svg#codicon-layout-sidebar-right-off",
  "Closing assistance did not synchronize the titlebar preference, icon, and tooltip");
  const initialCollapsedGeometry = await headerGeometry();
  await disclosure.click();
  assert(await input.inputValue() === "Keep this unsent text." && await editor.inputValue() === setup.text,
    "Sidebar visibility toggling discarded unsent request or proposed rule text");

  holdNext = true;
  await send.click();
  await waitForHeldReply();
  await disclosure.click();
  assert(!await sidebar.isVisible() && await page.evaluate(() => Boolean(ruleAssistance.active)),
    "Hiding the sidebar cancelled its running request");
  const collapsedGeometry = await headerGeometry();
  assert(collapsedGeometry.left === initialCollapsedGeometry.left && collapsedGeometry.width === initialCollapsedGeometry.width,
    "Request activity shifted the shared titlebar toggle");
  await disclosure.click();
  assert(!await root.locator("[data-assist-header-cancel],.assist-header-working").count()
    && await send.getAttribute("aria-label") === "Cancel operation", "Sidebar retained duplicate header controls or lost composer cancellation");
  const borderMotion = await root.locator(".waiting-panel").evaluate(async (node) => {
    const animations = node.getAnimations().filter((animation) => animation.animationName === "waiting-panel-chase");
    const initialTimes = animations.map((animation) => animation.currentTime);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      normalMotion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
      name: getComputedStyle(node).animationName,
      advancing: animations.some((animation, index) => animation.playState === "running"
        && typeof initialTimes[index] === "number" && animation.currentTime > initialTimes[index])
    };
  });
  assert(borderMotion.normalMotion && borderMotion.name === "waiting-panel-chase" && borderMotion.advancing,
    "Sidebar activity stopped advancing the shared border animation during normal motion");
  await send.click();
  await page.waitForFunction(() => !ruleAssistance.active);
  assert(!await root.locator(".assist-chat-animation-layer").count(), "Cancellation retained the busy border");
  await pending();
  assert(!await root.locator(".assist-chat-ai-message").count(), "Cancellation accepted a late reply");

  failNext = true;
  await send.click();
  await page.waitForFunction(() => !ruleAssistance.active && ruleAssistance.turns.at(-1)?.failed);
  await disclosure.click();
  assert(!await sidebar.isVisible(), "Failure prevented the sidebar from being hidden");
  await disclosure.click();
  assert(await root.locator(".assist-chat-error").isVisible() && !await root.locator(".assist-chat-animation-layer").count(),
    "Reopening the sidebar discarded its failure or retained a stale busy border");
  await confirmNewChat();
  assert(!await root.locator(".assist-chat-error").count(), "Clearing conversation retained a stale failure");
  const sharedNavigation = await page.evaluate(async () => {
    const chat = ruleAssistance;
    const node = document.querySelector("[data-rule-assistance]");
    const panel = document.getElementById("rule-assistance-panel");
    const toggle = document.getElementById("assist-panel-toggle");
    showCandidatePane("candidates");
    const onList = node.isConnected && ruleAssistance === chat && panel.hidden && !toggle.disabled && toggle.getBoundingClientRect().width > 0;
    showCandidatePane("details");
    setRuleAssistanceExpanded(false);
    showCandidatePane("candidates");
    showCandidatePane("details");
    const collapsedRetained = panel.hidden && !toggle.disabled && !ruleAssistanceExpanded;
    setRuleAssistanceExpanded(true);
    switchView("plan");
    const onPlan = panel.hidden && !toggle.disabled;
    switchView("preview");
    const onPreview = panel.hidden && !toggle.disabled;
    switchView("catalog");
    const retainedChrome = [node, node.querySelector(".assist-header"), node.querySelector(".assist-chat-composer"), node.querySelector(".assist-goal"), toggle.querySelector("svg")];
    let visibilityChanges = 0;
    const observer = new MutationObserver(records => { visibilityChanges += records.length; });
    observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    setWorkspaceTab("rule-issues");
    const onIssues = !panel.hidden && !toggle.disabled && ruleAssistance !== chat
      && ruleAssistance.viewKind === "rule-issues" && ruleAssistance.ruleIssueId === state.activeRuleIssueKey;
    setWorkspaceTab("candidate-sources");
    await Promise.resolve();
    observer.disconnect();
    const stableTransition = visibilityChanges === 0 && retainedChrome.every(control => control.isConnected);
    setWorkspaceTab("assessment-results");
    const onAssessment = panel.hidden && !toggle.disabled && toggle.parentElement.classList.contains("topbar-actions");
    setWorkspaceTab("candidate-sources");
    return { onList, onAssessment, onPlan, onPreview, onIssues, collapsedRetained, stableTransition, retained: ruleAssistance === chat && document.querySelectorAll("[data-rule-assistance]").length === 1 && document.querySelectorAll("#assist-panel-toggle").length === 1 && !panel.hidden && !toggle.disabled };
  });
  assert(Object.values(sharedNavigation).every(Boolean),
    `Contextual sidebar navigation lost control availability, expansion preference, or the shared conversation: ${JSON.stringify(sharedNavigation)}`);

  async function startHeldRequest(question) {
    pending = null;
    await input.fill(question);
    holdNext = true;
    try {
      await send.click();
    } catch (error) {
      if (error.name !== "TimeoutError") throw error;
      const persistence = await page.evaluate(() => {
        const notification = document.querySelector("#toast.visible.error #toast-message");
        const sources = ["Chat input could not be confirmed as saved:", "Chat request completion could not be confirmed:", "Saved chat state needs recovery:"];
        return {
          notification: notification ? sources.find(source => notification.textContent.startsWith(source)) || "Unexpected error notification" : null,
          errorCode: ruleAssistance.persistenceError?.code || null,
          recovered: ruleAssistance.persistenceError === null,
          composerRevision: ruleAssistance.composerRevision
        };
      });
      throw new Error(`Held request click failed; chat persistence: ${JSON.stringify(persistence)}\n${error.message}`, { cause: error });
    }
    await waitForHeldReply();
    assert(await input.inputValue() === "" && await root.locator(".assist-chat-user-message").last().textContent() === question,
      "Held request retained submitted input or lost its transcript question");
  }
  const excluded = await page.evaluate(() => {
    const candidate = state.assessedCandidates.find(item => !item.assessment.hostedApplicable && getDecision(item).proposedText?.trim());
    return candidate ? { key: candidate.key, text: getDecision(candidate).proposedText } : null;
  });
  assert(Boolean(excluded), "The fixture has no complete excluded assessment for sidebar context checks");
  async function startContext(view, key, question) {
    await page.evaluate(({ view, key }) => {
      setWorkspaceTab(view);
      if (view === "assessment-results") { selectAssessmentResult(key); showAssessmentPane("details"); }
      else { selectCandidate(key); showCandidatePane("details"); }
    }, { view, key });
    await startHeldRequest(question);
    return { release: pending, contextKey: await page.evaluate(() => ruleAssistance.contextKey) };
  }
  const assessment = await startContext("assessment-results", excluded.key, "Assessment context one");
  assert(requests.at(-1).proposedText === excluded.text, "Assessment assistance used the hidden Candidate editor");
  const candidate = await startContext("candidate-sources", setup.key, "Candidate context one");
  assert(requests.at(-1).messages.length === 1 && requests.at(-1).messages[0].content === "Candidate context one"
    && await page.evaluate(({ assessment, candidate }) => Boolean(ruleAssistanceChats.get(assessment).active && ruleAssistanceChats.get(candidate).active),
      { assessment: assessment.contextKey, candidate: candidate.contextKey }), "Independent chats mixed histories, blocked one another, or cancelled navigation");
  await assessment.release();
  await page.waitForFunction((key) => !ruleAssistanceChats.get(key).active, assessment.contextKey);
  assert(await page.evaluate(() => Boolean(ruleAssistance.active) && document.querySelector(".assist-chat-composer").classList.contains("assist-chat-running")),
    "A completed Assessment request cleared Candidate's running state");
  await page.evaluate(() => setWorkspaceTab("assessment-results"));
  assert(!await root.locator(".assist-chat-animation-layer").count() && await send.getAttribute("aria-label") === "Send request",
    "Returning to completed Assessment inherited Candidate's running border or Cancel control");
  await assertReadOnlyComposer(page, assert);
  const assessmentNode = await root.elementHandle();
  await candidate.release();
  await page.waitForFunction((key) => !ruleAssistanceChats.get(key).active, candidate.contextKey);
  assert(await assessmentNode.evaluate((node) => node === document.querySelector("[data-rule-assistance]")),
    "An inactive chat completion repainted the current conversation");
  const assessmentSecond = await startContext("assessment-results", excluded.key, "Assessment context two");
  const candidateSecond = await startContext("candidate-sources", setup.key, "Candidate context two");
  await page.evaluate(() => setWorkspaceTab("assessment-results"));
  await candidateSecond.release();
  await page.waitForFunction((key) => !ruleAssistanceChats.get(key).active, candidateSecond.contextKey);
  assert(await page.evaluate(() => Boolean(ruleAssistance.active) && document.querySelector(".assist-chat-composer").classList.contains("assist-chat-running")),
    "Candidate completing first cleared Assessment's running state");
  await page.evaluate(() => setWorkspaceTab("candidate-sources"));
  assert(!await root.locator(".assist-chat-animation-layer").count(), "Completed Candidate inherited Assessment's running border");
  await assessmentSecond.release();
  await page.waitForFunction((key) => !ruleAssistanceChats.get(key).active, assessmentSecond.contextKey);
  const assessmentCanceled = await startContext("assessment-results", excluded.key, "Assessment context canceled");
  const candidateIndependent = await startContext("candidate-sources", setup.key, "Candidate context independent");
  await page.evaluate(() => setWorkspaceTab("assessment-results"));
  await send.click();
  await page.waitForFunction(() => !ruleAssistance.active);
  await assessmentCanceled.release();
  assert(await page.evaluate((key) => !ruleAssistance.active && !ruleAssistance.turns.at(-1).answer
    && ruleAssistance.turns.at(-1).status === "Operation canceled." && Boolean(ruleAssistanceChats.get(key).active), candidateIndependent.contextKey),
  "Cancel accepted a stale reply or stopped another chat");
  await confirmNewChat(() => page.evaluate(() => setWorkspaceTab("candidate-sources")));
  await page.evaluate(() => setWorkspaceTab("assessment-results"));
  assert(await page.evaluate((key) => ruleAssistance.turns.length === 0 && ruleAssistanceChats.get(key).turns.length === 3
    && Boolean(ruleAssistanceChats.get(key).active), candidate.contextKey),
    "New Assessment Chat modified Candidate's history or pending request");
  await candidateIndependent.release();
  await page.waitForFunction((key) => !ruleAssistanceChats.get(key).active, candidateIndependent.contextKey);
  assert(!await page.locator("[data-assist-navigation-dialog]").count(), "Navigation retained an obsolete cancellation dialog");
  assert(await page.evaluate(session => JSON.stringify(state.session) === session, savedBeforeNavigation),
    "Assessment chat changed its applicability, saved decisions or Plan membership");
  await page.evaluate(() => { setWorkspaceTab("candidate-sources"); selectProtectedRule(state.protectedRules[0].id); });
  assert(await page.evaluate(() => ruleAssistance === null) && !await root.count(),
    "Protected-rule selection retained an editable chat target");
  await page.evaluate(key => { setWorkspaceTab("assessment-results"); selectAssessmentResult(key); }, excluded.key);
  await page.evaluate(() => setWorkspaceTab("candidate-sources"));
  assert(await page.evaluate(() => ruleAssistance === null) && !await root.count(),
    "Returning to a protected-rule view retained an assessment chat target");
  await page.evaluate(key => selectCandidate(key), setup.key);
  const categories = await page.evaluate(() => Array.from(new Map(state.candidates.map((candidate) => [candidate.recommendation.category, candidate.key])).entries()));
  for (const [category, key] of categories) {
    await page.evaluate((key) => selectCandidate(key), key);
    const applicable = page.locator(".implementation-model-control-group");
    assert(await applicable.count() === (category === "implementation" ? 1 : 0)
      && !await page.getByText("Resource types apply only to implementation rules.", { exact: true }).count(),
      `Resource applicability leaked into ${category} or retained redundant guidance`);
    if (category === "implementation") assert(await applicable.locator("input").evaluateAll((nodes) => nodes.map((node) => node.value).join(",")) === "legacy,typed,framework",
      "Implementation applicability lost its existing three resource models");
  }
  await page.evaluate((key) => selectCandidate(key), setup.key);
  await input.fill("Retain this chat across rule selection.");
  const retainedTurnCount = await page.evaluate(() => ruleAssistance.turns.length);
  await page.evaluate((key) => {
    const other = state.candidates.find((candidate) => candidate.key !== key);
    selectCandidate(other.key);
    selectCandidate(key);
  }, setup.key);
  assert(await input.inputValue() === "Retain this chat across rule selection."
    && await page.evaluate((count) => ruleAssistance.turns.length === count, retainedTurnCount),
    "Returning to a rule discarded its owned conversation or unsent input");
  await confirmNewChat();
  const exactSubmittedInput = "  Restore this exact submitted draft.\n";
  await input.fill(exactSubmittedInput);
  failNext = true;
  holdNext = true;
  await send.click();
  await waitForHeldReply();
  assert(await input.inputValue() === "", "A pending failed request retained its submitted input");
  await pending();
  await page.waitForFunction(() => !ruleAssistance.active && ruleAssistance.turns.at(-1).failed);
  assert(await input.inputValue() === exactSubmittedInput, "Failure did not restore the exact submitted draft, including whitespace");
  holdNext = true;
  await errorPanel.locator("[data-assist-error-retry]").click();
  await waitForHeldReply();
  assert(await input.inputValue() === "" && await root.locator(".assist-chat-user-message").count() === 1,
    "Retry did not clear the restored submitted input or duplicated its transcript turn");
  await pending();
  await page.waitForFunction(() => !ruleAssistance.active && Boolean(ruleAssistance.turns.at(-1).answer));
  assert(await input.inputValue() === "", "Successful Retry restored text that had already been submitted");
  for (const outcome of ["success", "failure", "cancellation"]) {
    const submitted = `Submitted before ${outcome}.`;
    const newer = outcome === "success" ? submitted : `Newer draft during ${outcome}.`;
    failNext = outcome === "failure";
    await startHeldRequest(submitted);
    await page.evaluate(value => { ruleAssistance.input = value; syncRuleAssistance(); }, newer);
    if (outcome === "cancellation") {
      await send.click();
      await page.waitForFunction(() => !ruleAssistance.active);
    }
    await pending();
    await page.waitForFunction(() => !ruleAssistance.active);
    assert(await input.inputValue() === newer, `${outcome} overwrote newer composer input`);
  }
  await input.fill("Restore this conversation from SQL.");
  await send.click();
  await page.waitForFunction(() => !ruleAssistance.active && Boolean(ruleAssistance.turns.at(-1)?.answer));
  await input.fill("Restore this unsent input.");
  const persistedChats = await page.evaluate(async () => {
    await Promise.all([...ruleAssistanceChats.values()].map(chat => chat.persistence));
    const working = await requestWorkingData("load-workbench");
    return working.conversations;
  });
  const requestsBeforeReload = requests.length;
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#workspace")?.classList.contains("icon-paint-pending") === false);
  await page.evaluate((key) => { selectCandidate(key); showCandidatePane("details"); }, setup.key);
  assert(await input.inputValue() === "Restore this unsent input." && !await clear.isDisabled()
    && requests.length === requestsBeforeReload, "Reload lost saved conversation input or replayed an AI request");
  const restoredChats = await page.evaluate(() => [...ruleAssistanceChats.values()].map(chat => ({
    id: chat.conversationId, viewKind: chat.viewKind, targetKey: chat.ruleIssueId || chat.candidateKey,
    input: chat.input, messages: chat.turns.flatMap(turn => [
      { role: "user", requestId: turn.requestId || turn.answer?.requestId, content: turn.question },
      ...(turn.answer ? [{ role: "assistant", requestId: turn.answer.requestId, content: turn.answer.message,
        suggestedWording: turn.answer.suggestedWording, model: turn.answer.model,
        reasoningEffort: turn.answer.reasoningEffort, elapsedMilliseconds: turn.answer.elapsedMilliseconds }] : [])
    ])
  })));
  assert(persistedChats.every(saved => {
    const restored = restoredChats.find(chat => chat.id === saved.id);
    return restored && restored.viewKind === saved.viewKind && restored.targetKey === saved.targetKey
      && restored.input === saved.input && restored.messages.length === saved.messages.length
      && restored.messages.every((message, index) => Object.entries(message)
        .every(([key, value]) => saved.messages[index][key] === value));
  }), "Reload did not restore SQL-owned histories, accepted answers, or independent chat contexts");
  await confirmNewChat();
  assert(await clear.isDisabled() && await input.inputValue() === "Restore this unsent input.",
    "Only explicit New Chat should clear the restored history while preserving its composer");
  await page.unroute("**/assist-rule");
  for (const response of [
    { status: 404, body: "Missing catalog" },
    { status: 200, contentType: "application/json", body: "not-json" },
    { status: 200, json: ["duplicate", "duplicate"] }
  ]) {
    await page.route("**/assistance-waiting-phrases.json", (route) => route.fulfill(response));
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Workbench Could Not Load", exact: true }).waitFor();
    assert(await page.evaluate(() => state.bundle === null && state.session === null)
      && !await page.locator("[data-rule-assistance]").count(), "A missing or invalid waiting catalog silently fell back to a working UI");
    await page.unroute("**/assistance-waiting-phrases.json");
  }
  await openWorkbench(page, baseUrl);
  assert(await page.evaluate((expected) => JSON.stringify(ruleAssistanceWaitingPhrases) === JSON.stringify(expected), expectedWaitingPhrases),
    "The complete waiting-phrase catalog did not recover after explicit load failures");
  await assertRuleIssueChat(page, assert, setup.key);
  await assertRuleIssuePagerResize(page, assert);
}

async function assertRuleIssuePagerResize(page, assert) {
  await page.evaluate(() => {
    const base = state.ruleIssueBundle.issues.find(issue => !issue.protectedRuleIds.length);
    const source = base?.rules[0];
    const related = state.bundle.candidates.filter(candidate => candidate.recommendation?.hostedId
      && candidate.recommendation.hostedId !== source?.id && candidate.catalogMapping.state !== "active").slice(0, 3).map(candidate => ({
      id: candidate.recommendation.hostedId, status: "proposed", text: candidate.recommendation.ruleText,
      disposition: candidate.recommendation.action === "add" ? "promote" : candidate.recommendation.action,
      candidateKeys: [`${candidate.source.lane}:${candidate.source.id}:${candidate.assessment.id}`]
    }));
    if (!base || related.length !== 3 || new Set(related.map(rule => rule.id)).size !== 3) {
      throw new Error("Pagination requires complete issue and distinct candidate fixtures");
    }
    globalThis.__issuePagerFixture = {
      bundle: state.ruleIssueBundle, issues: state.ruleIssues, filter: state.ruleIssueFilter,
      active: state.activeRuleIssueKey, selections: state.ruleIssueSelections,
      width: ruleIssuesListWidth, expanded: ruleAssistanceExpanded, tab: state.workspaceTab,
      session: JSON.stringify(state.session)
    };
    const kinds = ["contradiction", "duplicate", "overlap"];
    const bundle = structuredClone(state.ruleIssueBundle);
    bundle.issues = related.map((rule, index) => {
      const issue = structuredClone(base);
      const kind = kinds[index];
      issue.id = `pager-fixture:${kind}:${source.id}:${rule.id}`;
      issue.classification = kind;
      issue.label = kind;
      issue.title = `Synthetic ${kind} relationship`;
      issue.bannerTitle = issue.title;
      issue.bannerMessage = `Synthetic ${kind} evidence for ${source.id} and ${rule.id}.`;
      issue.ruleIds = [source.id, rule.id];
      issue.candidateKeys = [...new Set([...base.candidateKeys, ...rule.candidateKeys])];
      issue.rules = [structuredClone(source), structuredClone(rule)];
      issue.relationships = [{ sourceRuleId: source.id, relatedRuleId: rule.id,
        relationship: kind === "contradiction" ? "conflicts" : kind === "duplicate" ? "equivalent" : "partial-overlap",
        kind, rationale: issue.bannerMessage, candidateKey: issue.candidateKeys[0] }];
      issue.assessmentSummary = issue.bannerMessage;
      issue.wording = { status: "selected", label: "Suggested Consolidated Wording", presentation: "member", text: rule.text, sourceRuleId: rule.id };
      return issue;
    });
    validateRuleIssueBundle(bundle);
    state.ruleIssueBundle = bundle;
    state.ruleIssues = structuredClone(bundle.issues);
    state.ruleIssueFilter = "overlap";
    state.activeRuleIssueKey = bundle.issues.at(-1).id;
    state.ruleIssueSelections = {};
    setRuleAssistanceExpanded(false);
    setWorkspaceTab("rule-issues");
  });
  try {
    const resizer = page.locator("#rule-issues-list-resizer");
    async function dragWidth(width) {
      const current = Number(await resizer.getAttribute("aria-valuenow"));
      const bounds = await resizer.boundingBox();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await page.mouse.down();
      await page.mouse.move(bounds.x + bounds.width / 2 + width - current, bounds.y + bounds.height / 2, { steps: 4 });
      await page.mouse.up();
    }
    await dragWidth(620);
    await page.waitForFunction(() => !elements["rule-issue-tab-pager"].classList.contains("paging"));
    assert(await page.evaluate(() => elements["rule-issues-previous"].hidden && elements["rule-issues-next"].hidden
      && [...elements["rule-issues-filters"].children].every(tab => !tab.classList.contains("rule-issue-tab-page-hidden"))),
    "Widening the issue list did not show all fitting categories and hide both chevrons");
    await dragWidth(360);
    await page.waitForFunction(() => elements["rule-issue-tab-pager"].classList.contains("paging")
      && [...elements["rule-issues-filters"].children].filter(tab => !tab.classList.contains("rule-issue-tab-page-hidden")).length === 2);
    assert(await page.evaluate(() => {
      const visible = [...elements["rule-issues-filters"].children].filter(tab => !tab.classList.contains("rule-issue-tab-page-hidden"));
      const width = visible.reduce((total, tab) => total + tab.getBoundingClientRect().width + parseFloat(getComputedStyle(tab).marginRight || "0"), 0);
      return state.ruleIssueFilter === "overlap" && visible.at(-1).getAttribute("aria-selected") === "true"
        && width <= elements["rule-issue-tab-viewport"].clientWidth;
    }), "The final tab page did not back-fill a fitting neighbor while preserving the selection");
    await dragWidth(280);
    await page.waitForFunction(() => {
      const selected = elements["rule-issues-filters"].querySelector('[aria-selected="true"]');
      return elements["rule-issue-tab-pager"].classList.contains("paging") && !selected.classList.contains("rule-issue-tab-page-hidden");
    });
    assert(await page.evaluate(() => state.ruleIssueFilter === "overlap" && !elements["rule-issues-previous"].disabled),
      "Shrinking the list did not retain the selected category on its own page");
    const selectedPage = await page.evaluate(() => state.ruleIssueTabPage);
    await page.locator("#rule-issues-previous").click();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert(await page.evaluate(selectedPage => state.ruleIssueTabPage === selectedPage - 1 && state.ruleIssueFilter === "overlap", selectedPage),
      "The container observer snapped manual paging back to the selected category");
    await dragWidth(290);
    await page.waitForFunction(() => !elements["rule-issues-filters"].querySelector('[aria-selected="true"]').classList.contains("rule-issue-tab-page-hidden"));
    assert(await page.evaluate(() => JSON.stringify(state.session) === globalThis.__issuePagerFixture.session),
      "Issue-list resizing mutated saved decisions");
  } finally {
    await page.evaluate(() => {
      const saved = globalThis.__issuePagerFixture;
      state.ruleIssueBundle = saved.bundle;
      state.ruleIssues = saved.issues;
      state.ruleIssueFilter = saved.filter;
      state.activeRuleIssueKey = saved.active;
      state.ruleIssueSelections = saved.selections;
      setRuleIssuesListWidth(saved.width);
      setRuleAssistanceExpanded(saved.expanded);
      setWorkspaceTab(saved.tab);
      for (const [key, chat] of ruleAssistanceChats) {
        if (chat.ruleIssueId?.startsWith("pager-fixture:") && !chat.active && !chat.turns.length) ruleAssistanceChats.delete(key);
      }
      delete globalThis.__issuePagerFixture;
    });
  }
}

async function assertRuleIssueChat(page, assert, candidateKey) {
  const before = await page.evaluate(() => JSON.stringify(state.session));
  let releaseReply = null;
  let request = null;
  const handler = async route => {
    request = JSON.parse(Buffer.from(route.request().postDataJSON().payloadBase64, "base64").toString("utf8"));
    await new Promise(resolve => {
      releaseReply = async () => {
        const response = await route.fetch();
        assert(response.ok(), `The isolated Rule Issue worker failed with HTTP ${response.status()}`);
        await route.fulfill({ response });
        resolve();
      };
    });
  };
  await page.route("**/assist-rule", handler);
  try {
    await page.getByRole("tab", { name: /^Rule Issues/ }).click();
    const root = page.locator("[data-rule-assistance]");
    const input = root.locator(".assist-goal");
    await input.waitFor({ state: "visible" });
    const issue = await page.evaluate(() => ({ id: ruleAssistance.ruleIssueId, title: getRuleAssistanceTarget().title, candidateKey: ruleAssistance.candidateKey }));
    assert(issue.id && issue.candidateKey === null && await root.locator(".assist-chat-identity .assist-chat-context-label").textContent() === "Chat"
      && await root.locator(".assist-chat-context .assist-chat-context-label").textContent() === issue.title,
      "Rule Issues did not select its own issue identity and shared sidebar");
    await assertReadOnlyComposer(page, assert);
    await assertContextChipTruncation(page, assert);
    await input.fill("Why was this resolution suggested, and what if I disagree?");
    await root.locator("[data-assist-send]").click();
    for (let attempt = 0; !releaseReply && attempt < 200; attempt += 1) await page.waitForTimeout(25);
    assert(Boolean(releaseReply) && request.viewKind === "rule-issues" && request.ruleIssueId === issue.id
      && !Object.hasOwn(request, "candidateKey") && !Object.hasOwn(request, "proposedText") && !Object.hasOwn(request, "ruleIssue"),
      "Issue assistance sent candidate or client-supplied evidence instead of its bound issue identity");
    await page.getByRole("tab", { name: "Candidate Sources", exact: true }).click();
    await page.evaluate(key => { selectCandidate(key); showCandidatePane("details"); }, candidateKey);
    await input.fill("Preserve this separate candidate question.");
    await releaseReply();
    releaseReply = null;
    await page.waitForFunction(id => !ruleAssistanceChats.get(JSON.stringify(["rule-issues", id])).active, issue.id);
    assert(await input.inputValue() === "Preserve this separate candidate question." && !await root.locator(".assist-chat-ai-message").count(),
      "An inactive issue reply overwrote the selected candidate chat");
    await page.getByRole("tab", { name: /^Rule Issues/ }).click();
    assert(await root.locator(".assist-chat-ai-message").textContent().then(text => text.includes("Catalog advice <img src=x onerror=alert(1)>."))
      && !await root.locator(".assist-chat-inline-wording").count(), "Returning to the issue lost its reply or exposed a targeted replacement");
    await input.fill("Retain this unsent issue question.");
    await page.getByRole("tab", { name: "Candidate Sources", exact: true }).click();
    await page.getByRole("tab", { name: /^Rule Issues/ }).click();
    assert(await input.inputValue() === "Retain this unsent issue question.", "Issue navigation discarded its unsent question");
    await root.locator("[data-assist-clear]").click();
    await page.getByRole("dialog", { name: "Start a New Copilot Chat?", exact: true }).waitFor();
    await page.getByRole("dialog", { name: "Start a New Copilot Chat?", exact: true }).getByRole("button", { name: "New Chat", exact: true }).click();
    await page.waitForFunction(() => !ruleAssistance.clearing);
    assert(!await root.locator(".assist-chat-ai-message").count() && await input.inputValue() === "Retain this unsent issue question.",
      "Clearing an issue chat lost its unsent input or retained its old reply");
    await page.getByRole("tab", { name: "Candidate Sources", exact: true }).click();
    assert(await input.inputValue() === "Preserve this separate candidate question.", "Clearing an issue conversation cleared the candidate conversation");
    assert(await page.evaluate(before => JSON.stringify(state.session) === before, before), "Issue chat changed saved maintainer decisions");
  } finally {
    if (releaseReply) await releaseReply();
    await page.unroute("**/assist-rule", handler);
  }
}

module.exports = { name: "rule assistance", behaviorIds, viewport: { width: 1440, height: 900 }, run };
