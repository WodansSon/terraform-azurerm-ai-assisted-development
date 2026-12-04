const { getCandidateHierarchy, getCssTokenColor, openWorkbench, reviewCandidateRelationships, waitForWorkbenchTooltip } = require("../helpers/workbench.cjs");

const behaviorIds = [
  "WB-UX-TREE-001",
  "WB-UX-TREE-002",
  "WB-UX-TREE-003",
  "WB-UX-TREE-004",
  "WB-UX-TREE-005",
  "WB-UX-TREE-006",
  "WB-UX-TREE-007",
  "WB-UX-TREE-008",
  "WB-UX-TREE-009",
  "WB-UX-PILLS-001",
  "WB-UX-BUTTONS-001"
];

async function assertSharedButtons(page, assert) {
  const palettes = [
    { variant: "primary", fill: "rgb(15, 22, 29)", border: "rgb(26, 72, 109)", hoverFill: "rgb(21, 32, 41)", hoverBorder: "rgb(58, 160, 243)" },
    { variant: "review", fill: "rgb(15, 29, 19)", border: "rgb(44, 102, 67)", hoverFill: "rgb(21, 41, 27)", hoverBorder: "rgb(97, 226, 148)" },
    { variant: "warning-action", fill: "rgb(53, 42, 5)", border: "rgb(119, 99, 33)", hoverFill: "rgb(69, 59, 25)", hoverBorder: "rgb(184, 149, 0)" },
    { variant: "destructive", fill: "rgb(29, 15, 15)", border: "rgb(115, 48, 48)", hoverFill: "rgb(41, 21, 21)", hoverBorder: "rgb(255, 107, 107)" }
  ];
  const cases = palettes.flatMap(palette => [false, true].flatMap(neutral => [false, true].map(withIcon => ({
    ...palette, neutral, withIcon, classes: `${palette.variant}${neutral ? " neutral" : ""}`
  }))));
  cases.push(
    { ...palettes[0], classes: "", neutral: true, withIcon: false },
    { ...palettes[0], classes: "assist-chat-error-retry", neutral: true, withIcon: false },
    { ...palettes[3], classes: "error-action", neutral: false, withIcon: false }
  );
  const readButton = button => {
    const style = getComputedStyle(button);
    const bounds = button.getBoundingClientRect();
    const children = [...button.children].map(child => child.getBoundingClientRect());
    return {
      fill: style.backgroundColor, border: style.borderColor, color: style.color,
      size: style.fontSize, weight: style.fontWeight, lineHeight: style.lineHeight,
      radius: style.borderRadius, cursor: style.cursor, opacity: style.opacity,
      width: bounds.width, height: bounds.height,
      centered: children.every(child => Math.abs(child.top + child.height / 2 - bounds.top - bounds.height / 2) < 0.5)
        && Math.abs((children[0].left + children.at(-1).right) / 2 - bounds.left - bounds.width / 2) < 0.5
    };
  };
  await page.evaluate(cases => {
    const probe = document.createElement("section");
    probe.id = "shared-buttons-probe";
    probe.className = "type-ui";
    Object.assign(probe.style, { position: "fixed", left: "24px", top: "80px", zIndex: "200",
      display: "grid", gridTemplateColumns: "repeat(4, max-content)", gap: "8px",
      padding: "8px", background: "var(--paper)" });
    cases.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `button ${item.classes} clickable`;
      button.dataset.buttonProbe = String(index);
      button.innerHTML = `${item.withIcon ? icon("warning") : ""}<span class="button-label">Action</span>`;
      probe.appendChild(button);
    });
    document.querySelector(".app-shell").appendChild(probe);
  }, cases);
  try {
    await page.mouse.move(0, 0);
    const initial = await page.locator("#shared-buttons-probe button").evaluateAll(buttons => buttons.map(button => {
      const style = getComputedStyle(button);
      return { fill: style.backgroundColor, border: style.borderColor, color: style.color };
    }));
    for (const [index, item] of cases.entries()) {
      const button = page.locator(`[data-button-probe="${index}"]`);
      const resting = await button.evaluate(readButton);
      const expected = item.neutral
        ? { fill: "rgb(25, 26, 27)", border: "rgb(42, 43, 44)", color: "rgb(191, 191, 191)" }
        : { fill: item.fill, border: item.border, color: "rgb(255, 255, 255)" };
      assert(Object.entries(expected).every(([key, value]) => initial[index][key] === value),
        `Shared button resting palette differs for ${item.classes || "default"}: ${JSON.stringify(initial[index])}`);
      assert(Math.abs(resting.height - 36) < 0.1 && resting.radius === "6px" && resting.size === "14px"
        && resting.weight === "400" && resting.lineHeight === "20px" && resting.centered,
      `Shared button geometry or typography differs for ${item.classes || "default"}: ${JSON.stringify(resting)}`);
      if (item.withIcon) {
        const textWidth = await page.locator(`[data-button-probe="${index - 1}"]`).evaluate(button => button.getBoundingClientRect().width);
        assert(Math.abs(resting.width - textWidth - 24) < 0.5, "Optional button icons reserve an empty slot or lose their shared width and gap");
      }
      await button.hover();
      await page.waitForFunction(({ index, fill, border }) => {
        const style = getComputedStyle(document.querySelector(`[data-button-probe="${index}"]`));
        return style.backgroundColor === fill && style.borderColor === border && style.color === "rgb(255, 255, 255)";
      }, { index, fill: item.hoverFill, border: item.hoverBorder });
      await button.evaluate(button => { button.disabled = true; });
      const disabled = await button.evaluate(readButton);
      assert(disabled.fill === "rgb(20, 20, 20)" && disabled.border === "rgb(66, 66, 66)"
        && disabled.color === "rgb(92, 92, 92)" && disabled.opacity === "1"
        && disabled.cursor === "default" && Math.abs(disabled.height - resting.height) < 0.1,
      `Disabled button changed geometry or regained active hover colors: ${JSON.stringify(disabled)}`);
    }
    const first = page.locator('[data-button-probe="0"]');
    await first.evaluate(button => { button.disabled = false; button.setAttribute("aria-disabled", "true"); });
    for (const mode of ["aria", "class"]) {
      if (mode === "class") await first.evaluate(button => { button.removeAttribute("aria-disabled"); button.classList.add("disabled"); });
      await first.hover();
      const disabled = await first.evaluate(readButton);
      assert(disabled.fill === "rgb(20, 20, 20)" && disabled.border === "rgb(66, 66, 66)"
        && disabled.color === "rgb(92, 92, 92)" && disabled.cursor === "default",
      `${mode} disabled buttons do not consume the shared disabled palette`);
    }
    const commandHeights = await page.locator("#preview-review-toggle, #approve-export-button")
      .evaluateAll(buttons => buttons.map(button => ({ id: button.id, height: getComputedStyle(button).height })));
    assert(commandHeights.length === 2 && commandHeights.every(button => button.height === "36px"),
      `Preview commands retain compact size overrides: ${JSON.stringify(commandHeights)}`);
  } finally {
    await page.locator("#shared-buttons-probe").evaluate(probe => probe.remove());
  }
}

