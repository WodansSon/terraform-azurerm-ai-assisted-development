let assertionCount = 0;

function assert(condition, message) {
  assertionCount += 1;
  if (!condition) throw new Error(message);
}

async function waitForWorkbench(page) {
  await page.waitForFunction(() => Number(document.querySelector("#catalog-count")?.textContent) > 0);
  const loadState = await page.evaluate(() => ({
    catalogCount: Number(document.querySelector("#catalog-count")?.textContent) || 0,
    error: document.querySelector("#assessment-panel .empty-state p")?.textContent?.trim() || ""
  }));
  if (loadState.catalogCount === 0) throw new Error(`Workbench did not load: ${loadState.error || "no catalog rules rendered"}`);
}

async function waitForWorkbenchTooltip(page) {
  await page.waitForFunction(() => document.querySelector("#status-surface-tooltip")?.classList.contains("visible"));
}

async function settleLayout(page, browserDriver, label) {
  if (browserDriver.beforeValidation) await browserDriver.beforeValidation(page, label);
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function activateCandidateDetails(page) {
  await page.evaluate(() => {
    document.querySelector('[data-view="catalog"]').click();
    document.querySelector('[data-workspace-tab="candidate-sources"]').click();
    document.querySelector('[data-candidate-pane="candidates"]').click();
    const candidate = state.candidates[0];
    revealCandidateInTree(candidate.key);
    document.querySelector(`[data-candidate-key="${CSS.escape(candidate.key)}"]`).click();
  });
}

async function activateAssessmentDetails(page) {
  await page.evaluate(() => {
    document.querySelector('[data-workspace-tab="assessment-results"]').click();
    document.querySelector('[data-assessment-pane="details"]').click();
    const detail = document.querySelector("#assessment-results-detail");
    detail.innerHTML = '<div class="assessment-title"><div><div class="source-line detail-identity"><span>Interactive rule</span><span>/</span><span>LAYOUT-PROBE</span></div><h2 class="detail-rule-title">Assessment layout probe</h2></div><span class="status-badge warning">Excluded</span></div><div class="assessment-content"></div>';
    const panel = detail.querySelector(":scope > .assessment-content");
    const probe = document.createElement("div");
    probe.dataset.layoutProbe = "assessment";
    probe.style.height = "1600px";
    panel.appendChild(probe);
  });
}

async function activateViewWithProbe(page, view, ownerSelector) {
  await page.evaluate(({ view, ownerSelector }) => {
    document.querySelector(`[data-view="${view}"]`).click();
    const owner = document.querySelector(ownerSelector);
    const probe = document.createElement("div");
    probe.dataset.layoutProbe = view;
    probe.style.width = "1200px";
    probe.style.height = "1600px";
    owner.appendChild(probe);
  }, { view, ownerSelector });
}

async function assertContainedScroll(page, width, name, ownerSelector, fixedSelector) {
  const result = await page.evaluate(({ ownerSelector, fixedSelector }) => {
    const owner = document.querySelector(ownerSelector);
    const fixed = document.querySelector(fixedSelector);
    const fixedTop = fixed.getBoundingClientRect().top;
    owner.scrollTop = 320;
    owner.scrollLeft = 160;
    return {
      documentHeight: document.documentElement.scrollHeight,
      documentWidth: document.documentElement.scrollWidth,
      viewportHeight: innerHeight,
      viewportWidth: innerWidth,
      windowY: scrollY,
      ownerClientHeight: owner.clientHeight,
      ownerScrollHeight: owner.scrollHeight,
      ownerScrollTop: owner.scrollTop,
      fixedTop,
      fixedTopAfter: fixed.getBoundingClientRect().top,
    };
  }, { ownerSelector, fixedSelector });

  assert(result.documentHeight <= result.viewportHeight + 1, `${width}px ${name}: document scrolls vertically`);
  assert(result.documentWidth <= result.viewportWidth + 1, `${width}px ${name}: document scrolls horizontally`);
  assert(result.windowY === 0, `${width}px ${name}: window scroll position changed`);
  assert(result.ownerScrollHeight > result.ownerClientHeight, `${width}px ${name}: designated pane is not scrollable`);
  assert(result.ownerScrollTop > 0, `${width}px ${name}: designated pane did not accept scroll`);
  assert(result.fixedTopAfter === result.fixedTop, `${width}px ${name}: fixed view controls moved with pane content`);
}

async function assertRuleActionPreservesContext(page, width) {
  const before = await page.evaluate(() => {
    const body = document.querySelector("#candidate-sources-panel .assessment-panel > .assessment-content");
    const control = [...document.querySelectorAll(".action-options [data-rule-action]")]
      .find((item) => !item.checked && !item.disabled);
    if (!control) return { controlAvailable: false };
    const bodyRect = body.getBoundingClientRect();
    const controlRect = control.getBoundingClientRect();
    const controlTop = body.scrollTop + controlRect.top - bodyRect.top;
    body.scrollTop = Math.max(0, controlTop - (body.clientHeight - controlRect.height) / 2);
    control.focus({ preventScroll: true });
    body.dataset.ruleActionContextProbe = "true";
    return {
      controlAvailable: true,
      action: control.dataset.ruleAction,
      radioTop: control.getBoundingClientRect().top,
      scrollTop: body.scrollTop,
    };
  });

  assert(before.controlAvailable, `${width}px Rule Action: no alternative action is available`);
  await page.click(`.action-options [data-rule-action="${before.action}"]`);

  const result = await page.evaluate((action) => {
    const currentBody = document.querySelector("#candidate-sources-panel .assessment-panel > .assessment-content");
    const control = document.querySelector(`.action-options [data-rule-action="${action}"]`);
    const selectedBadge = document.querySelector("#candidate-sources-panel .assessment-title .decision-badge");
    const bodyPreserved = currentBody.dataset.ruleActionContextProbe === "true";
    delete currentBody.dataset.ruleActionContextProbe;
    return {
      bodyPreserved,
      radioTop: control.getBoundingClientRect().top,
      scrollTop: currentBody.scrollTop,
      focusPreserved: document.activeElement === control,
      selectionPreserved: control.checked && selectedBadge?.textContent.trim().toLowerCase().replaceAll(" ", "-") === control.dataset.ruleAction,
    };
  }, before.action);

  assert(result.bodyPreserved, `${width}px Rule Action: Details body was replaced`);
  assertRadioPosition(before, result, `${width}px Rule Action ${before.action}`);
  assert(result.focusPreserved, `${width}px Rule Action: selected radio lost focus`);
  assert(result.selectionPreserved, `${width}px Rule Action: selected action and header badge diverged`);

  const noChangeBefore = await page.evaluate(async () => {
    const shell = document.querySelector(".app-shell");
    const body = document.querySelector("#candidate-sources-panel .assessment-panel > .assessment-content");
    const control = document.querySelector('.action-options [data-rule-action="no-change"]');
    const statePill = document.querySelector("#candidate-sources-panel .assessment-title .candidate-state");
    const catalogPill = document.querySelector("#candidate-sources-panel .assessment-title .catalog-status");
    const bodyRect = body.getBoundingClientRect();
    const controlRect = control.getBoundingClientRect();
    const controlTop = body.scrollTop + controlRect.top - bodyRect.top;
    body.scrollTop = Math.max(0, controlTop - (body.clientHeight - controlRect.height) / 2);
    control.focus({ preventScroll: true });
    body.dataset.noChangeContextProbe = "true";
    await Promise.all(body.getAnimations().map(animation => animation.finished));
    return {
      radioTop: control.getBoundingClientRect().top,
      scrollTop: body.scrollTop,
      shellScrollTop: shell.scrollTop,
      shellScrollLeft: shell.scrollLeft,
      thumbColor: getComputedStyle(body, "::-webkit-scrollbar-thumb").backgroundColor,
      stateColor: getComputedStyle(statePill).color,
      catalogColor: getComputedStyle(catalogPill).color,
    };
  });

  await page.click('.action-options [data-rule-action="no-change"]');

  const noChangeAfter = await page.evaluate(() => {
    const shell = document.querySelector(".app-shell");
    const body = document.querySelector("#candidate-sources-panel .assessment-panel > .assessment-content");
    const control = document.querySelector('.action-options [data-rule-action="no-change"]');
    const statePill = document.querySelector("#candidate-sources-panel .assessment-title .candidate-state");
    const catalogPill = document.querySelector("#candidate-sources-panel .assessment-title .catalog-status");
    return {
      radioTop: control.getBoundingClientRect().top,
      scrollTop: body.scrollTop,
      shellScrollTop: shell.scrollTop,
      shellScrollLeft: shell.scrollLeft,
      focused: document.activeElement === control,
      rationaleDisabled: document.querySelector('[data-decision-field="rationale"]').disabled,
      bodyPreserved: body.dataset.noChangeContextProbe === "true",
      thumbColor: getComputedStyle(body, "::-webkit-scrollbar-thumb").backgroundColor,
      stateColor: getComputedStyle(statePill).color,
      catalogColor: getComputedStyle(catalogPill).color,
    };
  });

  assert(noChangeAfter.bodyPreserved, `${width}px No Change: Details body was replaced`);
  assertRadioPosition(noChangeBefore, noChangeAfter, `${width}px No Change`);
  assert(noChangeAfter.shellScrollTop === noChangeBefore.shellScrollTop && noChangeAfter.shellScrollLeft === noChangeBefore.shellScrollLeft, `${width}px No Change: app shell scroll position changed`);
  assert(noChangeAfter.focused, `${width}px No Change: selected radio lost focus`);
  assert(noChangeAfter.rationaleDisabled, `${width}px No Change: Decision Rationale remained enabled`);
  assert(noChangeAfter.thumbColor === noChangeBefore.thumbColor, `${width}px No Change: Details scrollbar paint changed`);
  assert(noChangeAfter.stateColor === noChangeBefore.stateColor && noChangeAfter.catalogColor === noChangeBefore.catalogColor, `${width}px No Change: unrelated header pills repainted to different colors`);
}

function assertRadioPosition(before, after, label) {
  assert(Math.abs(after.radioTop - before.radioTop) < 0.1,
    `${label}: radio moved on screen from ${before.radioTop}px to ${after.radioTop}px (Details scrollTop: ${before.scrollTop} to ${after.scrollTop})`);
}

async function assertRationaleSaveLayout(page, width) {
  const result = await page.evaluate(() => {
    const heading = document.querySelector("#candidate-sources-panel .rationale-heading");
    const label = heading?.querySelector(".control-subtitle");
    const button = heading?.querySelector("[data-rationale-save]");
    const icon = button?.querySelector("svg");
    const titlebarButton = document.querySelector("#assist-panel-toggle");
    if (!heading || !label || !button || !icon || !titlebarButton) return { available: false };

    const originalDisabled = button.disabled;
    button.disabled = false;
    const enabledStyle = getComputedStyle(button);
    const titlebarStyle = getComputedStyle(titlebarButton);
    const buttonRect = button.getBoundingClientRect();
    const labelRect = label.getBoundingClientRect();
    const iconRect = icon.getBoundingClientRect();
    const headingRect = heading.getBoundingClientRect();
    const toolbarVisualMatch = ["height", "padding", "color", "backgroundColor", "border", "borderRadius"]
      .every((property) => enabledStyle[property] === titlebarStyle[property]);
    const enabledCursor = enabledStyle.cursor;
    button.disabled = true;
    const disabledCursor = getComputedStyle(button).cursor;
    button.disabled = originalDisabled;

    return {
      available: true,
      accessibleIconOnly: !button.textContent.trim()
        && button.getAttribute("aria-label")?.startsWith("Save decision")
        && button.dataset.workbenchTooltip.startsWith("Save")
        && icon.querySelector("use")?.getAttribute("href")?.endsWith("#codicon-save"),
      toolbarVisualMatch: toolbarVisualMatch && buttonRect.width === 34 && buttonRect.height === 34,
      baselineAligned: Math.abs(iconRect.bottom - labelRect.bottom) < 0.1,
      cursorsCorrect: enabledCursor === "pointer" && disabledCursor === "default",
      contained: labelRect.right <= buttonRect.left + 0.1 && buttonRect.right <= headingRect.right + 0.1 && heading.scrollWidth <= heading.clientWidth,
      containmentMetrics: {
        labelRight: labelRect.right,
        buttonLeft: buttonRect.left,
        buttonRight: buttonRect.right,
        headingRight: headingRect.right,
        scrollWidth: heading.scrollWidth,
        clientWidth: heading.clientWidth
      },
    };
  });

  assert(result.available, `${width}px Decision Rationale save: control is unavailable`);
  assert(result.accessibleIconOnly, `${width}px Decision Rationale save: icon-only accessibility contract is invalid`);
  assert(result.toolbarVisualMatch, `${width}px Decision Rationale save: toolbar style or hit target diverged from Draft options`);
  assert(result.baselineAligned, `${width}px Decision Rationale save: icon and label bottom edges are not aligned`);
  assert(result.cursorsCorrect, `${width}px Decision Rationale save: enabled or disabled cursor is incorrect`);
  assert(result.contained, `${width}px Decision Rationale save: label and action overlap or overflow (${JSON.stringify(result.containmentMetrics)})`);
}

async function probeUnusedCandidates(page, keys, probe) {
  let probeError;
  try {
    return await page.evaluate(probe, keys);
  } catch (error) {
    probeError = error;
    throw error;
  } finally {
    try {
      await page.evaluate(async keys => {
        await Promise.allSettled([persistencePromise]);
        sqlWorkingData = await requestWorkingData("load-workbench");
        state.session = sessionFromSql(sqlWorkingData);
        for (const key of keys) {
          if (state.session.decisions[key] || state.session.applicabilityOverrides[key]) {
            await resetCandidate(state.assessedCandidates.find(candidate => candidate.key === key));
          }
        }
        const saved = await readSession();
        if (keys.some(key => saved.applicabilityOverrides[key] || saved.decisions[key])
          || saved.bulkOperations.some(op => op.candidateKeys.some(key => keys.includes(key)))) {
          throw new Error("Viewport fixture left saved decisions, overrides, or bulk membership");
        }
      }, keys);
    } catch (cleanupError) {
      if (probeError) throw new Error(`${probeError.message}; fixture cleanup also failed: ${cleanupError.message}`);
      throw cleanupError;
    }
  }
}

async function assertOverridesDecoration(page, width) {
  const key = await page.evaluate(() => state.assessedCandidates.find(item =>
    !item.assessment.hostedApplicable && !state.session.decisions[item.key] && !getApplicabilityOverride(item))?.key);
  assert(key, `${width}px Overrides decorations: no unused excluded assessment`);
  const result = await probeUnusedCandidates(page, [key], async ([key]) => {
    const candidate = state.assessedCandidates.find(item => item.key === key);
    const assessment = getAssessment(candidate, getDecision(candidate));
    const protectedOnlyInitially = candidateHierarchicalView.model.nodesById.has("candidate:source:overrides")
      && state.candidates.filter((item) => getApplicabilityOverride(item)).length === 0
      && state.protectedRules.length > 0;
    const resolveColor = (token) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${token})`;
      document.body.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };

    await updateOverrideLifecycle(candidate, {
      state: "provisional", sourceContentSha256: candidate.hash, originalHostedApplicable: false,
      effectiveHostedApplicable: true, rationale: "Viewport regression override.", recordedAt: toUtcTimestamp(),
      recordedBy: { type: "github-cli", login: getValidatedCodeOwnerIdentity().login }
    }, { ...defaultDecision(candidate), ...createPlanMembership("override") });
    elements["candidate-list"].scrollTop = 0;
    revealCandidateInTree(candidate.key);
    const root = document.querySelector('#candidate-list [data-node-id="candidate:source:overrides"]');
    const row = document.querySelector(`[data-candidate-key="${CSS.escape(candidate.key)}"]`);
    const summary = root;
    const needsInputColor = resolveColor("--modified-resource");
    const needsInputValid = root.classList.contains("candidate-aggregate-needs-input")
      && row.classList.contains("candidate-decoration-needs-input")
      && !summary.hasAttribute("data-workbench-tooltip")
      && summary.querySelector(".count-badge").dataset.workbenchTooltip === "1 selected, 1 needs input"
      && summary.querySelector(".candidate-decoration-description").textContent === "1 selected, 1 needs input"
      && [summary.querySelector(".candidate-parent-label > strong"), summary.querySelector(".candidate-parent-decoration-icon"), row.querySelector(".candidate-tree-copy strong"), row.querySelector(".candidate-decoration-icon")]
        .every((node) => getComputedStyle(node).color === needsInputColor);

    saveDecision(candidate, {
      ...state.session.decisions[candidate.key],
      action: getDefaultPlanAction(candidate, assessment.recommendation),
      rationale: "Viewport regression override is ready for promotion."
    });
    await persistencePromise;
    await checkRuleRelationships(candidate);
    const { status, review } = getRelationshipReviewState(candidate);
    if (status !== "current") throw new Error(`Override readiness check failed: ${review?.failure?.code || status}`);
    syncCandidateTreeRows();
    const readyColor = resolveColor("--added-resource");
    const readyValid = root.classList.contains("candidate-aggregate-ready")
      && row.classList.contains("candidate-decoration-ready")
      && !summary.hasAttribute("data-workbench-tooltip")
      && summary.querySelector(".count-badge").dataset.workbenchTooltip === "1 selected, all ready for promotion"
      && [summary.querySelector(".candidate-parent-label > strong"), summary.querySelector(".candidate-parent-decoration-icon"), row.querySelector(".candidate-tree-copy strong"), row.querySelector(".candidate-decoration-icon")]
        .every((node) => getComputedStyle(node).color === readyColor);

    return { protectedOnlyInitially, needsInputValid, readyValid };
  });

  assert(result.protectedOnlyInitially, `${width}px Overrides decorations: the initial Overrides hierarchy is not protected-only`);
  assert(result.needsInputValid, `${width}px Overrides decorations: needs-input state or singular description is incorrect`);
  assert(result.readyValid, `${width}px Overrides decorations: ready state did not color the root label, icon, and leaf consistently`);
  const cleanedUp = await page.evaluate(() => state.candidates.filter((candidate) => getApplicabilityOverride(candidate)).length === 0
    && state.protectedRules.length > 0);
  assert(cleanedUp, `${width}px Overrides decorations: regression probe did not restore the candidate tree`);
}

async function assertBulkActionsPreserveContext(page, width) {
  await page.click('[data-candidate-pane="candidates"]');
  const authorization = await page.evaluate(() => {
    globalThis.__HOSTED_RULE_WORKBENCH__.maintainerIdentity = {
      status: "unauthorized",
      login: "fixture-viewer",
      isCodeOwner: false,
      reason: "The authenticated GitHub user is not a CODEOWNER for Hosted Toolkit changes."
    };
    renderBulkActions();
    const commands = [...document.querySelectorAll("#bulk-actions button")];
    const unauthorizedDisabled = commands.every((button) => button.disabled);
    globalThis.__HOSTED_RULE_WORKBENCH__.maintainerIdentity = {
      status: "validated",
      login: "fixture-codeowner",
      isCodeOwner: true,
      reason: null
    };
    renderBulkActions();
    return { unauthorizedDisabled };
  });
  assert(authorization.unauthorizedDisabled, `${width}px Bulk Actions: non-CODEOWNER commands remain enabled`);
  const trigger = await page.$("#bulk-actions > summary");
  const menu = await page.$("#bulk-actions .bulk-actions-menu");
  assert(trigger && menu, `${width}px Bulk Actions: menu controls are unavailable`);

  await trigger.click();
  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  await page.mouse.move(triggerBox.x + triggerBox.width / 2, triggerBox.y + triggerBox.height / 2);
  await page.mouse.move(menuBox.x + menuBox.width / 2, menuBox.y - 2);
  await new Promise((resolve) => setTimeout(resolve, 250));
  const openAcrossGap = await page.$eval("#bulk-actions", (node) => node.open);
  await page.mouse.move(menuBox.x + menuBox.width / 2, menuBox.y + 18);
  await new Promise((resolve) => setTimeout(resolve, 250));
  const openWhileReading = await page.$eval("#bulk-actions", (node) => node.open);
  await page.mouse.move(Math.max(0, menuBox.x - 40), menuBox.y + menuBox.height + 40);
  const closedAfterLeave = await page.$eval("#bulk-actions", (node) => !node.open);

  const keys = await page.evaluate(() => getBulkActionCandidates("actionable").map(candidate => candidate.key));
  assert(keys.length >= 2, `${width}px Bulk Actions: expected a manual seed and at least one bulk candidate`);
  const result = await probeUnusedCandidates(page, keys, async ([manualKey]) => {
    const candidateList = document.querySelector("#candidate-list");
    const firstRow = candidateList.querySelector(".hierarchical-view-row");
    const manualCandidate = state.candidates.find(candidate => candidate.key === manualKey);
    saveDecision(manualCandidate, {
      ...defaultDecision(manualCandidate),
      action: "defer",
      rationale: "Manual decision retained during bulk selection.",
      ...createPlanMembership()
    });
    await persistencePromise;
    const manualDecisionBefore = JSON.stringify(state.session.decisions[manualCandidate.key]);
    let rootChildReplacements = 0;
    const observer = new MutationObserver((records) => {
      rootChildReplacements += records.filter((record) => record.type === "childList").length;
    });
    observer.observe(candidateList, { childList: true });
    candidateHierarchicalView.model.nodes.forEach((node) => {
      if (!node.children.length) return;
      node.expanded = false;
      candidateExpansionState.set(node.id, false);
    });
    candidateHierarchicalView.model.flatten();
    candidateHierarchicalView.layout.recalculate();
    candidateHierarchicalView.renderNaturalRows();
    const planCountBefore = Object.values(state.session.decisions).filter((decision) => decision.inPlan).length;
    document.querySelector('#bulk-actions [data-bulk-scope="actionable"]').click();
    await persistencePromise;
    const remainedCollapsedAfterAdd = candidateHierarchicalView.model.nodes.filter((node) => node.children.length).every((node) => !node.expanded);
    const firstRowPreservedAfterAdd = candidateList.querySelector(".hierarchical-view-row") === firstRow;
    const disabledCursor = getComputedStyle(document.querySelector('#bulk-actions [data-bulk-scope="actionable"]')).cursor;
    const operation = getLatestBulkOperation();
    const bulkDecisionsComplete = operation.candidateKeys.every((key) => {
      const candidate = state.candidates.find((item) => item.key === key);
      const decision = state.session.decisions[key];
      const recommendation = getAssessment(candidate, decision).recommendation;
      return decision.action === recommendation
        && decision.rationale === getBulkDecisionRationale(candidate, recommendation)
        && decision.inPlan
        && decision.planMembershipSource === "bulk"
        && decision.bulkOperationId === operation.id;
    });
    const operationAuditValid = operation.action === "actionable"
      && operation.candidateKeys.every((key) => state.session.decisions[key].bulkOperationId === operation.id);
    const manualDecisionPreserved = !operation.candidateKeys.includes(manualCandidate.key)
      && JSON.stringify(state.session.decisions[manualCandidate.key]) === manualDecisionBefore;

    for (const key of operation.candidateKeys) {
      const candidate = state.candidates.find(item => item.key === key);
      await checkRuleRelationships(candidate);
      if (getRelationshipReviewState(candidate).required) {
        const { status, review } = getRelationshipReviewState(candidate);
        throw new Error(`Bulk readiness check failed for ${candidate.id}: ${review?.failure?.code || status}`);
      }
    }
    const decoratedKey = operation.candidateKeys.find((key) => candidateHierarchicalView.model.nodes.some((node) => node.data?.candidate?.key === key));
    revealCandidateInTree(decoratedKey);
    const decoratedRow = candidateList.querySelector(`[data-candidate-key="${CSS.escape(decoratedKey)}"]`);
    const decoratedCandidate = state.candidates.find((candidate) => candidate.key === decoratedRow.dataset.candidateKey);
    const decoratedNode = candidateHierarchicalView.model.nodes.find((node) => node.data?.candidate?.key === decoratedKey);
    const decoratedCategoryNode = decoratedNode.parent.parent;
    let decoratedSourceNode = decoratedNode;
    while (decoratedSourceNode.parent) decoratedSourceNode = decoratedSourceNode.parent;
    const decoratedCategory = candidateList.querySelector(`[data-node-id="${CSS.escape(decoratedCategoryNode.id)}"]`);
    const decoratedSource = candidateList.querySelector(`[data-node-id="${CSS.escape(decoratedSourceNode.id)}"]`);
    const leafIcon = decoratedRow.querySelector(".candidate-decoration-icon");
    const categorySummary = decoratedCategory;
    const sourceSummary = decoratedSource;
    const categoryIcon = categorySummary.querySelector(".candidate-parent-decoration-icon");
    const sourceIcon = sourceSummary.querySelector(".candidate-parent-decoration-icon");
    const resolveColor = (token) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${token})`;
      document.body.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    const addedColor = resolveColor("--added-resource");
    const modifiedColor = resolveColor("--modified-resource");
    const decorationPaletteValid = getComputedStyle(document.documentElement).getPropertyValue("--added-resource").trim() === "#78a680"
      && getComputedStyle(document.documentElement).getPropertyValue("--modified-resource").trim() === "#e2c08d";
    const readyDecorationValid = decoratedRow.classList.contains("candidate-decoration-ready")
      && decoratedCategory.classList.contains("candidate-aggregate-ready")
      && decoratedSource.classList.contains("candidate-aggregate-ready")
      && !leafIcon.hasAttribute("hidden") && !categoryIcon.hasAttribute("hidden") && !sourceIcon.hasAttribute("hidden")
      && leafIcon.querySelector("use").getAttribute("href").endsWith("#codicon-diff-modified")
      && [decoratedRow.querySelector(".candidate-tree-copy strong"), leafIcon, categorySummary.querySelector("strong"), categoryIcon, sourceSummary.querySelector("strong"), sourceIcon]
        .every((node) => getComputedStyle(node).color === addedColor);
    const parentDecorationPlacement = Math.abs(decoratedRow.querySelector(".candidate-tree-copy").getBoundingClientRect().right - leafIcon.getBoundingClientRect().right) < 0.1
      && Math.abs(categorySummary.querySelector(".candidate-parent-label").getBoundingClientRect().right - categoryIcon.getBoundingClientRect().right) < 0.1
      && Math.abs(categorySummary.querySelector(".count-badge").getBoundingClientRect().left - categoryIcon.getBoundingClientRect().right - 8) < 0.1
      && Math.abs(sourceSummary.querySelector(".source-summary-label").getBoundingClientRect().right - sourceIcon.getBoundingClientRect().right) < 0.1
      && Math.abs(sourceSummary.querySelector(".count-badge").getBoundingClientRect().left - sourceIcon.getBoundingClientRect().right - 8) < 0.1;
    const decorationAccessibilityValid = leafIcon.getAttribute("aria-hidden") === "true"
      && leafIcon.dataset.workbenchTooltip === "Selected, ready for promotion"
      && decoratedRow.querySelector(".candidate-decoration-description").textContent === "Selected, ready for promotion"
      && !categorySummary.hasAttribute("data-workbench-tooltip")
      && !sourceSummary.hasAttribute("data-workbench-tooltip")
      && categorySummary.querySelector(".count-badge").dataset.workbenchTooltip.endsWith("all ready for promotion")
      && sourceSummary.querySelector(".count-badge").dataset.workbenchTooltip.endsWith("all ready for promotion");

    const originalRationale = state.session.decisions[decoratedKey].rationale;
    state.session.decisions[decoratedKey].rationale = "";
    syncCandidateTreeRows();
    const needsInputWins = decoratedRow.classList.contains("candidate-decoration-needs-input")
      && decoratedCategory.classList.contains("candidate-aggregate-needs-input")
      && decoratedSource.classList.contains("candidate-aggregate-needs-input")
      && [decoratedRow.querySelector(".candidate-tree-copy strong"), leafIcon, categorySummary.querySelector("strong"), categoryIcon, sourceSummary.querySelector("strong"), sourceIcon]
        .every((node) => getComputedStyle(node).color === modifiedColor)
      && leafIcon.dataset.workbenchTooltip === "Selected, needs input before promotion"
      && categorySummary.querySelector(".count-badge").dataset.workbenchTooltip.endsWith("1 needs input")
      && sourceSummary.querySelector(".count-badge").dataset.workbenchTooltip.endsWith("1 needs input");
    state.session.decisions[decoratedKey].rationale = originalRationale;
    syncCandidateTreeRows();

    decoratedSourceNode.expanded = true;
    decoratedCategoryNode.expanded = true;
    candidateExpansionState.set(decoratedSourceNode.id, true);
    candidateExpansionState.set(decoratedCategoryNode.id, true);
    const sourceId = decoratedSourceNode.id;
    const categoryId = decoratedCategoryNode.id;
    document.querySelector("#bulk-actions").open = true;
    document.querySelector("#bulk-undo").click();
    await persistencePromise;
    await new Promise((resolve) => setTimeout(resolve, 200));
    observer.disconnect();
    const firstRowPreservedAfterUndo = candidateList.querySelector(".hierarchical-view-row") === firstRow;

    const restoredSource = candidateHierarchicalView.model.nodesById.get(sourceId);
    const restoredCategory = candidateHierarchicalView.model.nodesById.get(categoryId);
    const toast = document.querySelector("#toast").getBoundingClientRect();
    const statusbar = document.querySelector(".ide-statusbar").getBoundingClientRect();
    const afterUndo = await readSession();
    const planRestored = operation.candidateKeys.every(key => !afterUndo.decisions[key])
      && Object.values(afterUndo.decisions).filter(decision => decision.inPlan).length === planCountBefore;

    const verifyManualPromotion = async (change) => {
      const candidate = getBulkActionCandidates("actionable")[0];
      const recommendation = getAssessment(candidate, getDecision(candidate)).recommendation;
      state.queries["candidate-sources"] = candidate.id;
      renderCandidateList();
      applyBulkSelection(recommendation);
      await persistencePromise;
      const bulkDecision = getDecision(candidate);
      updateDecision(candidate, change(bulkDecision));
      await persistencePromise;
      const decision = getDecision(candidate);
      const row = document.querySelector(`[data-plan-row="${candidate.key}"]`);
      const promoted = decision.planMembershipSource === "manual"
        && decision.bulkOperationId === null
        && state.session.bulkOperations.length === 0
        && elements["bulk-undo"].disabled
        && row?.querySelector(".plan-membership-badge")?.textContent.trim() === "Manual";
      await resetCandidate(candidate);
      state.queries["candidate-sources"] = "";
      renderCandidateList();
      return promoted;
    };
    const rationaleEditPromotedToManual = await verifyManualPromotion((decision) => ({ rationale: `${decision.rationale} Maintainer confirmed.` }));
    const actionEditPromotedToManual = await verifyManualPromotion(() => ({ action: "defer" }));

    return {
      remainedCollapsedAfterAdd,
      disabledCursor,
      bulkDecisionsComplete,
      operationAuditValid,
      manualDecisionPreserved,
      decorationPaletteValid,
      readyDecorationValid,
      parentDecorationPlacement,
      decorationAccessibilityValid,
      needsInputWins,
      treeDomPreserved: rootChildReplacements === 0
        && firstRowPreservedAfterAdd
        && firstRowPreservedAfterUndo,
      disclosuresPreserved: restoredSource?.expanded && restoredCategory?.expanded,
      planRestored,
      rationaleEditPromotedToManual,
      actionEditPromotedToManual,
      toastGap: statusbar.top - toast.bottom,
    };
  });

  assert(openAcrossGap, `${width}px Bulk Actions: menu closed while crossing the pointer bridge`);
  assert(openWhileReading, `${width}px Bulk Actions: menu closed while the pointer remained inside`);
  assert(closedAfterLeave, `${width}px Bulk Actions: menu remained open after the pointer left`);
  assert(result.remainedCollapsedAfterAdd, `${width}px Bulk Actions: Add changed a fully collapsed tree`);
  assert(result.disabledCursor === "default", `${width}px Bulk Actions: disabled command does not use the normal arrow`);
  assert(result.bulkDecisionsComplete, `${width}px Bulk Actions: generated decisions are incomplete`);
  assert(result.operationAuditValid, `${width}px Bulk Actions: operation audit metadata is incomplete`);
  assert(result.manualDecisionPreserved, `${width}px Bulk Actions: existing manual decision was changed`);
  assert(result.decorationPaletteValid, `${width}px Candidate decorations: product-owned palette values are incorrect`);
  assert(result.readyDecorationValid, `${width}px Candidate decorations: ready state did not propagate through the tree`);
  assert(result.parentDecorationPlacement, `${width}px Candidate decorations: trailing icons changed Candidate or count geometry`);
  assert(result.decorationAccessibilityValid, `${width}px Candidate decorations: tooltip or accessible description is incomplete`);
  assert(result.needsInputWins, `${width}px Candidate decorations: needs-input state did not override ready ancestors`);
  assert(result.treeDomPreserved, `${width}px Bulk Actions: candidate tree DOM was replaced and can flicker`);
  assert(result.disclosuresPreserved, `${width}px Bulk Actions: Undo collapsed expanded source or category disclosures`);
  assert(result.planRestored, `${width}px Bulk Actions: Undo did not restore the initial plan count`);
  assert(result.rationaleEditPromotedToManual, `${width}px Bulk Actions: rationale edit did not promote ownership to Manual`);
  assert(result.actionEditPromotedToManual, `${width}px Bulk Actions: action edit did not promote ownership to Manual`);
  assert(Math.abs(result.toastGap - 4) < 0.1, `${width}px toast: expected 4px status-bar clearance, got ${result.toastGap}px`);
}

