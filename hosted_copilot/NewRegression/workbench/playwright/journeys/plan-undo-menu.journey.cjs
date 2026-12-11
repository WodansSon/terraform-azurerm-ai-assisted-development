const { openWorkbench, restoreFixtureDecisions } = require("../helpers/workbench.cjs");

const behaviorIds = [
  "WB-UX-OWNERSHIP-005",
  "WB-UX-OWNERSHIP-006",
  "WB-UX-OWNERSHIP-007",
  "WB-UX-OWNERSHIP-008"
];

async function setupMixedPlan(page) {
  return page.evaluate(async () => {
    await persistencePromise;
    await undoPlan("all");
    elements["plan-undo-menu"].removeAttribute("open");
    refreshEffectiveCandidates();
    const actionable = state.candidates.filter((candidate) => {
      const assessment = getAssessment(candidate, getDecision(candidate));
      return assessment && ["add", "update"].includes(assessment.recommendation);
    });
    const manualCandidate = actionable[0];
    const bulkCandidate = actionable[1];
    const unrelatedCandidate = state.candidates.find((candidate) => ![manualCandidate.key, bulkCandidate.key].includes(candidate.key));
    const overrideCandidate = getActiveExcludedCandidates()[0];
    if (!manualCandidate || !bulkCandidate || !overrideCandidate || !unrelatedCandidate) throw new Error("Mixed Plan Undo fixtures are unavailable");
    const ownerIds = new Set([manualCandidate, bulkCandidate, overrideCandidate]
      .flatMap(candidate => [getEffectiveHostedRuleId(candidate), candidate.catalogMapping.hostedRuleId, candidate.recommendation.hostedId]));
    const linkedIds = state.bundle.catalog.rules.filter(rule => rule.status === "active" && !ownerIds.has(rule.id))
      .slice(0, 2).map(rule => rule.id);
    if (linkedIds.length !== 2) throw new Error("Linked retirement fixtures are unavailable");
    const storeDecision = (candidate, changes) => {
      const { assessment, ...base } = getDecision(candidate);
      state.session.decisions[candidate.key] = { ...base, ...changes, sourceHash: candidate.hash, updatedAt: toUtcTimestamp() };
    };
    const manualAssessment = getAssessment(manualCandidate, getDecision(manualCandidate));
    storeDecision(manualCandidate, { action: manualAssessment.recommendation, rationale: "Manual Plan Undo fixture.", retireHostedRuleIds: linkedIds, ...createPlanMembership("manual") });
    await persistSession(state.session, null, { operation: "save-decisions", candidateKeys: [manualCandidate.key] });
    const bulkAssessment = getAssessment(bulkCandidate, getDecision(bulkCandidate));
    const bulkOperationId = crypto.randomUUID();
    state.session.bulkOperations.push({ id: bulkOperationId, createdAt: toUtcTimestamp(), action: bulkAssessment.recommendation, candidateKeys: [bulkCandidate.key] });
    storeDecision(bulkCandidate, { action: bulkAssessment.recommendation, rationale: "Bulk Plan Undo fixture.", retireHostedRuleIds: [], ...createPlanMembership("bulk", bulkOperationId) });
    await persistSession(state.session, null, {
      operation: "save-bulk", operationId: bulkOperationId, action: bulkAssessment.recommendation, candidateKeys: [bulkCandidate.key]
    });
    await updateOverrideLifecycle(overrideCandidate, { rationale: "Override Plan Undo fixture." }, null);
    storeDecision(overrideCandidate, { retireHostedRuleIds: [] });
    await persistSession(state.session, null, { operation: "save-decisions", candidateKeys: [overrideCandidate.key] });
    storeDecision(unrelatedCandidate, { action: "no-change", rationale: "Unrelated non-plan fixture.", ...createPlanMembership("none") });
    await persistSession(state.session, null, { operation: "save-decisions", candidateKeys: [unrelatedCandidate.key] });
    refreshEffectiveCandidates();
    renderAll();
    switchView("plan");
    return {
      manualKey: manualCandidate.key,
      bulkKey: bulkCandidate.key,
      overrideKey: overrideCandidate.key,
      linkedIds,
      unrelatedKey: unrelatedCandidate.key,
      unrelatedDecision: structuredClone(state.session.decisions[unrelatedCandidate.key])
    };
  });
}