async function assertSharedPills(page, assert) {
  const presentation = await page.evaluate(() => {
    const palettes = [
      { name: "red", fill: "rgb(74, 37, 43)", border: "rgb(216, 93, 101)", variants: ["direction-badge negative", "recommendation-badge exclude", "recommendation-badge retire", "decision-badge exclude", "decision-badge retire", "catalog-status retired", "candidate-lifecycle retired", "candidate-state retired", "status-badge error", "status-badge excluded"] },
      { name: "green", fill: "rgb(23, 70, 56)", border: "rgb(63, 174, 120)", variants: ["direction-badge positive", "recommendation-badge add", "decision-badge add", "decision-badge update", "catalog-status mapped", "catalog-status active", "catalog-status protected", "status-badge success", "source-provenance-pill", "status-badge success rule-issue-kind resolved"] },
      { name: "amber", fill: "rgb(73, 56, 18)", border: "rgb(214, 157, 19)", variants: ["recommendation-badge defer", "decision-badge defer", "candidate-lifecycle deferred", "candidate-state deferred", "status-badge warning", "status-badge warning plan-detail-link", "preview-reference-status"] },
      { name: "blue", fill: "rgb(48, 59, 96)", border: "rgba(142, 160, 208, 0.72)", variants: ["recommendation-badge update", "recommendation-badge immutable", "recommendation-badge no-change", "decision-badge no-change", "candidate-lifecycle new", "candidate-state current"] },
      { name: "purple", fill: "rgb(53, 45, 92)", border: "rgb(143, 120, 216)", variants: ["candidate-lifecycle changed", "candidate-state changed", "candidate-lifecycle required", "candidate-state required"] },
      { name: "neutral", fill: "rgba(0, 0, 0, 0)", border: "rgb(191, 191, 191)", variants: ["catalog-status unmapped", "status-badge neutral", "plan-source-pill", "plan-membership-badge", "decision-badge"] }
    ];
    const probe = document.createElement("div");
    probe.className = "type-compact";
    probe.style.position = "fixed";
    probe.style.visibility = "hidden";
    document.body.appendChild(probe);
    try {
      const pills = palettes.map(palette => ({
        name: palette.name,
        failures: palette.variants.flatMap(variant => {
          const pill = document.createElement("span");
          pill.className = `ui-badge status-capsule ${variant}`;
          pill.innerHTML = "<span>Status</span>";
          probe.appendChild(pill);
          const style = getComputedStyle(pill);
          const text = getComputedStyle(pill.firstElementChild);
          const actual = { color: style.color, fill: style.backgroundColor, border: style.borderColor,
            weight: style.fontWeight, size: style.fontSize, textWeight: text.fontWeight,
            textSize: text.fontSize, height: pill.getBoundingClientRect().height };
          return actual.color === "rgb(255, 255, 255)" && actual.fill === palette.fill && actual.border === palette.border
            && style.borderStyle === "solid" && parseFloat(style.borderWidth) > 0
            && actual.weight === "600" && actual.size === "12px" && actual.textWeight === "600"
            && actual.textSize === "12px" && Math.abs(actual.height - 24) < 0.1
            ? [] : [{ variant, actual }];
        })
      }));
      const counts = [
        { classes: "", height: 24, size: "12px", fill: "rgb(0, 122, 204)" },
        { classes: "count-badge--compact", text: "3", height: 18, width: 18, size: "12px", fill: "rgb(0, 122, 204)" },
        { classes: "count-badge--compact", text: "100", height: 18, expands: true, size: "12px", fill: "rgb(0, 122, 204)" },
        { classes: "count-badge--compact count-badge--warning", text: "3", height: 18, width: 18, size: "12px", fill: "rgb(92, 74, 31)" },
        { classes: "count-badge--compact count-badge--warning", text: "100", height: 18, expands: true, size: "12px", fill: "rgb(92, 74, 31)" }
      ].map(expected => {
        const count = document.createElement("span");
        count.className = `ui-badge count-badge ${expected.classes}`;
        count.textContent = expected.text || "12";
        probe.appendChild(count);
        const style = getComputedStyle(count);
        const actual = { color: style.color, fill: style.backgroundColor, border: style.borderStyle,
          weight: style.fontWeight, size: style.fontSize, lineHeight: style.lineHeight,
          width: count.getBoundingClientRect().width, height: count.getBoundingClientRect().height };
        return { expected, actual, valid: actual.color === "rgb(255, 255, 255)" && actual.fill === expected.fill
          && actual.border === "none" && actual.weight === "600" && actual.size === expected.size && actual.lineHeight === "16px"
          && Math.abs(actual.height - expected.height) < 0.1
          && (expected.width === undefined || Math.abs(actual.width - expected.width) < 0.1)
          && (!expected.expands || actual.width > actual.height) };
      });
      const unwiredCounts = [...document.querySelectorAll(".stage-count-badge, #rule-issues-tab-count, .rule-issue-pane-switch .candidate-pane-tab > span, .count-badge")]
        .filter(count => !probe.contains(count))
        .filter(count => {
          const style = getComputedStyle(count);
          return !count.classList.contains("count-badge") || style.borderStyle !== "none"
            || style.color !== "rgb(255, 255, 255)" || style.fontWeight !== "600"
            || style.backgroundColor !== (count.classList.contains("count-badge--warning") ? "rgb(92, 74, 31)" : "rgb(0, 122, 204)");
        }).map(count => {
          const style = getComputedStyle(count);
          return { classes: count.className, color: style.color, fill: style.backgroundColor,
            border: style.borderStyle, weight: style.fontWeight };
        });
      const unwrappedPills = [...document.querySelectorAll(".status-capsule")]
        .filter(pill => !probe.contains(pill))
        .filter(pill => !pill.querySelector(":scope > span")
          || [...pill.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()))
        .map(pill => pill.className);
      const overlays = [
        { id: "plan-activity-count", rightInset: 12, bottomInset: 13 },
        { id: "plan-attention-count", rightInset: 8, bottomInset: 8 }
      ].map(expected => {
        const mounted = document.getElementById(expected.id);
        const owner = (mounted.closest(".plan-attention-filter") || mounted.parentElement).cloneNode(true);
        probe.appendChild(owner);
        const badge = owner.querySelector(".stage-count-badge");
        badge.hidden = false;
        badge.textContent = "3";
        const bounds = badge.getBoundingClientRect();
        const slot = owner.getBoundingClientRect();
        const ownerStyle = getComputedStyle(owner);
        const style = getComputedStyle(badge);
        return { id: expected.id,
          sharedSize: badge.classList.contains("count-badge--compact"),
          width: bounds.width, height: bounds.height, size: style.fontSize, lineHeight: style.lineHeight,
          centerXError: Math.abs(bounds.left + bounds.width / 2
            - (slot.right - parseFloat(ownerStyle.borderRightWidth) - expected.rightInset)),
          centerYError: Math.abs(bounds.top + bounds.height / 2
            - (slot.bottom - parseFloat(ownerStyle.borderBottomWidth) - expected.bottomInset)) };
      });
      return { pills, counts, unwiredCounts, unwrappedPills, overlays };
    } finally {
      probe.remove();
    }
  });
  for (const palette of presentation.pills) {
    assert(palette.failures.length === 0, `Shared ${palette.name} pills lost their approved palette, semibold white text, or standard size: ${JSON.stringify(palette.failures)}`);
  }
  for (const count of presentation.counts) {
    assert(count.valid, `Shared count badge lost its borderless palette, text, or size: ${JSON.stringify(count)}`);
  }
  assert(presentation.unwiredCounts.length === 0, `Rendered counts bypassed the shared base: ${JSON.stringify(presentation.unwiredCounts)}`);
  assert(presentation.unwrappedPills.length === 0, `Rendered pills bypassed the shared label: ${JSON.stringify(presentation.unwrappedPills)}`);
  assert(presentation.overlays.every(badge => badge.sharedSize && Math.abs(badge.width - 18) < 0.1
    && Math.abs(badge.height - 18) < 0.1 && badge.size === "12px" && badge.lineHeight === "16px"
    && badge.centerXError < 0.1 && badge.centerYError < 0.1),
  `Compact icon counts lost their shared size or shifted their overlay centers: ${JSON.stringify(presentation.overlays)}`);
}