async function assertStatusTooltip(page, width) {
  const item = await page.$("#status-headroom").then((node) => node.evaluateHandle((element) => element.parentElement));
  const box = await item.boundingBox();

  async function enterFrom(side) {
    const anchorX = side === "right" ? box.x + box.width - 2 : box.x + 2;
    await page.mouse.move(side === "right" ? box.x + box.width + 24 : box.x - 24, box.y + box.height / 2);
    await page.mouse.move(anchorX, box.y + box.height / 2);
    await waitForWorkbenchTooltip(page);
    return page.evaluate((pointerX) => {
      const tooltip = document.querySelector("#status-surface-tooltip");
      const statusbar = document.querySelector(".ide-statusbar");
      const rect = tooltip.getBoundingClientRect();
      return {
        text: tooltip.textContent,
        visible: getComputedStyle(tooltip).visibility === "visible",
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        expectedLeft: Math.floor(Math.min(Math.max(8, pointerX - rect.width / 2), innerWidth - rect.width - 8)),
        statusTop: statusbar.getBoundingClientRect().top,
        nativeTitleCount: document.querySelectorAll(".ide-statusbar .status-item[title]").length,
      };
    }, anchorX);
  }

  const fromRight = await enterFrom("right");
  const fromLeft = await enterFrom("left");
  assert(fromRight.visible && fromLeft.visible, `${width}px status tooltip: tooltip is not visible`);
  assert(fromRight.text === "Hosted Guidance Headroom" && fromLeft.text === fromRight.text, `${width}px status tooltip: tooltip text is incorrect`);
  assert(fromRight.left >= 0 && fromRight.right <= width && fromRight.top >= 0, `${width}px status tooltip: tooltip leaves the rendered canvas`);
  assert(fromRight.bottom < fromRight.statusTop, `${width}px status tooltip: tooltip is not above the status bar`);
  assert(Math.abs(fromRight.left - fromRight.expectedLeft) < 0.1 && Math.abs(fromLeft.left - fromLeft.expectedLeft) < 0.1, `${width}px status tooltip: pointer-centered placement is incorrect`);
  assert(fromRight.nativeTitleCount === 0, `${width}px status tooltip: native status titles remain active`);
}

