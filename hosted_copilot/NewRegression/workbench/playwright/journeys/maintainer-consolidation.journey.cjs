const { openWorkbench, restoreFixtureDecisions } = require("../helpers/workbench.cjs");

const behaviorIds = ["WB-UX-CONSOLIDATION-001"];

async function exerciseStableRuleIssueRendering(page, assert) {
  const result = await page.evaluate(async () => {
    const original = {
      issues: state.ruleIssues, filter: state.ruleIssueFilter, active: state.activeRuleIssueKey,
      selections: structuredClone(state.ruleIssueSelections), query: state.queries["rule-issues"], tab: state.workspaceTab
    };
    const issue = getOpenRuleIssues().find((item) => !item.blocking && getPendingRuleIssueOperations(item).length);
    if (!issue) throw new Error("Rendering checks require an actionable published Rule Issue.");
    const first = { ...structuredClone(issue), title: "Synthetic initial Rule Issue title ".repeat(40) };
    const second = { ...structuredClone(issue), id: "synthetic-rule-issue-rendering", title: "Synthetic second Rule Issue" };
    let observer;
    try {
      state.ruleIssues = [first, second];
      state.ruleIssueFilter = RULE_ISSUE_FILTERS.find((filter) => filter.classifications.includes(issue.classification)).key;
      state.activeRuleIssueKey = issue.id;
      state.ruleIssueSelections = {};
      state.queries["rule-issues"] = "";
      setWorkspaceTab("rule-issues");
      renderRuleIssues();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const list = elements["rule-issues-list"];
      const detail = elements["rule-issues-detail"];
      const rows = [...list.children];
      const tabs = [...elements["rule-issues-filters"].children];
      const icons = [...detail.querySelectorAll("svg, use")];
      const active = list.querySelector(".active");
      active.focus();
      const body = detail.querySelector(".rule-issue-frame > .assessment-content");
      body.scrollTop = body.scrollHeight;
      const scrollTop = body.scrollTop;
      observer = new MutationObserver(() => {});
      [elements["rule-issue-tab-pager"], list, detail].forEach((target) => observer.observe(target, {
        childList: true, subtree: true, attributes: true, characterData: true
      }));
      renderRuleIssues();
      renderRuleIssues();
      active.click();
      elements["rule-issues-filters"].querySelector(".active").click();
      const noOpMutations = observer.takeRecords().length;
      observer.disconnect();
      const noOpStable = icons.length > 0 && [...rows, ...tabs, ...icons].every((node) => node.isConnected)
        && document.activeElement === active && body.isConnected && body.scrollTop === scrollTop;
      const secondRow = list.querySelector(`[data-rule-issue-key="${second.id}"]`);
      secondRow.click();
      const selectionStable = [...rows, ...tabs, ...icons].every((node) => node.isConnected)
        && secondRow.getAttribute("aria-pressed") === "true" && active.getAttribute("aria-pressed") === "false"
        && state.activeRuleIssueKey === second.id;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const unchangedHeading = active.querySelector("strong");
      const hadTooltip = unchangedHeading.hasAttribute("data-truncation-tooltip");
      second.title = "Synthetic updated Rule Issue";
      second.assessmentSummary = "Synthetic revised assessment evidence.";
      renderRuleIssues();
      const contentUpdated = secondRow.querySelector("strong").textContent === formatRuleIssueTitle(second.title)
        && detail.querySelector(".issue-original-assessment p").textContent === second.assessmentSummary
        && [...rows, ...tabs, ...icons].every((node) => node.isConnected)
        && hadTooltip && unchangedHeading.hasAttribute("data-truncation-tooltip");
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      first.title = "Synthetic changed nonselected Rule Issue title ".repeat(40);
      renderRuleIssues();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const listOnlyUpdated = unchangedHeading.textContent === formatRuleIssueTitle(first.title)
        && unchangedHeading.hasAttribute("data-truncation-tooltip")
        && detail.querySelector(".issue-original-assessment p").textContent === second.assessmentSummary
        && icons.every((node) => node.isConnected);
      state.queries["rule-issues"] = second.title;
      renderRuleIssues();
      const filtered = list.children.length === 1 && list.firstElementChild === secondRow;
      state.queries["rule-issues"] = "Synthetic query without matches";
      renderRuleIssues();
      const empty = list.querySelector(".empty-state h3")?.textContent === "No Rule Issues"
        && detail.querySelector(".empty-state h3")?.textContent === "Select a Rule Issue";
      state.queries["rule-issues"] = "";
      state.activeRuleIssueKey = second.id;
      renderRuleIssues();
      return { noOpMutations, noOpStable, selectionStable, contentUpdated, listOnlyUpdated, filtered, empty,
        restored: list.children.length === 2 && Boolean(list.querySelector(`[data-rule-issue-key="${second.id}"]`)) };
    } finally {
      observer?.disconnect();
      state.ruleIssues = original.issues;
      state.ruleIssueFilter = original.filter;
      state.activeRuleIssueKey = original.active;
      state.ruleIssueSelections = original.selections;
      state.queries["rule-issues"] = original.query;
      setWorkspaceTab(original.tab);
      renderRuleIssues();
    }
  });
  assert(result.noOpMutations === 0 && result.noOpStable, "Unchanged Rule Issues replaced nodes, mutated markup, or lost focus/reading position");
  assert(result.selectionStable && result.contentUpdated, "Rule Issue selection or changed evidence rebuilt unrelated rows, tabs, or icons");
  assert(result.listOnlyUpdated, "An isolated issue-row update lost truncation tooltips or changed the selected details");
  assert(result.filtered && result.empty && result.restored, "Stable Rule Issue rendering lost filtered membership or empty-state recovery");
}

