const { getCandidateHierarchy, getCssTokenColor, openWorkbench, reviewCandidateRelationships } = require("../helpers/workbench.cjs");

const behaviorIds = [
  "WB-UX-TREE-001",
  "WB-UX-TREE-002",
  "WB-UX-TREE-003",
  "WB-UX-TREE-004",
  "WB-UX-TREE-005",
  "WB-UX-TREE-006",
  "WB-UX-TREE-007",
  "WB-UX-TREE-008",
  "WB-UX-TREE-009"
];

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
    const item = getBulkActionCandidates("add").find((candidate) => candidate.sourceType === "interactive");
    return { key: item.key, id: item.id };
  });
  await page.locator("#search-input").fill(candidate.id);
  const row = page.locator(`[data-candidate-key="${candidate.key}"]`);
  const hierarchy = await getCandidateHierarchy(page, candidate.key);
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
      textRange.selectNodeContents(pill);
      const textRect = textRange.getBoundingClientRect();
      const pillPresentationValid = pill.childElementCount === 0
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
  assert(overrides.pillPresentationValid, "Contested status pill contains non-text content or is not centered");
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
    recommendation.className = "recommendation-badge exclude";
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