async function assertSourceProvenanceTooltip(page, width) {
  await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.id = "source-provenance-tooltip-probe";
    probe.style.position = "fixed";
    probe.style.top = "120px";
    probe.style.left = "260px";
    probe.innerHTML = renderSourceSummaryLabel("upstream", "Contributor Guidance");
    document.body.appendChild(probe);
    syncTruncationTooltips();
  });
  const pill = await page.$("#source-provenance-tooltip-probe .source-provenance-pill");
  const box = await pill.boundingBox();
  const contract = await page.evaluate(() => {
    const pills = [...document.querySelectorAll(".source-provenance-pill")];
    return pills.length > 0 && pills.every((item) => {
      const text = item.textContent.trim();
      return !item.hasAttribute("title")
        && item.dataset.workbenchTooltip === text
        && /^[^@]+@[0-9a-f]{8}$/.test(text)
        && !text.startsWith("Contributor guidance source:");
    });
  });

  async function enterAt(entryX) {
    await page.mouse.move(box.x - 12, box.y + box.height / 2);
    await page.waitForFunction(() => !document.querySelector("#status-surface-tooltip").classList.contains("visible"));
    await page.mouse.move(entryX, box.y + box.height / 2);
    await waitForWorkbenchTooltip(page);
    return page.evaluate((anchorX) => {
      const owner = document.querySelector("#source-provenance-tooltip-probe .source-provenance-pill");
      const tooltip = document.querySelector("#status-surface-tooltip");
      const ownerRect = owner.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      const expectedLeft = Math.floor(Math.min(Math.max(8, anchorX - tooltipRect.width / 2), innerWidth - tooltipRect.width - 8));
      return {
        visible: getComputedStyle(tooltip).visibility === "visible",
        textMatches: tooltip.textContent === owner.textContent.trim(),
        viewportWidth: innerWidth,
        left: tooltipRect.left,
        right: tooltipRect.right,
        expectedLeft,
        belowGap: tooltipRect.top - ownerRect.bottom,
      };
    }, entryX);
  }

  const leftEntry = await enterAt(box.x + 2);
  const rightEntry = await enterAt(box.x + box.width - 2);
  await page.evaluate(() => {
    const source = document.querySelector("#source-provenance-tooltip-probe .source-provenance-pill");
    const probe = source.cloneNode(true);
    probe.id = "source-provenance-tooltip-fallback";
    probe.style.position = "fixed";
    probe.style.right = "4px";
    probe.style.bottom = "4px";
    document.body.appendChild(probe);
  });
  const fallbackBox = await page.$("#source-provenance-tooltip-fallback").then((probe) => probe.boundingBox());
  await page.mouse.move(fallbackBox.x + fallbackBox.width / 2, fallbackBox.y + fallbackBox.height / 2);
  await waitForWorkbenchTooltip(page);
  const fallback = await page.evaluate(() => {
    const probe = document.querySelector("#source-provenance-tooltip-fallback");
    const probeRect = probe.getBoundingClientRect();
    const tooltipRect = document.querySelector("#status-surface-tooltip").getBoundingClientRect();
    const result = {
      aboveGap: probeRect.top - tooltipRect.bottom,
      horizontallyContained: tooltipRect.left >= 8 && tooltipRect.right <= innerWidth - 8 + 0.1,
      verticallyContained: tooltipRect.top >= 8,
    };
    probe.remove();
    return result;
  });
  await page.evaluate(() => document.querySelector("#source-provenance-tooltip-probe").remove());

  assert(contract, `${width}px provenance tooltip: concise short-SHA ownership contract is invalid`);
  assert(leftEntry.visible && leftEntry.textMatches, `${width}px provenance tooltip: tooltip is hidden or has incorrect text`);
  assert(Math.abs(leftEntry.left - leftEntry.expectedLeft) < 0.1, `${width}px provenance tooltip: left entry is not pointer-anchored`);
  assert(Math.abs(rightEntry.left - rightEntry.expectedLeft) < 0.1, `${width}px provenance tooltip: right entry was not clamped only as needed`);
  assert(rightEntry.right <= rightEntry.viewportWidth - 8 + 0.1, `${width}px provenance tooltip: tooltip violates the right viewport inset`);
  assert(Math.abs(leftEntry.belowGap - 6) < 0.1 && Math.abs(rightEntry.belowGap - 6) < 0.1, `${width}px provenance tooltip: tooltip does not prefer placement below the pill`);
  assert(Math.abs(fallback.aboveGap - 6) < 0.1 && fallback.horizontallyContained && fallback.verticallyContained, `${width}px provenance tooltip: above fallback leaves the viewport`);
}

