const { getCssTokenColor, openWorkbench } = require("../helpers/workbench.cjs");

const behaviorIds = [
  "WB-UX-PROTECTED-001",
  "WB-UX-PROTECTED-002",
  "WB-UX-PROTECTED-003"
];

async function settle(page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function run({ page, baseUrl, assert, playback }) {
  await openWorkbench(page, baseUrl);
  await playback.show(page, "Protected rule hierarchy and details");

  const setup = await page.evaluate(() => {
    const protectedOnlyCount = document.querySelector('.hierarchical-view-row[data-node-id="candidate:source:overrides"] .count-badge')?.textContent.trim();
    const candidate = state.assessedCandidates.find((item) => !item.assessment.hostedApplicable);
    state.session.applicabilityOverrides[candidate.key] = {
      state: "provisional",
      sourceContentSha256: candidate.hash,
      originalHostedApplicable: false,
      effectiveHostedApplicable: true,
      rationale: "Protected rule hierarchy regression override.",
      recordedAt: new Date().toISOString(),
      recordedBy: { type: "github-cli", login: "fixture-codeowner" }
    };
    refreshEffectiveCandidates();
    renderCandidateList();
    const protectedRule = state.protectedRules[0];
    const leaf = candidateHierarchicalView.model.nodesById.get(`candidate:protected-leaf:${protectedRule.id}`);
    const path = [];
    for (let node = leaf; node; node = node.parent) {
      path.unshift({ id: node.id, depth: node.depth, kind: node.kind });
    }
    return {
      combinedCount: document.querySelector('.hierarchical-view-row[data-node-id="candidate:source:overrides"] .count-badge')?.textContent.trim(),
      planCount: getPlanCandidates().length,
      protectedOnlyCount,
      protectedRule,
      path,
      firstGroupId: leaf.parent.parent.parent.parent.children[0].id
    };
  });

  assert(setup.protectedRule.id === "IMPL-WF-000" && setup.protectedRule.status === "protected", "protected catalog projection is missing or mutable");
  assert(setup.protectedOnlyCount === "1 Override" && setup.combinedCount === "2 Overrides", "Overrides count does not include protected rules with correct singular and plural labels");
  assert(setup.path.map((node) => node.depth).join("|") === "0|1|2|3|4", "protected rule does not preserve Overrides, Protected, category, header, and rule nesting");
  assert(setup.path[0].id === "candidate:source:overrides"
    && setup.path[1].id === "candidate:override-source:protected"
    && setup.path[2].id === "candidate:protected-folder:implementation"
    && setup.firstGroupId === setup.path[1].id, "Protected is not the first group under Overrides with its category beneath it");

  for (const node of setup.path.slice(0, -2)) {
    await page.locator(`#candidate-list [data-node-id="${node.id}"]`).click();
  }
  const row = page.locator('[data-protected-rule-id="IMPL-WF-000"]');
  await row.waitFor({ state: "visible" });

  const rowState = await row.evaluate((node) => ({
    hasCheckbox: Boolean(node.querySelector('input[type="checkbox"]')),
    icon: node.querySelector("use")?.getAttribute("href"),
    state: node.querySelector(".candidate-lifecycle")?.textContent.trim(),
    status: node.querySelector(".catalog-status")?.textContent.trim(),
    impact: node.querySelector(".tree-impact")?.textContent.trim(),
    tokens: node.querySelector(".tree-cost")?.textContent.trim(),
    recommendation: node.querySelector(".recommendation-badge")?.textContent.trim(),
    colors: [".candidate-lifecycle", ".catalog-status", ".recommendation-badge"].map((selector) => getComputedStyle(node.querySelector(selector)).backgroundColor)
  }));
  assert(!rowState.hasCheckbox && rowState.icon?.endsWith("#codicon-lock"), "protected rule does not replace plan selection with a lock");
  assert(rowState.state === "Required" && rowState.status === "Protected" && rowState.recommendation === "Immutable", "protected rule pills do not expose required protected immutable semantics");
  assert(rowState.impact === "100" && Number(rowState.tokens) === setup.protectedRule.guardedTokens, "protected rule impact or computed token usage is incorrect");
  assert(new Set(rowState.colors).size === 3, "protected rule semantic pills do not use distinct colors");

  const protectedColor = await getCssTokenColor(page, "--added-resource");
  const hierarchyState = await page.evaluate(path => {
    const rows = path.map(node => document.querySelector(`#candidate-list [data-node-id="${node.id}"]`));
    const label = row => row.querySelector(".candidate-parent-label > strong, .source-summary-label > strong");
    const regularRoot = document.querySelector('#candidate-list [data-node-id="candidate:source:interactive"]');
    return {
      padding: rows.map(row => parseFloat(getComputedStyle(row).paddingLeft)),
      rootAlignment: label(rows[0]).getBoundingClientRect().left - label(regularRoot).getBoundingClientRect().left,
      protectedHeaders: rows.slice(1, 3).map(row => ({
        icon: row.querySelector("use").getAttribute("href"),
        iconColor: getComputedStyle(row.querySelector(".codicon")).color,
        labelColor: getComputedStyle(label(row)).color
      }))
    };
  }, setup.path);
  assert(hierarchyState.padding.join("|") === "12|36|60|84|84" && Math.abs(hierarchyState.rootAlignment) < 0.1,
    `Candidate nesting does not advance by 24px and return to root alignment (${JSON.stringify(hierarchyState)})`);
  assert(hierarchyState.protectedHeaders.every(header => header.icon.endsWith("#codicon-lock")
    && header.iconColor === protectedColor && header.labelColor === protectedColor),
    "Protected and category headers do not share immutable green lock styling");

  const stickyState = await page.evaluate(async (path) => {
    const scroller = document.querySelector("#candidate-list");
    const leaf = candidateHierarchicalView.model.nodesById.get(path.at(-1).id);
    const parentHeight = path.slice(0, -1).reduce((height, node) => height + candidateHierarchicalView.model.nodesById.get(node.id).rowHeight, 0);
    scroller.scrollTop = Math.max(1, leaf.layoutTop - parentHeight);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return [...document.querySelectorAll("#candidate-sticky-stack [data-node-id]")]
      .filter((row) => !row.hidden)
      .map((row) => row.dataset.nodeId);
  }, setup.path);
  assert(stickyState.join("|") === setup.path.slice(0, -1).map((node) => node.id).join("|"),
    `Protected rule does not preserve Overrides, Protected, category, and header sticky context (${stickyState.join("|")})`);

  await row.click();
  await settle(page);
  const details = await page.locator("#assessment-panel").evaluate((panel) => ({
    title: panel.querySelector(".detail-rule-title")?.textContent.trim(),
    badges: [...panel.querySelectorAll(".assessment-title-statuses > span")].map((badge) => badge.textContent.trim()),
    hasRuleActions: Boolean(panel.querySelector(".rule-actions")),
    protection: panel.querySelector(".protected-rule-notice strong")?.textContent.trim(),
    source: panel.querySelector(".section-block .subcontext-container")?.textContent.trim(),
    metrics: [...panel.querySelectorAll(".protected-rule-score-strip strong")].map((metric) => metric.textContent.trim())
  }));
  assert(details.title === setup.protectedRule.title && details.badges.join("|") === "Required|Protected", "protected rule details lost catalog identity or status");
  assert(!details.hasRuleActions && details.protection === setup.protectedRule.protectionReason, "protected rule details expose mutation actions or lose protection rationale");
  assert(details.source === setup.protectedRule.sourcePath && details.metrics.join("|") === `100|${setup.protectedRule.guardedTokens}|Immutable`, "protected rule details lose authored source or immutable metrics");

  const finalPlanCount = await page.evaluate(() => getPlanCandidates().length);
  assert(finalPlanCount === setup.planCount, "opening a protected rule changes Promotion Plan membership");

  const groupedRules = await page.evaluate(() => {
    const originalRules = state.protectedRules;
    try {
      state.protectedRules = [];
      const emptyProtectedGroup = buildCandidateTreeNodes().find(node => node.id === "candidate:source:overrides")
        ?.children.some(node => node.id === "candidate:override-source:protected") || false;
      state.protectedRules = [
        ...originalRules,
        ...["documentation", "implementation", "testing"].flatMap(surfaceId => [1, 2].map(index => ({
          ...originalRules[0],
          id: `FIXTURE-${surfaceId.toUpperCase()}-${index}`,
          surfaceId,
          title: `Synthetic protected ${surfaceId} rule ${index}`,
          text: `Synthetic protected ${surfaceId} guidance ${index}.`
        })))
      ];
      const overrides = buildCandidateTreeNodes().find(node => node.id === "candidate:source:overrides");
      const group = overrides.children[0];
      return {
        emptyProtectedGroup,
        firstGroup: group.id,
        total: group.data.rules.length,
        inventoryIds: state.protectedRules.map(rule => rule.id).sort(),
        leafIds: group.children.flatMap(folder => folder.children[0].children.map(leaf => leaf.data.rule.id)).sort(),
        lanes: group.children.map(folder => ({ label: folder.data.label, count: folder.data.rules.length }))
      };
    } finally {
      state.protectedRules = originalRules;
    }
  });
  assert(!groupedRules.emptyProtectedGroup, "An empty protected inventory renders a Protected folder");
  assert(groupedRules.firstGroup === "candidate:override-source:protected" && groupedRules.total === 7
    && JSON.stringify(groupedRules.lanes) === JSON.stringify([
      { label: "Documentation", count: 2 }, { label: "Implementation", count: 3 }, { label: "Testing", count: 2 }
    ]), "Multiple protected rules do not group and count by lane under the first Protected folder");
  assert(JSON.stringify(groupedRules.leafIds) === JSON.stringify(groupedRules.inventoryIds), "Protected grouping drops or duplicates rule identities");
}

module.exports = { name: "protected rules", behaviorIds, viewport: { width: 768, height: 900 }, run };