async function assertPillTruncation(page, assert) {
  const layout = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.id = "pill-truncation-probe";
    Object.assign(probe.style, { position: "fixed", left: "24px", top: "100px", width: "140px",
      zIndex: "200", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px" });
    const label = "Mapped to an exceptionally long synthetic Hosted rule";
    probe.innerHTML = renderCatalogStatusBadge({ key: "mapped", label })
      + `<button class="ui-badge status-capsule status-badge warning plan-detail-link" type="button">${icon("edit")}<span>${label}</span></button>`
      + `<span class="ui-badge status-capsule preview-reference-status">${icon("lock")}<span>${label}</span></span>`
      + renderCatalogStatusBadge({ key: "mapped", label: "Mapped" });
    document.querySelector(".app-shell").appendChild(probe);
    syncTruncationTooltips();
    return [...probe.children].map(pill => {
      const text = pill.querySelector(":scope > span");
      const glyph = pill.querySelector(":scope > svg");
      const bounds = pill.getBoundingClientRect();
      const textBounds = text.getBoundingClientRect();
      const glyphBounds = glyph?.getBoundingClientRect();
      return {
        clipped: text.scrollWidth > text.clientWidth,
        ellipsis: getComputedStyle(text).textOverflow,
        tooltip: text.hasAttribute("data-truncation-tooltip"),
        width: bounds.width,
        glyphWidth: glyphBounds?.width,
        glyphExpectedWidth: pill.matches(".plan-detail-link") ? 13 : 14,
        glyphContained: !glyph || glyphBounds.left >= bounds.left && glyphBounds.right <= textBounds.left,
        label
      };
    });
  });
  try {
    assert(layout.slice(0, 3).every(pill => pill.clipped && pill.ellipsis === "ellipsis"
      && pill.tooltip && pill.width <= 140), `Long pill labels did not truncate within their available width: ${JSON.stringify(layout)}`);
    assert(layout.slice(1, 3).every(pill => pill.glyphContained
      && Math.abs(pill.glyphWidth - pill.glyphExpectedWidth) < 0.1),
    `Leading pill icons shrank or were clipped: ${JSON.stringify(layout)}`);
    assert(!layout[3].clipped && !layout[3].tooltip, "A fitting pill label acquired an unnecessary truncation tooltip");
    for (const index of [0, 1, 2]) {
      await page.locator(`#pill-truncation-probe > :nth-child(${index + 1}) > span`).hover();
      await waitForWorkbenchTooltip(page);
      assert(await page.locator("#status-surface-tooltip").textContent() === layout[index].label,
        "A truncated pill did not expose its full label through the shared tooltip");
      await page.mouse.move(0, 0);
    }
  } finally {
    await page.evaluate(() => {
      hideStatusTooltip();
      document.getElementById("pill-truncation-probe")?.remove();
    });
  }
}