async function runViewportCheckpoint(page, browserDriver, width, label, operation, failures) {
  try {
    await settleLayout(page, browserDriver, `${width}px ${label}`);
    await operation();
  } catch (error) {
    failures.push({ width, label, message: error.message });
    if (browserDriver.reportFailure) await browserDriver.reportFailure(page, width, label, error);
  }
}

async function runViewportSuite(page, baseUrl, browserDriver) {
  assert(baseUrl, "Workbench URL is required");
  assertionCount = 0;
  const viewports = [
    { width: 767, breakpointSide: "max" },
    { width: 768, breakpointSide: "min" },
    { width: 900, breakpointSide: "max" },
    { width: 901, breakpointSide: "min" },
    { width: 1180, breakpointSide: "max" },
    { width: 1181, breakpointSide: "min" },
    { width: 1399, breakpointSide: "max" },
    { width: 1400, breakpointSide: "min" },
    { width: 1920, breakpointSide: "nearest" }
  ];
  const failures = [];

  for (const viewport of viewports) {
    const { width } = viewport;
    try {
      await browserDriver.setViewport(page, { ...viewport, height: 900, deviceScaleFactor: 1 });
      await browserDriver.goto(page, baseUrl);
      if (browserDriver.announceViewport) await browserDriver.announceViewport(page, width);
    } catch (error) {
      failures.push({ width, label: "viewport setup", message: error.message });
      if (browserDriver.reportFailure) await browserDriver.reportFailure(page, width, "viewport setup", error);
      continue;
    }

    if (width === 767) {
      await runViewportCheckpoint(page, browserDriver, width, "mobile rejection", async () => {
        const unsupported = await page.evaluate(() => {
          const view = document.querySelector(".unsupported-device");
          const icon = view.querySelector(".unsupported-brand-icon");
          return {
            active: document.documentElement.classList.contains("mobile-unsupported") && getComputedStyle(view).display !== "none",
            productName: view.querySelector(".unsupported-product-name")?.textContent.trim(),
            heading: view.querySelector("h1")?.textContent.trim(),
            iconHref: icon?.querySelector("use")?.getAttribute("href"),
            iconColor: getComputedStyle(icon).color,
            hasObsoleteMark: Boolean(view.querySelector(".unsupported-mark")) || view.textContent.trim().startsWith("HR")
          };
        });
        assert(unsupported.active, "767px: unsupported-device boundary is not active");
        assert(unsupported.productName === "HOSTED COPILOT RULE MANAGER", "767px: unsupported view lost the approved product identity");
        assert(unsupported.heading === "Mobile devices are not supported", "767px: unsupported view explanation is incorrect");
        assert(unsupported.iconHref?.endsWith("#codicon-json") && unsupported.iconColor === "rgb(255, 255, 0)", "767px: unsupported view does not use the approved yellow JSON-braces mark");
        assert(!unsupported.hasObsoleteMark, "767px: unsupported view still renders the obsolete HR mark");
      }, failures);
      continue;
    }

    await runViewportCheckpoint(page, browserDriver, width, "Workbench initialization", async () => {
      await waitForWorkbench(page);
    }, failures);
    await runViewportCheckpoint(page, browserDriver, width, "status tooltip", async () => {
      await assertStatusTooltip(page, width);
    }, failures);
    await runViewportCheckpoint(page, browserDriver, width, "provenance tooltip", async () => {
      await assertSourceProvenanceTooltip(page, width);
    }, failures);
    await runViewportCheckpoint(page, browserDriver, width, "Overrides decorations", async () => {
      await assertOverridesDecoration(page, width);
    }, failures);

    await runViewportCheckpoint(page, browserDriver, width, "Candidate Details layout", async () => {
      await activateCandidateDetails(page);
      await assertContainedScroll(page, width, "Candidate Details", "#candidate-sources-panel .assessment-content", "#candidate-sources-panel .assessment-panel > .assessment-title");
    }, failures);
    await runViewportCheckpoint(page, browserDriver, width, "Rule Actions", async () => {
      await assertRuleActionPreservesContext(page, width);
    }, failures);
    await runViewportCheckpoint(page, browserDriver, width, "Decision Rationale layout", async () => {
      await assertRationaleSaveLayout(page, width);
    }, failures);
    await runViewportCheckpoint(page, browserDriver, width, "Bulk Actions", async () => {
      await assertBulkActionsPreserveContext(page, width);
    }, failures);

    await runViewportCheckpoint(page, browserDriver, width, "Assessment Details layout", async () => {
      await activateAssessmentDetails(page);
      await assertContainedScroll(page, width, "Assessment Details", "#assessment-results-detail > .assessment-content", "#assessment-results-detail > .assessment-title");
    }, failures);

    await runViewportCheckpoint(page, browserDriver, width, "Promotion Plan layout", async () => {
      await activateViewWithProbe(page, "plan", "#plan-view .plan-table-wrap");
      await assertContainedScroll(page, width, "Promotion Plan", "#plan-view .plan-table-wrap", "#plan-view .page-heading");
    }, failures);

    await runViewportCheckpoint(page, browserDriver, width, "Preview layout", async () => {
      await activateViewWithProbe(page, "preview", "#preview-view .preview-code");
      await assertContainedScroll(page, width, "Preview", "#preview-view .preview-code", "#preview-view .page-heading");
    }, failures);
  }

  if (failures.length) {
    const details = failures.map((failure) => `- ${failure.width}px ${failure.label}: ${failure.message}`).join("\n");
    throw new Error(`Viewport validation completed all ${viewports.length} widths with ${failures.length} failed checkpoint(s):\n${details}`);
  }

  return { status: "passed", viewportCount: viewports.length, assertionCount };
}

module.exports = { runViewportSuite };