async function inspectPlan(page, keys) {
  return page.evaluate(async ({ keys }) => {
    await persistencePromise;
    return {
      counts: Object.fromEntries(["all", "manual", "bulk", "override"].map((scope) => [scope, getPlanUndoCandidates(scope).length])),
      rowCount: document.querySelectorAll("[data-plan-row]").length,
      entryCount: Number(elements["plan-activity-count"].textContent),
      rows: [...elements["plan-table-body"].querySelectorAll("[data-plan-row]")].map(row => ({
        owner: row.dataset.planRow, id: row.dataset.planRuleId,
        linked: row.hasAttribute("data-plan-linked"), undo: Boolean(row.querySelector("[data-plan-undo]")),
        action: row.querySelector(".plan-action").textContent.trim().toLowerCase()
      })),
      mutations: getPlanCandidates().flatMap(buildApprovedMutations).map(mutation => ({ id: mutation.rule.id, action: mutation.action })),
      menuOpen: elements["plan-undo-menu"].open,
      triggerDisabled: elements["plan-undo-trigger"].getAttribute("aria-disabled"),
      options: [...elements["plan-undo-menu"].querySelectorAll("[data-plan-undo-scope]")].map((button) => ({ scope: button.dataset.planUndoScope, disabled: button.disabled, cursor: getComputedStyle(button).cursor })),
      decisions: Object.fromEntries(Object.entries(keys).filter(([name]) => name.endsWith("Key")).map(([name, key]) => [name, Boolean(state.session.decisions[key])])),
      overridePresent: Boolean(state.session.applicabilityOverrides[keys.overrideKey]),
      unrelatedPreserved: JSON.stringify(state.session.decisions[keys.unrelatedKey]) === JSON.stringify(keys.unrelatedDecision)
    };
  }, { keys });
}

async function openUndoMenu(page, assert) {
  assert(await page.locator("#plan-undo-menu").evaluate((menu) => !menu.open), "Plan Undo scenario did not start with a closed menu");
  await page.locator("#plan-undo-trigger").click();
  assert(await page.locator("#plan-undo-menu [role='menu']").isVisible(), "Plan Undo trigger did not reveal the menu options");
}