async function assertTreePillTooltips(page, assert, candidateKey, folderId) {
  const row = page.locator(`#candidate-list [data-candidate-key="${candidateKey}"]`);
  const label = row.locator(".catalog-status > span");
  const folder = page.locator(`#candidate-list [data-node-id="${folderId}"][data-hierarchical-toggle]`);
  assert(await label.textContent() === "Not Mapped"
    && await label.evaluate(node => node.scrollWidth > node.clientWidth),
  "The candidate tree must exercise a naturally clipped Not Mapped pill");
  await folder.click();
  await row.waitFor({ state: "detached" });
  await folder.click();
  await label.hover();
  await waitForWorkbenchTooltip(page);
  assert(await label.getAttribute("data-truncation-tooltip") !== null
    && await page.locator("#status-surface-tooltip").textContent() === "Not Mapped",
  "Expanding the candidate tree did not restore the clipped status pill's full-text tooltip");
  await page.mouse.move(0, 0);
}

async function snapshotDecoration(page, candidateKey) {
  const hierarchy = await getCandidateHierarchy(page, candidateKey);
  return page.evaluate(({ key, hierarchy }) => {
    const row = document.querySelector(`[data-candidate-key="${CSS.escape(key)}"]`);
    const inspectParent = (id) => {
      const parent = document.querySelector(`#candidate-list [data-node-id="${CSS.escape(id)}"]`);
      const label = parent.querySelector(".candidate-parent-label > strong, .source-summary-label > strong");
      const icon = parent.querySelector(".candidate-parent-decoration-icon");
      const count = parent.querySelector(".count-badge");
      const labelOwner = parent.querySelector(".candidate-parent-label, .source-summary-label");
      return {
        expanded: candidateHierarchicalView.model.nodesById.get(id).expanded,
        classes: parent.className,
        color: getComputedStyle(label).color,
        description: parent.querySelector(".candidate-decoration-description").textContent,
        iconHidden: icon.hasAttribute("hidden"),
        titleEdgeDelta: labelOwner.getBoundingClientRect().right - icon.getBoundingClientRect().right,
        iconToCountGap: count.getBoundingClientRect().left - icon.getBoundingClientRect().right
      };
    };
    const copy = row?.querySelector(".candidate-tree-copy");
    const icon = row?.querySelector(".candidate-decoration-icon");
    return {
      leaf: row ? {
        classes: row.className,
        color: getComputedStyle(copy.querySelector("strong")).color,
        description: row.querySelector(".candidate-decoration-description").textContent,
        iconHidden: icon.hasAttribute("hidden"),
        iconHref: icon.querySelector("use").getAttribute("href"),
        trailingDelta: copy.getBoundingClientRect().right - icon.getBoundingClientRect().right
      } : null,
      parents: hierarchy.parentIds.map(inspectParent)
    };
  }, { key: candidateKey, hierarchy });
}

async function clickHierarchyNode(page, nodeId) {
  await page.evaluate((id) => {
    const sticky = document.querySelector(`#candidate-sticky-stack [data-node-id="${CSS.escape(id)}"]`);
    const natural = document.querySelector(`#candidate-list [data-node-id="${CSS.escape(id)}"]`);
    const row = sticky && getComputedStyle(sticky).visibility !== "hidden" ? sticky : natural;
    row.click();
  }, nodeId);
}

async function createExcludedOverride(page, rationale) {
  const key = await page.evaluate(() => {
    const candidate = state.assessedCandidates.find(item => !item.assessment.hostedApplicable);
    if (!candidate) throw new Error("Override decoration requires an excluded assessment");
    setWorkspaceTab("assessment-results");
    openAssessmentOverride(candidate.key);
    return candidate.key;
  });
  if (await page.locator("#toast.visible").count()) await page.locator("#toast-close").click();
  const detail = page.locator("#assessment-results-detail");
  await detail.locator("[data-override-open]").click();
  await detail.locator(".override-form textarea").fill(rationale);
  await detail.locator("[data-override-apply]").click();
  await page.waitForFunction(key => pendingWorkingWrites === 0
    && state.candidates.some(candidate => candidate.key === key && getApplicabilityOverride(candidate)), key);
  return key;
}