async function run({ page, baseUrl, assert }) {
  let relationshipRequests = 0;
  await page.route("**/reconcile-rule", async (route) => { relationshipRequests += 1; await route.abort(); });
  await openWorkbench(page, baseUrl);
  const original = await page.evaluate(() => structuredClone(state.session));
  try {
    const stale = await page.evaluate(async () => {
      const issue = getOpenRuleIssues().find(item => item.id === "relationship:excluded-group:fixture");
      const excluded = issue.rules.find(rule => rule.disposition === "defer");
      state.ruleIssueFilter = getRuleIssueFilterKey(issue);
      state.activeRuleIssueKey = issue.id;
      setWorkspaceTab("rule-issues");
      renderRuleIssues();
      const detail = elements["rule-issues-detail"];
      const before = JSON.stringify(await readSession(state.session.id));
      await stageRuleIssueRecommendation(issue);
      const message = elements["toast-message"];
      return {
        emphasized: [...message.children].every(node => getComputedStyle(node).fontWeight === "600")
          && [...message.children].map(node => node.textContent).join("|") === [excluded.id, "Assessment Results", excluded.id].join("|")
          && message.textContent.includes("Your Promotion Plan has not changed."),
        evidence: detail.textContent.includes(issue.assessmentSummary) && detail.textContent.includes(excluded.text),
        exclusion: [...detail.querySelectorAll(".rule-issue-rule")].find(node => node.querySelector(".rule-reference")?.textContent === excluded.id)
          ?.querySelector(".decision-badge")?.textContent === "Exclude",
        withheld: !detail.querySelector("[data-rule-issue-plan]") && !getPendingRuleIssueOperations(issue).length
          && !detail.textContent.includes(issue.recommendedMaintainerAction.summary)
          && detail.querySelector(".rule-issue-recommendation-section")?.textContent.includes("Assessment Results"),
        unchanged: JSON.stringify(await readSession(state.session.id)) === before
      };
    });
    assert(stale.evidence && stale.exclusion, "The saved overlap lost its evidence or relabeled the assessment exclusion");
    assert(stale.emphasized, "The notification did not identify the unchanged Plan and emphasize both rule references and the destination");
    assert(stale.withheld && stale.unchanged, "An incompatible saved recommendation was offered or partially applied");
    await exerciseStableRuleIssueRendering(page, assert);
    const applied = await page.evaluate(async () => {
      const issue = getOpenRuleIssues().find((item) => !item.blocking && getPendingRuleIssueOperations(item).length);
      if (!issue) throw new Error("The published fixture must contain an actionable Rule Issue.");
      const operations = getPendingRuleIssueOperations(issue);
      state.ruleIssueFilter = RULE_ISSUE_FILTERS.find((filter) => filter.classifications.includes(issue.classification)).key;
      state.activeRuleIssueKey = issue.id;
      setWorkspaceTab("rule-issues");
      renderRuleIssues();
      const listNodes = [...elements["rule-issues-list"].children, ...elements["rule-issues-filters"].children];
      const detailNodes = [...elements["rule-issues-detail"].querySelectorAll("svg, use, .rule-issue-comparison, .issue-original-assessment")];
      const applyButton = elements["rule-issues-detail"].querySelector("[data-rule-issue-plan]");
      const pending = stageRuleIssueRecommendation(issue);
      const busyStable = [...listNodes, ...detailNodes, applyButton].every((node) => node.isConnected)
        && applyButton.disabled && applyButton.textContent.includes("Applying Recommended Actions");
      await pending;
      await persistencePromise;
      const stored = await readSession(state.session.id);
      const staged = operations.every((operation) => {
        const candidate = state.assessedCandidates.find((item) => item.key === operation.candidateKey);
        const decision = getDecision(candidate);
        return decision.inPlan && decision.action === operation.action && decision.proposedText === operation.proposedText
          && JSON.stringify(decision.retireHostedRuleIds) === JSON.stringify(getRuleIssueAncillaryRetirements(operation))
          && stored.decisions[candidate.key].proposedText === operation.proposedText;
      }) && isRuleIssueRecommendationStaged(issue) && getRuleIssueState(issue).status === "resolved";
      return { staged, busyStable, retained: listNodes.every((node) => node.isConnected)
        && elements["rule-issues-list"].querySelector(".active")?.dataset.resolutionStatus === "resolved"
        && Boolean(elements["rule-issues-detail"].querySelector(".rule-issue-resolution-outcome")) };
    });
    assert(applied.staged && relationshipRequests === 0, "Published recommendations were not staged exactly without another AI check");
    assert(applied.busyStable && applied.retained, "Applying recommendations replaced unrelated controls or lost confirmed resolution feedback");
    assert(await page.locator('#toast.visible[role="status"] #toast-message').evaluate(node =>
      node.childElementCount === 0 && node.textContent.endsWith("added to the promotion plan.")),
    "The next ordinary success message retained the exclusion warning or its emphasis");
    await restoreFixtureDecisions(page, original);
    const failed = await page.evaluate(async () => {
      const before = JSON.stringify(state.session);
      const storedBefore = JSON.stringify(await readSession(state.session.id));
      const issue = getOpenRuleIssues().find((item) => !item.blocking && getPendingRuleIssueOperations(item).length);
      state.ruleIssueFilter = RULE_ISSUE_FILTERS.find((filter) => filter.classifications.includes(issue.classification)).key;
      state.activeRuleIssueKey = issue.id;
      renderRuleIssues();
      const nodes = [...elements["rule-issues-list"].children, ...elements["rule-issues-filters"].children,
        ...elements["rule-issues-detail"].querySelectorAll("svg, use")];
      const applyButton = elements["rule-issues-detail"].querySelector("[data-rule-issue-plan]");
      const request = requestWorkingData;
      requestWorkingData = async (operation, args) => {
        if (operation === "save-resolution") throw Object.assign(new Error("Synthetic persistence failure."), { code: "conflict" });
        return request(operation, args);
      };
      try { await stageRuleIssueRecommendation(issue); }
      finally { requestWorkingData = request; }
      return { preserved: JSON.stringify(state.session) === before && JSON.stringify(await readSession(state.session.id)) === storedBefore,
        retained: [...nodes, applyButton].every((node) => node.isConnected) && !applyButton.disabled
          && applyButton.textContent.includes("Apply Recommended Actions") };
    });
    assert(failed.preserved, "Failed recommendation persistence partially changed the draft");
    assert(failed.retained, "Failed recommendation persistence rebuilt unchanged icons or lost the retry control");
  } finally {
    await restoreFixtureDecisions(page, original);
  }
  return { behaviorIds };
}

module.exports = { behaviorIds, run };