async function run({ page, baseUrl, assert, playback }) {
  await openWorkbench(page, baseUrl);
  const sessionSnapshot = await page.evaluate(() => structuredClone(state.session));
  try {
    let keys = await setupMixedPlan(page);
    await playback.show(page, "Plan Undo menu · fixed mixed-source scopes");
    await openUndoMenu(page, assert);
    let stateSnapshot = await inspectPlan(page, keys);
    assert(JSON.stringify(stateSnapshot.counts) === JSON.stringify({ all: 3, manual: 1, bulk: 1, override: 1 }), `Mixed Plan Undo counts are incorrect: ${JSON.stringify(stateSnapshot.counts)}`);
    assert(stateSnapshot.options.map((option) => option.scope).join(",") === "all,manual,bulk,override" && stateSnapshot.options.every((option) => !option.disabled), "Plan Undo menu does not expose four fixed enabled mixed-source actions");
    assert(stateSnapshot.rowCount === 5 && stateSnapshot.entryCount === 5, "Plan counts do not include both linked retirements");
    const manualRows = stateSnapshot.rows.filter(row => row.owner === keys.manualKey);
    assert(manualRows.length === 3 && !manualRows[0].linked && manualRows[0].undo
      && manualRows.slice(1).every(row => row.linked && !row.undo && row.action === "retire"),
    "Linked mutations do not retain parent-only Undo and their own actions");
    assert(manualRows.slice(1).map(row => row.id).join(",") === keys.linkedIds.join(","), "Plan omitted or misidentified an attached retirement");
    const mutationRows = stateSnapshot.rows.filter(row => ["add", "update", "retire", "restore"].includes(row.action))
      .map(({ id, action }) => ({ id, action }));
    const compareMutations = (left, right) => left.id.localeCompare(right.id) || left.action.localeCompare(right.action);
    assert(JSON.stringify(mutationRows.sort(compareMutations)) === JSON.stringify(stateSnapshot.mutations.sort(compareMutations)), "Displayed Plan mutations differ from the approved mutation expansion");
    await page.locator("#plan-undo-trigger").click();
    const geometry = await page.evaluate(key => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) throw new Error("Plan validation requires normal motion");
      const rows = [...elements["plan-table-body"].querySelectorAll("[data-plan-row]")].filter(row => row.dataset.planRow === key);
      const parent = rows[0];
      const parentTitle = parent.querySelector(".candidate-link");
      return {
        parentIcon: Boolean(parent.querySelector(".plan-linked-icon")),
        undoTooltip: parent.querySelector("[data-plan-undo]").dataset.workbenchTooltip,
        children: rows.slice(1).map(row => {
          const icon = row.querySelector(".plan-linked-icon");
          const title = row.querySelector(".candidate-link");
          const description = row.querySelector(".plan-candidate-title");
          return {
            leading: icon === icon.parentElement.firstElementChild,
            width: icon.querySelector("svg").getBoundingClientRect().width,
            height: icon.querySelector("svg").getBoundingClientRect().height,
            color: getComputedStyle(icon).color,
            gap: title.getBoundingClientRect().left - icon.getBoundingClientRect().right,
            indentation: icon.getBoundingClientRect().left - parentTitle.getBoundingClientRect().left,
            aligned: Math.abs(description.getBoundingClientRect().left - title.getBoundingClientRect().left) < 0.5,
            divider: getComputedStyle(row.firstElementChild).borderBottom,
            parentDivider: getComputedStyle(parent.firstElementChild).borderBottom,
            impact: row.querySelector(".mono").textContent.trim(),
            tooltip: icon.dataset.workbenchTooltip,
            tooltipCase: icon.dataset.workbenchTooltipCase
          };
        })
      };
    }, keys.manualKey);
    assert(!geometry.parentIcon && geometry.undoTooltip.endsWith("decision and all linked changes."), "Parent relationship artwork or Undo scope is incorrect");
    assert(geometry.children.every(child => child.leading && child.width === 20 && child.height === 20
      && child.color === "rgb(255, 255, 0)" && Math.abs(child.gap - 8) < 0.5
      && Math.abs(child.indentation - 24) < 0.5 && child.aligned
      && child.divider === child.parentDivider && child.impact === "—"
      && child.tooltipCase === "preserve" && keys.linkedIds.every(id => child.tooltip.includes(id))),
    `Linked mutation layout or metadata is incorrect: ${JSON.stringify(geometry)}`);
    const firstChild = page.locator(`[data-plan-row="${keys.manualKey}"][data-plan-linked]`).first();
    await firstChild.press("Enter");
    assert(await page.evaluate(key => state.currentView === "catalog" && state.activeKey === key, keys.manualKey),
      "Keyboard activation of a linked mutation did not open its owning decision");
    await page.evaluate(() => switchView("plan"));
    await page.locator(`[data-plan-row="${keys.manualKey}"][data-plan-linked] [data-plan-detail]`).first().click();
    assert(await page.evaluate(key => state.currentView === "catalog" && state.activeKey === key, keys.manualKey),
      "A linked mutation's readiness correction did not return to its owning decision");
    await page.evaluate(() => switchView("plan"));
    await page.locator(`[data-plan-undo="${keys.manualKey}"]`).click();
    stateSnapshot = await inspectPlan(page, keys);
    assert(stateSnapshot.rowCount === 2 && !stateSnapshot.rows.some(row => row.owner === keys.manualKey)
      && stateSnapshot.counts.manual === 0 && stateSnapshot.counts.bulk === 1 && stateSnapshot.counts.override === 1
      && stateSnapshot.unrelatedPreserved, "Parent Undo did not remove its complete linked group while preserving other work");

    keys = await setupMixedPlan(page);
    await openUndoMenu(page, assert);
    await page.locator('[data-plan-undo-scope="bulk"]').click();
    stateSnapshot = await inspectPlan(page, keys);
    assert(!stateSnapshot.menuOpen, "Undo Bulk Items did not close the menu");
    assert(stateSnapshot.counts.bulk === 0 && stateSnapshot.counts.manual === 1 && stateSnapshot.counts.override === 1, "Undo Bulk Items changed another ownership scope");
    assert(!stateSnapshot.decisions.bulkKey && stateSnapshot.decisions.manualKey && stateSnapshot.decisions.overrideKey && stateSnapshot.unrelatedPreserved, "Undo Bulk Items removed the wrong decision state");
    await openUndoMenu(page, assert);
    const disabledBulk = await page.locator('[data-plan-undo-scope="bulk"]').evaluate((button) => ({ disabled: button.disabled, cursor: getComputedStyle(button).cursor }));
    assert(disabledBulk.disabled && disabledBulk.cursor === "default", "Empty Undo Bulk Items did not remain visible with the default disabled cursor");

    keys = await setupMixedPlan(page);
    await openUndoMenu(page, assert);
    await page.locator('[data-plan-undo-scope="override"]').click();
    stateSnapshot = await inspectPlan(page, keys);
    assert(!stateSnapshot.menuOpen, "Undo Override Items did not close the menu");
    assert(stateSnapshot.counts.override === 0 && stateSnapshot.counts.manual === 1 && stateSnapshot.counts.bulk === 1, "Undo Override Items changed another ownership scope");
    assert(!stateSnapshot.decisions.overrideKey && !stateSnapshot.overridePresent && stateSnapshot.unrelatedPreserved, "Undo Override Items did not remove its decision and override record");

    keys = await setupMixedPlan(page);
    await openUndoMenu(page, assert);
    await page.locator('[data-plan-undo-scope="manual"]').click();
    stateSnapshot = await inspectPlan(page, keys);
    assert(!stateSnapshot.menuOpen, "Undo Manual Items did not close the menu");
    assert(stateSnapshot.counts.manual === 0 && stateSnapshot.counts.bulk === 1 && stateSnapshot.counts.override === 1, "Undo Manual Items changed another ownership scope");
    assert(!stateSnapshot.decisions.manualKey && stateSnapshot.decisions.bulkKey && stateSnapshot.decisions.overrideKey && stateSnapshot.unrelatedPreserved, "Undo Manual Items removed the wrong decision state");

    keys = await setupMixedPlan(page);
    await openUndoMenu(page, assert);
    await page.locator('[data-plan-undo-scope="all"]').click();
    stateSnapshot = await inspectPlan(page, keys);
    assert(!stateSnapshot.menuOpen, "Undo All Items did not close the menu");
    assert(stateSnapshot.rowCount === 0 && stateSnapshot.counts.all === 0 && stateSnapshot.triggerDisabled === "true", "Undo All Items did not empty and disable the Promotion Plan");
    assert(!stateSnapshot.decisions.manualKey && !stateSnapshot.decisions.bulkKey && !stateSnapshot.decisions.overrideKey && !stateSnapshot.overridePresent && stateSnapshot.unrelatedPreserved, "Undo All Items did not atomically reset only plan-owned state");
  } finally {
    await restoreFixtureDecisions(page, sessionSnapshot);
  }
}

module.exports = { name: "plan undo menu", behaviorIds, viewport: { width: 1180, height: 900 }, run };