async function assertIconSpriteValidation(page, baseUrl, assert) {
  const namespace = "http://www.w3.org/2000/svg";
  const fixtureRoot = new URL("__icon-validation/", baseUrl).href;
  const fixtures = new Map([
    ["valid.svg", { body: `<svg xmlns="${namespace}"><symbol id="fixture-present" viewBox="0 0 16 16"><path d="M1 1h14v14H1z"/></symbol><symbol id="fixture-other" viewBox="0 0 16 16"><circle cx="8" cy="8" r="4"/></symbol></svg>` }],
    ["missing.svg", { body: `<svg xmlns="${namespace}"><symbol id="fixture-other" viewBox="0 0 16 16"><path d="M1 1h14v14H1z"/></symbol></svg>`, expected: "missing required symbol" }],
    ["malformed.svg", { body: `<svg xmlns="${namespace}"><symbol`, expected: "not valid SVG" }],
    ["wrong-root.svg", { body: `<root xmlns="${namespace}"/>`, expected: "not valid SVG" }],
    ["wrong-namespace.svg", { body: '<svg xmlns="urn:invalid-icon-namespace"/>', expected: "not valid SVG" }],
    ["not-symbol.svg", { body: `<svg xmlns="${namespace}"><g id="fixture-present"><path d="M1 1h14v14H1z"/></g></svg>`, expected: "missing required symbol" }],
    ["foreign-symbol.svg", { body: `<svg xmlns="${namespace}"><symbol xmlns="urn:invalid-icon-namespace" id="fixture-present"/></svg>`, expected: "missing required symbol" }],
    ["not-found.svg", { status: 404, body: "Synthetic missing sprite", expected: "with 404" }],
    ["failed.svg", { status: 503, body: "Synthetic sprite service failure", expected: "with 503" }]
  ]);
  const requests = [];
  const routePattern = `${fixtureRoot}*`;
  await page.route(routePattern, async route => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1);
    const fixture = fixtures.get(name);
    if (!fixture) throw new Error(`Unknown icon validation fixture: ${name}`);
    requests.push({ name, resourceType: route.request().resourceType() });
    await route.fulfill({ status: fixture.status || 200, contentType: "image/svg+xml", body: fixture.body });
  });
  try {
    const result = await page.evaluate(async fixtureRoot => {
      const sprites = await preloadIconSprites();
      const originalSize = sprites.size;
      const references = [[`${fixtureRoot}valid.svg`, "fixture-present"], [`${fixtureRoot}valid.svg`, "fixture-other"]];
      await validateIconSpriteReferences(references, sprites);
      await validateIconSpriteReferences(references, sprites);
      const fixture = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      fixture.classList.add("candidate-decoration-icon");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", `${fixtureRoot}valid.svg#fixture-present`);
      fixture.appendChild(use);
      elements["candidate-list"].appendChild(fixture);
      let missingDecorationError = null;
      try {
        await validateCandidateDecorationIcons(sprites);
        use.setAttribute("href", `${fixtureRoot}valid.svg#fixture-missing`);
        try { await validateCandidateDecorationIcons(sprites); }
        catch (error) { missingDecorationError = error.message; }
      } finally {
        fixture.remove();
      }
      let crossOriginError = null;
      try { await validateIconSpriteReferences([["https://icons.example.invalid/sprite.svg", "fixture-present"]]); }
      catch (error) { crossOriginError = error.message; }
      return {
        originalSize,
        spriteCount: sprites.size,
        missingDecorationError,
        crossOriginError,
        usesRendering: [validateIconSpriteReferences, preloadIconSprites, validateCandidateDecorationIcons]
          .some(operation => /getBBox|requestAnimationFrame/.test(operation.toString()))
      };
    }, fixtureRoot);
    assert(result.originalSize === 1 && result.spriteCount === result.originalSize + 1, "the single runtime sprite or shared sprite cache was not preserved");
    assert(requests.filter(request => request.name === "valid.svg" && request.resourceType === "fetch").length === 1, `repeated validation references fetched the same sprite more than once (${JSON.stringify(requests)})`);
    assert(result.missingDecorationError?.includes("missing required symbol: fixture-missing"), "candidate decorations did not validate their referenced symbol");
    assert(result.crossOriginError?.includes("Workbench origin"), "sprite validation accepted a cross-origin reference");
    assert(!result.usesRendering, "startup sprite validation still depends on rendering frames or SVG geometry");
    const fallback = await page.evaluate(async () => {
      const owner = document.createElement("span");
      owner.innerHTML = icon("fixture-missing");
      document.body.appendChild(owner);
      try {
        await new Promise(resolve => setTimeout(resolve, 0));
        const svg = owner.querySelector("svg");
        const missing = svg.classList.contains("icon-not-found");
        const tooltip = svg.dataset.workbenchTooltip;
        const hatch = getComputedStyle(svg).backgroundImage;
        const width = svg.getBoundingClientRect().width;
        let requiredError = null;
        try { await validateIconSpriteReferences([["sprite/sprite.svg", "codicon-fixture-missing"]]); }
        catch (error) { requiredError = error.message; }
        svg.querySelector("use").setAttribute("href", "sprite/sprite.svg#codicon-check");
        await new Promise(resolve => setTimeout(resolve, 0));
        return { missing, tooltip, hatch, width, requiredError, restored: !svg.classList.contains("icon-not-found"), restoredWidth: svg.getBoundingClientRect().width };
      } finally { owner.remove(); }
    });
    assert(fallback.missing && fallback.tooltip === "Icon not found: codicon-fixture-missing" && fallback.hatch !== "none", "missing dynamic symbol did not show a named hatched fallback");
    assert(fallback.requiredError?.includes("missing required symbol"), "fallback weakened required-symbol validation");
    assert(fallback.restored && fallback.width > 0 && fallback.width === fallback.restoredWidth, "fallback changed icon dimensions or remained after a valid symbol was restored");
    for (const [name, fixture] of fixtures) {
      if (!fixture.expected) continue;
      const error = await page.evaluate(async path => {
        try { await validateIconSpriteReferences([[path, "fixture-present"]]); }
        catch (error) { return error.message; }
        return null;
      }, `${fixtureRoot}${name}`);
      assert(error?.includes(fixture.expected) && error.includes(name), `invalid sprite ${name} did not fail clearly (${error})`);
    }
  } finally {
    await page.unroute(routePattern);
  }
}

async function run({ page, baseUrl, assert, playback }) {
  await openWorkbench(page, baseUrl);
  await assertSharedButtons(page, assert);
  await assertSharedPills(page, assert);
  await assertPillTruncation(page, assert);
  await assertIconSpriteValidation(page, baseUrl, assert);
  await playback.show(page, "Candidate decorations · 768px viewport");
  const accentColor = await getCssTokenColor(page, "--accent-bright");
  const addedColor = await getCssTokenColor(page, "--added-resource");
  const modifiedColor = await getCssTokenColor(page, "--modified-resource");

  const protectedOnlyInitially = await page.evaluate(() => candidateHierarchicalView.model.nodesById.has("candidate:source:overrides")
    && state.candidates.filter((candidate) => getApplicabilityOverride(candidate)).length === 0
    && state.protectedRules.length > 0);
  assert(protectedOnlyInitially, "the initial Overrides hierarchy is not protected-only");

  const candidate = await page.evaluate(() => {
    const item = getBulkActionCandidates("add").find((candidate) => candidate.sourceType === "interactive"
      && getCatalogStatus(candidate).key === "unmapped");
    return { key: item.key, id: item.id };
  });
  await page.locator("#search-input").fill(candidate.id);
  const row = page.locator(`[data-candidate-key="${candidate.key}"]`);
  const hierarchy = await getCandidateHierarchy(page, candidate.key);
  await assertTreePillTooltips(page, assert, candidate.key, hierarchy.folderId);
  const rowHandle = await row.evaluateHandle((node) => node);

  const untouched = await snapshotDecoration(page, candidate.key);
  assert(untouched.leaf.color === accentColor && untouched.leaf.iconHidden && !untouched.leaf.description, "untouched leaf is not neutral blue");
  assert(untouched.parents.every((parent) => !parent.classes.includes("candidate-aggregate-")), "untouched ancestors are decorated");

  await row.locator("[data-decision-key]").click();
  await page.waitForFunction((key) => document.querySelector(`[data-candidate-key="${CSS.escape(key)}"]`)?.classList.contains("candidate-decoration-needs-input"), candidate.key);
  const needsInput = await snapshotDecoration(page, candidate.key);
  assert(needsInput.leaf.color === modifiedColor && needsInput.leaf.description === "Selected, needs input before promotion", "needs-input leaf decoration is incorrect");
  assert(needsInput.parents.every((parent) => parent.color === modifiedColor && parent.description === "1 selected, 1 needs input"), "needs-input state did not propagate to ancestors");

  await row.locator(".candidate-tree-copy").click();
  const assistancePanel = page.locator("#rule-assistance-panel");
  await assistancePanel.waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Hide AI assistance", exact: true }).click();
  await assistancePanel.waitFor({ state: "hidden" });
  assert(await page.locator("#assist-panel-toggle").getAttribute("aria-expanded") === "false", "Hide AI assistance did not collapse the sidebar before editing at 768px");
  await page.locator('#assessment-panel [data-rule-action="add"]').click();
  await page.locator('#assessment-panel [data-decision-field="rationale"]').fill("Playwright journey confirms the selected rule is ready for promotion.");
  await page.locator("#assessment-panel [data-rationale-save]").click();
  await page.evaluate(() => persistencePromise);
  await reviewCandidateRelationships(page, candidate.key);
  await page.locator('[data-candidate-pane="candidates"]').click();
  await page.waitForFunction((key) => document.querySelector(`[data-candidate-key="${CSS.escape(key)}"]`)?.classList.contains("candidate-decoration-ready"), candidate.key);
  const ready = await snapshotDecoration(page, candidate.key);
  const sameRow = await rowHandle.evaluate((before, key) => before === document.querySelector(`[data-candidate-key="${CSS.escape(key)}"]`), candidate.key);
  assert(sameRow, "candidate row was replaced during incremental decoration updates");
  assert(ready.leaf.color === addedColor && ready.leaf.description === "Selected, ready for promotion", "ready leaf decoration is incorrect");
  assert(ready.parents.every((parent) => parent.color === addedColor && parent.description === "1 selected, all ready for promotion"), "ready state did not propagate to ancestors");
  assert(!ready.leaf.iconHidden && ready.leaf.iconHref.endsWith("#codicon-diff-modified"), "ready leaf icon is hidden or incorrect");
  assert(Math.abs(ready.leaf.trailingDelta) < 0.1 && ready.parents.every((parent) => Math.abs(parent.titleEdgeDelta) < 0.1), "decorations are not at title-cell trailing edges");
  assert(ready.parents.every((parent) => Math.abs(parent.iconToCountGap - 8) < 0.1), "parent decoration spacing changed count geometry");

  await clickHierarchyNode(page, hierarchy.folderId);
  const folderCollapsed = await snapshotDecoration(page, candidate.key);
  const collapsedFolder = folderCollapsed.parents.at(-1);
  assert(folderCollapsed.leaf === null, "collapsed candidate leaf remains painted");
  assert(!collapsedFolder.expanded && !collapsedFolder.iconHidden && collapsedFolder.description === "1 selected, all ready for promotion", "collapsed folder hides or misdescribes readiness status");
  await clickHierarchyNode(page, hierarchy.rootId);
  const rootCollapsed = await page.evaluate((rootId) => {
    const root = document.querySelector(`#candidate-list [data-node-id="${CSS.escape(rootId)}"]`);
    return {
      expanded: candidateHierarchicalView.model.nodesById.get(rootId).expanded,
      iconHidden: root.querySelector(".candidate-parent-decoration-icon").hasAttribute("hidden"),
      description: root.querySelector(".candidate-decoration-description").textContent
    };
  }, hierarchy.rootId);
  assert(!rootCollapsed.expanded && !rootCollapsed.iconHidden && rootCollapsed.description === "1 selected, all ready for promotion", "collapsed source hides or misdescribes readiness status");

  await page.locator("#search-input").fill("");
  const overrideKey = await createExcludedOverride(page, "Playwright override decoration probe.");
  const overrides = await page.evaluate(async key => {
    const candidate = state.assessedCandidates.find(item => item.key === key);
    const assessment = getAssessment(candidate, getDecision(candidate));
    const resolveColor = (token) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${token})`;
      document.body.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    try {
      elements["candidate-list"].scrollTop = 0;
      renderCandidateList();
      revealCandidateInTree(candidate.key);
      const root = document.querySelector('#candidate-list [data-node-id="candidate:source:overrides"]');
      const row = document.querySelector(`[data-candidate-key="${CSS.escape(candidate.key)}"]`);
      if (!root || !row) throw new Error("Override decoration probe did not reveal its saved candidate");
      const modified = resolveColor("--modified-resource");
      const needsInputValid = root.classList.contains("candidate-aggregate-needs-input")
        && row.classList.contains("candidate-decoration-needs-input")
        && root.querySelector(".count-badge").dataset.workbenchTooltip === "1 selected, 1 needs input"
        && [root.querySelector(".candidate-parent-label > strong"), root.querySelector(".candidate-parent-decoration-icon"), row.querySelector(".candidate-tree-copy strong"), row.querySelector(".candidate-decoration-icon")]
          .every((node) => getComputedStyle(node).color === modified);
      const needsInputDetails = {
        root: root.className, row: row.className,
        description: root.querySelector(".count-badge").dataset.workbenchTooltip,
        selected: getDecision(candidate).inPlan,
        colors: [root.querySelector(".candidate-parent-label > strong"), root.querySelector(".candidate-parent-decoration-icon"), row.querySelector(".candidate-tree-copy strong"), row.querySelector(".candidate-decoration-icon")]
          .map(node => getComputedStyle(node).color)
      };
      saveDecision(candidate, {
        ...state.session.decisions[candidate.key],
        action: getDefaultPlanAction(candidate, assessment.recommendation),
        rationale: "Playwright override is ready for promotion."
      });
      await persistencePromise;
      await checkRuleRelationships(candidate);
      if (getRelationshipReviewState(candidate).status !== "current") {
        throw new Error(`Override readiness check failed: ${JSON.stringify(getRelationshipReviewState(candidate))}`);
      }
      syncCandidateTreeRows();
      const added = resolveColor("--added-resource");
      const readyValid = root.classList.contains("candidate-aggregate-ready")
        && row.classList.contains("candidate-decoration-ready")
        && root.querySelector(".count-badge").dataset.workbenchTooltip === "1 selected, all ready for promotion"
        && [root.querySelector(".candidate-parent-label > strong"), root.querySelector(".candidate-parent-decoration-icon"), row.querySelector(".candidate-tree-copy strong"), row.querySelector(".candidate-decoration-icon")]
          .every((node) => getComputedStyle(node).color === added);
      const fixture = document.createElement("div");
      fixture.className = "type-ui";
      fixture.innerHTML = `${renderAssessmentResultsHeader("assessment:override-probe")}${renderAssessmentResultRow(candidate)}`;
      document.body.appendChild(fixture);
      const pill = fixture.querySelector(".assessment-override-pill");
      const pillRect = pill.getBoundingClientRect();
      const textRange = document.createRange();
      textRange.selectNodeContents(pill.firstElementChild);
      const textRect = textRange.getBoundingClientRect();
      const pillPresentationValid = pill.childElementCount === 1
        && pill.firstElementChild.matches("span") && pill.firstElementChild.childElementCount === 0
        && pill.querySelectorAll("svg").length === 0
        && Math.abs((textRect.left + textRect.width / 2) - (pillRect.left + pillRect.width / 2)) < 0.1;
      const sortHeaderValid = fixture.querySelector('[data-assessment-sort="override"] .sort-indicator svg use')?.getAttribute("href").includes("codicon-chevron");
      fixture.remove();
      return { needsInputValid, needsInputDetails, readyValid, pillPresentationValid, sortHeaderValid };
    } finally {
      await updateOverrideLifecycle(candidate, null, null);
      renderCandidateList();
    }
  }, overrideKey);
  assert(overrides.needsInputValid, `Overrides root and leaf do not share needs-input decoration: ${JSON.stringify(overrides.needsInputDetails)}`);
  assert(overrides.readyValid, "Overrides root and leaf do not share ready decoration");
  assert(overrides.pillPresentationValid, "Contested status pill lost its plain shared label or centered text");
  assert(overrides.sortHeaderValid, "Override sort header does not retain its sort chevron");
  const protectedOnlyRestored = await page.evaluate(() => state.candidates.filter((candidate) => getApplicabilityOverride(candidate)).length === 0
    && state.protectedRules.length > 0);
  assert(protectedOnlyRestored, "Overrides probe did not restore the protected-only candidate tree");

  const categoryProbe = await page.evaluate(() => {
    const tree = buildAssessmentTreeNodes();
    const row = elementFromHtml(renderAssessmentResultRow(state.assessedCandidates.find((candidate) => !candidate.assessment.hostedApplicable)));
    const header = elementFromHtml(renderAssessmentResultsHeader("assessment:probe"));
    return {
      categoriesAreFolders: tree.every((source) => source.children.every((category) => category.kind === "category")),
      categoryLabels: [...new Set(tree.flatMap((source) => source.children.map((category) => category.data.label)))].sort(),
      leafCategoryCount: row.querySelectorAll(".assessment-result-category").length,
      leafSummaryColumns: row.querySelector(".assessment-result-summary").children.length,
      headerLabels: [...header.querySelectorAll(".sort-label")].map((label) => label.textContent.trim())
    };
  });
  assert(categoryProbe.categoriesAreFolders && categoryProbe.categoryLabels.length > 0 && categoryProbe.categoryLabels.every((label) => ["Documentation", "Implementation", "Testing"].includes(label)), `Assessment categories are not represented as folders (${JSON.stringify(categoryProbe)})`);
  assert(categoryProbe.leafCategoryCount === 0 && categoryProbe.leafSummaryColumns === 3 && JSON.stringify(categoryProbe.headerLabels) === JSON.stringify(["Candidate", "State", "Recommendation", "Override"]), `Assessment leaf rows repeat category instead of inheriting it from their folder (${JSON.stringify(categoryProbe)})`);

  const workflowKey = await createExcludedOverride(page, "Original saved override rationale.");
  const overrideWorkflow = await page.evaluate(key => {
    const candidate = state.assessedCandidates.find(item => item.key === key);
    setWorkspaceTab("assessment-results");
    showAssessmentPane("assessments");
    const fixture = document.createElement("div");
    fixture.id = "assessment-override-workflow-probe";
    fixture.innerHTML = renderAssessmentResultRow(candidate);
    elements["assessment-results-list"].appendChild(fixture);
    return { key: candidate.key, originalRecordedAt: state.session.applicabilityOverrides[candidate.key].recordedAt };
  }, workflowKey);
  await page.locator("#assessment-override-workflow-probe [data-assessment-override-detail]").click();
  await page.waitForFunction((key) => state.assessmentPane === "details" && state.assessmentActiveKey === key, overrideWorkflow.key);
  const routedOverride = await page.evaluate((key) => {
    const detail = document.querySelector("#assessment-results-detail");
    const section = detail.querySelector(`.maintainer-override[data-override-key="${CSS.escape(key)}"]`);
    const title = detail.querySelector(".assessment-title");
    const statuses = title.querySelector(".assessment-title-statuses");
    const statusItems = [...statuses.querySelectorAll(".status-badge, .catalog-status")];
    const excluded = statusItems.find((item) => item.textContent.trim() === "Excluded");
    const recommendation = document.createElement("span");
    recommendation.className = "ui-badge status-capsule recommendation-badge exclude";
    detail.appendChild(recommendation);
    const getColors = (element) => {
      const style = getComputedStyle(element);
      return [style.color, style.backgroundColor, style.borderColor];
    };
    const excludedMatchesRecommendation = getColors(excluded).join("|") === getColors(recommendation).join("|");
    recommendation.remove();
    return {
      pane: state.assessmentPane,
      activeKey: state.assessmentActiveKey,
      noInlineOverrideRows: !document.querySelector(".assessment-override-inline"),
      matchingOverrideDetails: Boolean(section),
      redundantLabelsAbsent: !section.textContent.includes("Provisional Override") && !section.textContent.includes("Reincluded"),
      textareaReadOnly: section.querySelector("[data-saved-override-rationale]").readOnly,
      actions: [...section.querySelectorAll(".override-record-actions button")].map((button) => button.getAttribute("aria-label")),
      buttonsInsideLabel: section.querySelectorAll("label button").length,
      statusOrder: statusItems.map((item) => item.textContent.trim()),
      overrideStatusButtons: [...statuses.querySelectorAll("button[data-override-jump]")].map((button) => button.textContent.trim()),
      excludedMatchesRecommendation,
      statusesContained: statuses.getBoundingClientRect().right <= title.getBoundingClientRect().right
    };
  }, overrideWorkflow.key);
  assert(routedOverride.pane === "details" && routedOverride.activeKey === overrideWorkflow.key && routedOverride.noInlineOverrideRows && routedOverride.matchingOverrideDetails, `Contested status does not open the matching Assessment Details view (${JSON.stringify(routedOverride)})`);
  assert(routedOverride.redundantLabelsAbsent, "Saved override details repeat redundant provisional or reincluded labels");
  assert(routedOverride.textareaReadOnly && routedOverride.actions.join("|") === "Edit Override Rationale|Remove Override", "Saved override mode does not expose read-only rationale with Edit and Remove commands");
  assert(routedOverride.buttonsInsideLabel === 0, "Override commands are nested inside the rationale label");
  assert(routedOverride.statusOrder.join("|") === "Excluded|Contested|Maintainer Included|Not Mapped", "Contested Assessment Details header does not distinguish AI, maintainer inclusion, and catalog states");
  assert(routedOverride.overrideStatusButtons.join("|") === "Contested|Maintainer Included", "Override-derived header statuses are not navigation buttons");
  assert(routedOverride.excludedMatchesRecommendation, "Header Excluded status does not match the Recommend Exclude palette");
  assert(routedOverride.statusesContained, "Assessment Details statuses overflow the fixed header");
  await page.evaluate(async () => {
    const candidate = state.assessedCandidates.find((item) => item.key === state.assessmentActiveKey);
    await updateOverrideLifecycle(candidate, null, null);
    state.assessmentOverrideEditingKey = null;
    state.assessmentActiveKey = null;
    refreshEffectiveCandidates();
    renderAll();
    setWorkspaceTab("candidate-sources");
  });
}

module.exports = { name: "candidate decorations", behaviorIds, viewport: { width: 768, height: 900 }, run };
