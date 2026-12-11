import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { webcrypto } from "node:crypto";

const source = readFileSync(new URL("../../NewWorkbench/app.js", import.meta.url), "utf8");
const llmBrands = JSON.parse(readFileSync(new URL("../../workbench/llm-brands.json", import.meta.url), "utf8"));

function runtimeChatProfiles(config) {
  const runtime = config.ruleAssistance;
  return { ...config, ruleAssistance: { ...runtime, profiles: Object.fromEntries([
    ["candidate-sources", "chat-details"], ["assessment-results", "assessment-details"], ["rule-issues", "rule-issue"]
  ].map(([view, profile]) => [view, {
    model: runtime.model, reasoningEffort: runtime.reasoningEffort, profile, inherited: true
  }])) } };
}

function client(globals = {}) {
  const context = createContext({
    structuredClone, performance,
    document: { addEventListener() {} },
    window: { matchMedia: () => ({ matches: false }) },
    navigator: { userAgent: "Desktop" },
    runtimeChatProfiles,
    ...globals
  });
  runInContext(source, context);
  return code => runInContext(code, context);
}

function editingControls() {
  const run = client();
  run(`
    const saved = { proposedText: "Saved wording", action: "update", rationale: "Saved rationale" };
    const editor = { value: saved.proposedText };
    const rationale = { value: saved.rationale, setAttribute() {} };
    const save = {};
    const undo = {};
    const restore = {};
    const decisionSave = {};
    const guidance = {};
    const retirement = {};
    const model = {};
    const issueNotice = {};
    const actionClasses = new Set();
    const actions = {
      classList: {
        toggle(name, enabled) { enabled ? actionClasses.add(name) : actionClasses.delete(name); },
        contains(name) { return actionClasses.has(name); }
      },
      setAttribute() {},
      querySelector: () => issueNotice,
      querySelectorAll: () => [fieldset]
    };
    const radio = { dataset: { ruleAction: "update" }, checked: true, closest: () => ({}) };
    const fieldset = { querySelectorAll: () => [radio], setAttribute() {} };
    const controls = {
      '[data-decision-field="proposedText"]': editor,
      '[data-decision-field="rationale"]': rationale,
      '[data-proposed-text-save]': save,
      '[data-proposed-text-undo]': undo,
      '[data-proposed-text-reset]': restore,
      '[data-rationale-save]': decisionSave,
      '[data-rule-action]:checked': radio,
      '.action-options': fieldset,
      '.rule-actions': actions,
      '.rule-actions-guidance p': guidance
    };
    elements["assessment-panel"] = {
      querySelector: selector => controls[selector] || null,
      querySelectorAll: selector => selector === "[data-rule-action]" ? [radio]
        : selector === "[data-retire-hosted-rule]" ? [retirement]
          : selector === "[data-implementation-model]" ? [model] : []
    };
    const candidate = { key: "example", recommendation: { ruleText: "Original wording" } };
    getActiveCandidate = () => candidate;
    getCandidateOpenRuleIssues = () => [];
    hasOriginalRuleResetChanges = (_, text) => text !== "Original wording";
    getDecision = () => saved;
    defaultDecision = () => ({ proposedText: "Original wording", action: "no-change" });
    getAllowedActions = () => ["update"];
    getCatalogStatus = () => ({ key: "mapped" });
    hasHostedTextChange = () => true;
    syncAssessmentActionControls = () => {};
    syncAssessmentRationaleControls = () => { rationale.disabled = false; decisionSave.disabled = false; };
    syncImplementationModelControls = () => { model.disabled = false; };
    syncRelationshipReviewControls = () => {};
    renderPlan = () => {};
    renderPreview = () => {};
    renderAssessment = () => { editor.value = saved.proposedText; radio.dataset.ruleAction = saved.action; rationale.value = saved.rationale; };
    editor.focus = () => {};
  `);
  return run;
}

function planClient() {
  const run = client({ workbenchStatusBar: { update() {} } });
  run(`
    const control = () => ({
      dataset: {}, setAttribute(name, value) { this[name] = value; },
      hasAttribute() { return false; }, removeAttribute() {}
    });
    const undoOptions = Object.fromEntries(["all", "manual", "bulk", "override"].map(scope => [scope, control()]));
    for (const id of ["plan-attention-filter", "plan-attention-count", "plan-undo-trigger", "plan-table-head",
      "empty-plan", "plan-table-body", "plan-activity-count", "rule-issues-tab-count", "promotion-plan-stage",
      "plan-undo-all-count", "plan-undo-manual-count", "plan-undo-bulk-count", "plan-undo-override-count"]) elements[id] = control();
    elements["plan-undo-menu"] = {
      removeAttribute() {},
      querySelector(selector) { return undoOptions[selector.match(/"([^"]+)"/)[1]]; }
    };
    const linkedRules = [1, 2, 3, 4].map(number => ({
      id: "LINK-00" + number, text: "Published rule ".repeat(number), status: "active", placements: [],
      title: "Keep this published rule unchanged"
    }));
    state.bundle = { catalog: { rules: linkedRules }, guidanceCapacity: { safetyMarginPercent: 10 } };
    const candidate = (id, baselineAvailable = true) => ({
      key: id, hash: "synthetic-source", title: "Proposal " + id, sourceLabel: "Synthetic rules",
      text: "Source wording", recommendation: { category: "testing", retireHostedRuleIds: [] },
      catalogMapping: { state: "active" }, mappedHostedRules: [{ text: "Published primary rule" }],
      assessment: { proposedHostedRuleId: id, assessmentId: id, guardedTokenDelta: 20,
        factors: Object.fromEntries(FACTORS.map(([name]) => [name, 2])) }, baselineAvailable
    });
    state.assessedCandidates = [
      candidate("OWNER-A"), candidate("OWNER-B"), candidate("OWNER-C"), candidate("OWNER-D", false), candidate("LINK-001")
    ];
    state.candidates = [...state.assessedCandidates];
    state.session = { decisions: Object.fromEntries(state.assessedCandidates.map(item => [item.key, {
      sourceHash: item.hash, action: "no-change", rationale: "Synthetic decision rationale.",
      proposedText: "Proposal wording", retireHostedRuleIds: [], implementationModels: [],
      inPlan: item.key !== "LINK-001", planMembershipSource: "manual", bulkOperationId: null
    }])) };
    Object.assign(state.session.decisions["OWNER-A"], { action: "exclude", retireHostedRuleIds: ["LINK-001", "LINK-002", "LINK-003"] });
    Object.assign(state.session.decisions["OWNER-B"], { action: "update", retireHostedRuleIds: ["LINK-004"] });
    state.session.decisions["OWNER-C"].action = "retire";
    getDecision = item => state.session.decisions[item.key];
    getAssessment = item => item.baselineAvailable ? item.assessment : null;
    getRelationshipReviewAttention = () => null;
    getOpenRuleIssues = () => [];
    getProjectedCatalogIssues = () => [];
    getUnsavedApprovalEditor = () => null;
    hasUnconfirmedWorkingEdits = () => false;
    getValidatedCodeOwnerIdentity = () => null;
  `);
  return run;
}

test("Plan projects every mutation beneath its owner, preserves pending entries, and splits costs without changing decisions", () => {
  const run = planClient();
  const before = run("JSON.stringify(state.session)");
  assert.equal(run("getPlanRows().length"), 8);
  assert.equal(run(`JSON.stringify(getPlanRows().filter(row => row.linkedRule || isPromotionAction(getDecision(row.candidate).action))
    .map(row => row.linkedRule?.id || getEffectiveHostedRuleId(row.candidate)))`),
  run("JSON.stringify(getPlanCandidates().flatMap(getCandidateMutationRuleIds))"));
  assert.equal(run(`getPlanRows().reduce((sum, row) => sum + Number(getPlanTokenDisplay(row.candidate, row.linkedRule)), 0)`),
    run("getPlanCandidates().reduce((sum, candidate) => sum + getPlanTokenValue(candidate), 0)"));
  assert.equal(run("getPlanTokenDisplay(state.assessedCandidates[0])"), "0");
  assert.equal(run("JSON.stringify(state.session)"), before);
  run('state.planSort = { field: "candidate", direction: "descending" }; renderPlan(); renderCounts()');
  assert.equal(run('elements["plan-activity-count"].textContent'), "8");
  assert.equal(run('elements["plan-undo-all-count"].textContent'), "4 Decisions");
  const html = run('elements["plan-table-body"].innerHTML');
  assert.equal([...html.matchAll(/data-plan-rule-id="([^"]+)"/g)].map(match => match[1]).join(","),
    "OWNER-D,OWNER-C,OWNER-B,LINK-004,OWNER-A,LINK-001,LINK-002,LINK-003");
  const rows = [...html.matchAll(/<tr\b[\s\S]*?<\/tr>/g)].map(match => match[0]);
  const children = rows.filter(row => row.includes("data-plan-linked="));
  assert.equal(children.length, 4);
  assert.equal(rows.filter(row => row.includes("data-plan-undo=")).length, 4);
  assert(children.every(row => !row.includes("data-plan-undo=") && row.includes('<td class="mono">&mdash;</td>')));
  assert(children.every(row => row.includes("Retirement linked to OWNER-") && !row.includes("Keep this published rule unchanged")));
  assert.match(rows.find(row => row.includes('data-plan-rule-id="OWNER-A"')), />Exclude<\/span>/);
  assert.match(rows.find(row => row.includes('data-plan-rule-id="OWNER-C"')), />Retire<\/span>/);
});

test("Plan relationship tooltips preserve linked action ownership and singular, plural, and Oxford-comma wording", () => {
  const run = planClient();
  assert.equal(run("getPlanLinkTooltip(state.assessedCandidates[0])"),
    "Exclude OWNER-A and retire the linked LINK-001, LINK-002, and LINK-003 rules.");
  assert.equal(run("getPlanLinkTooltip(state.assessedCandidates[1])"),
    "Update OWNER-B and retire the linked LINK-004 rule.");
  run('state.session.decisions["OWNER-A"].retireHostedRuleIds.pop(); state.session.decisions["OWNER-A"].action = "no-change"');
  assert.equal(run("getPlanLinkTooltip(state.assessedCandidates[0])"),
    "Leave OWNER-A unchanged and retire the linked LINK-001 and LINK-002 rules.");
  run('state.session.decisions["OWNER-A"].action = null');
  assert.equal(run("getPlanLinkTooltip(state.assessedCandidates[0])"),
    "Retire the linked LINK-001 and LINK-002 rules for the OWNER-A decision.");
});

test("Plan attention keeps complete owner groups and duplicate mutation targets remain visible and blocked", () => {
  const run = planClient();
  run('state.session.decisions["OWNER-A"].rationale = ""; state.planAttentionOnly = true; renderPlan()');
  const html = run('elements["plan-table-body"].innerHTML');
  assert.equal([...html.matchAll(/data-plan-rule-id="([^"]+)"/g)].map(match => match[1]).join(","),
    "OWNER-A,LINK-001,LINK-002,LINK-003,OWNER-D");
  assert.equal(run('elements["plan-attention-count"].textContent'), "5");
  run(`
    state.session.decisions["OWNER-A"].rationale = "Restored rationale.";
    state.session.decisions["OWNER-D"].inPlan = false;
    Object.assign(state.session.decisions["LINK-001"], { action: "retire", inPlan: true });
  `);
  assert.equal(run('getPlanRows().filter(row => (row.linkedRule?.id || getEffectiveHostedRuleId(row.candidate)) === "LINK-001").length'), 2);
  assert.equal(run("getPreviewReadiness().conflictingMutationCount"), 1);
  assert.equal(run("getPreviewReadiness().status"), "conflicting mutations");
  assert.equal(run("getPreviewReadiness().ready"), false);
});

test("startup blocks early controls and preserves explicit SQL initialization after failure", async () => {
  const requests = [];
  const navigation = Array.from({ length: 6 }, () => ({ disabled: false }));
  const workspace = { inert: false, attributes: {}, classList: { remove() {} },
    setAttribute(name, value) { this.attributes[name] = value; } };
  const assistancePanel = { inert: false };
  const initializationControls = [];
  let releaseWorking;
  let announceWorking;
  const workingGate = new Promise(resolve => { releaseWorking = resolve; });
  const workingRequested = new Promise(resolve => { announceWorking = resolve; });
  const run = client({
    TextEncoder, btoa,
    workspace, assistancePanel, initializationControls,
    document: {
      addEventListener() {},
      querySelectorAll: () => navigation,
      createElement: () => ({ disabled: false, addEventListener() {} })
    },
    fetch: async (url, options) => {
      requests.push(url);
      if (url === "assistance-waiting-phrases.json") return { ok: true, json: async () => [] };
      if (url === "/runtime-config?startup=1") return { ok: true, json: async () => ({
        operationToken: "b".repeat(64), workingDataInitialized: false, ruleAssistance: null, relationshipReview: null
      }) };
      if (url === "/working-data") {
        assert.equal(options.headers["X-Workbench-Operation-Token"], "b".repeat(64));
        const request = JSON.parse(Buffer.from(JSON.parse(options.body).payloadBase64, "base64").toString("utf8"));
        assert.equal(request.operation, "load-workbench");
        announceWorking();
        await workingGate;
        return { ok: false, status: 409, json: async () => ({
          error: { code: "not-initialized", message: "Explicit SQL initialization is required" }
        }) };
      }
      throw new Error("A display artifact must not be fetched");
    }
  });
  run(`
    let failedLoad;
    globalThis.__HOSTED_RULE_WORKBENCH__ = { operationToken: "a".repeat(64) };
    preloadIconSprites = async () => [];
    setSaveIndicator = () => {};
    syncAssistanceModelProfile = () => {};
    validateRuleAssistanceWaitingPhrases = value => value;
    elements.workspace = workspace;
    elements["rule-assistance-panel"] = assistancePanel;
    elements["candidate-list"] = {};
    elements["assessment-panel"] = {
      querySelector: () => ({ append: control => initializationControls.push(control) })
    };
    showCandidatePane = () => {};
    showToast = () => {};
    const renderLoadFailure = renderFatalError;
    renderFatalError = error => { failedLoad = error; renderLoadFailure(error); };
  `);
  const loading = run("loadBundle()");
  try {
    await workingRequested;
    assert.equal(workspace.inert, true);
    assert.equal(workspace.attributes["aria-busy"], "true");
    assert.equal(assistancePanel.inert, true);
    assert.ok(navigation.every(control => control.disabled));
  } finally {
    releaseWorking();
  }
  await loading;
  assert.equal(run("failedLoad.code"), "not-initialized");
  assert.equal(run("failedLoad.message"), "Explicit SQL initialization is required");
  assert.deepEqual(requests, ["assistance-waiting-phrases.json", "/runtime-config?startup=1", "/working-data"]);
  assert.equal(workspace.inert, false);
  assert.equal(workspace.attributes["aria-busy"], "false");
  assert.equal(assistancePanel.inert, true);
  assert.ok(navigation.every(control => control.disabled));
  assert.equal(initializationControls.length, 1);
  assert.equal(initializationControls[0].disabled, false);
  assert.equal(initializationControls[0].textContent, "Initialize SQL Working Data");
});

test("dirty wording locks dependent controls and unlocks them on return to saved wording", () => {
  const run = editingControls();
  run('editor.value = "Unsaved wording"; syncProposedRuleControls(candidate)');
  assert.equal(run("save.disabled"), false);
  for (const name of ["fieldset", "rationale", "decisionSave", "retirement", "model"]) {
    assert.equal(run(`${name}.disabled`), true, name);
  }
  assert.equal(run("guidance.textContent"), "Save or undo the wording changes before changing Rule Actions.");
  run("editor.value = saved.proposedText; syncProposedRuleControls(candidate)");
  for (const name of ["fieldset", "rationale", "decisionSave", "retirement", "model"]) {
    assert.equal(run(`${name}.disabled`), false, name);
  }
  assert.equal(run("guidance.textContent"), "Choose one action. Hosted catalog status determines which actions are available.");
});

test("Undo restores saved wording and action, clears only pending rationale, and does not write", async () => {
  const run = editingControls();
  run('editor.value = "Unsaved wording"; radio.dataset.ruleAction = "defer"; rationale.value = "Pending rationale"');
  await run('handleAssessmentClick({ target: { closest: selector => selector === "[data-proposed-text-undo]" ? {} : null } })');
  assert.equal(run("editor.value"), "Saved wording");
  assert.equal(run("radio.dataset.ruleAction"), "update");
  assert.equal(run("rationale.value"), "");
  assert.equal(run("saved.rationale"), "Saved rationale");
  assert.equal(run("undo.disabled"), true);
});

test("Restore saves one original baseline atomically, preserves unrelated work, and retains edits on failure", async () => {
  const run = client();
  run(`
    const candidate = { key: "example", hash: "source" };
    const editor = { value: "Pending wording", isConnected: true };
    const saved = {
      sourceHash: "source", proposedText: "Saved wording", action: "update", rationale: "Saved rationale",
      inPlan: true, planMembershipSource: "bulk", bulkOperationId: "batch", retireHostedRuleIds: [], implementationModels: []
    };
    const baseline = {
      ...saved, proposedText: "Original wording", action: "no-change", rationale: "",
      inPlan: false, planMembershipSource: null, bulkOperationId: null
    };
    const initial = {
      decisions: { example: saved, other: { proposedText: "Other saved wording" } },
      bulkOperations: [{ id: "batch", candidateKeys: ["example", "other"] }],
      applicabilityOverrides: { other: { rationale: "Other override" } },
      relationshipReviews: {}
    };
    state.session = structuredClone(initial);
    elements["assessment-panel"] = { querySelector: () => editor };
    getDecision = () => saved;
    defaultDecision = () => baseline;
    getAllowedActions = () => ["no-change", "update"];
    let written;
    let failure;
    persistSession = async (snapshot, guard) => { guard?.(); written = structuredClone(snapshot); };
    showToast = message => { failure = message; };
  `);
  assert.equal(await run('persistProposedRuleText(candidate, "Original wording", true)'), true);
  assert.equal(run("written.decisions.example.action"), "no-change");
  assert.equal(run("written.decisions.example.inPlan"), false);
  assert.equal(run("written.decisions.example.rationale"), "");
  assert.equal(run("written.decisions.other.proposedText"), "Other saved wording");
  assert.equal(run("written.applicabilityOverrides.other.rationale"), "Other override");
  assert.equal(run('written.bulkOperations[0].candidateKeys.join(",")'), "other");
  run('state.session = structuredClone(initial); persistSession = async () => { throw new Error("Synthetic failed write"); }');
  assert.equal(await run('persistProposedRuleText(candidate, "Original wording", true)'), false);
  assert.equal(run("state.session.decisions.example.proposedText"), "Saved wording");
  assert.equal(run("editor.value"), "Pending wording");
  assert.match(run("failure"), /not saved/);
});

test("shortcuts stay editor-scoped, leave native Undo alone, and intercept Save only when available", () => {
  const run = client();
  run(`
    const button = { disabled: false, clicks: 0, click() { this.clicks++; } };
    let selector;
    let prevented;
    elements["assessment-panel"] = { querySelector: value => { selector = value; return button; } };
    function press(key, field = "proposedText", modifiers = {}) {
      prevented = false;
      selector = null;
      handleAssessmentEditorKeydown({
        ctrlKey: true, key, ...modifiers,
        target: { matches: value => value === '[data-decision-field="' + field + '"]' },
        preventDefault() { prevented = true; }
      });
    }
  `);
  run('press("s")');
  assert.equal(run("selector"), "[data-proposed-text-save]");
  assert.equal(run("prevented"), true);
  run('button.disabled = true; press("s")');
  assert.equal(run("prevented"), false);
  run('button.disabled = false; press("s", "rationale")');
  assert.equal(run("selector"), "[data-rationale-save]");
  for (const key of ["z", "r", "u", "s"]) {
    run(`press("${key}", "unrelated")`);
    assert.equal(run("prevented"), false);
  }
  run('press("z")');
  assert.equal(run("prevented"), false);
  run('press("u")');
  assert.equal(run("selector"), "[data-proposed-text-undo]");
  run('press("r")');
  assert.equal(run("selector"), "[data-proposed-text-reset]");
  run('press("s", "proposedText", { altKey: true })');
  assert.equal(run("prevented"), false);
});

test("accepted grouped actions resolve retained owners without inventing a new pairwise obligation", () => {
  const run = client();
  run(`
    const issue = {
      classification: "overlap", blocking: false, label: "Overlap", ruleIds: ["A", "B", "C"],
      rules: ["A", "B", "C"].map(id => ({ id, text: id + " wording", status: "active", candidateKeys: [] })),
      relationships: [
        { sourceRuleId: "A", relatedRuleId: "B", relationship: "assessment-overlaps-hosted" },
        { sourceRuleId: "A", relatedRuleId: "C", relationship: "assessment-overlaps-hosted" }
      ]
    };
    const projection = {
      rules: new Map(issue.rules.filter(rule => rule.id !== "A").map(rule => [rule.id, rule])),
      ambiguousIds: new Set()
    };
    isRuleIssueRecommendationStaged = () => true;
  `);
  assert.equal(run("getRuleIssueState(issue, projection).status"), "resolved");
  run('isRuleIssueRecommendationStaged = () => false');
  assert.equal(run("getRuleIssueState(issue, projection).status"), "resolved");
  run('isRuleIssueRecommendationStaged = () => true; projection.rules.set("A", issue.rules[0])');
  assert.equal(run("getRuleIssueState(issue, projection).status"), "unresolved");
  run(`
    projection.rules.delete("A");
    getRelationshipPairReview = (first, second) => ({ covered: true, findings: [{ ruleId: first.id, relatedRuleId: second.id, relationship: "assessment-overlaps-hosted" }] });
  `);
  assert.equal(run("getRuleIssueState(issue, projection).status"), "resolved");
  run(`issue.relationships.push({ sourceRuleId: "B", relatedRuleId: "C", relationship: "assessment-overlaps-hosted" })`);
  assert.equal(run("getRuleIssueState(issue, projection).status"), "unresolved");
  run(`
    projection.rules.set("B", { ...issue.rules[1], text: "Revised wording" });
    getRelationshipPairReview = () => ({ covered: false, findings: [] });
  `);
  assert.equal(run("getRuleIssueState(issue, projection).status"), "needs-review");
});

test("Rule Issue actions respect the current source-bound override and never attach retirements to an assessment exclusion", () => {
  const run = client();
  run(`
    const candidate = { key: "proposal", hash: "current", assessment: { hostedApplicable: false } };
    const rule = { id: "EXAMPLE-001", candidateKeys: [candidate.key], disposition: "defer" };
    const operation = { ruleId: rule.id, candidateKey: candidate.key, proposedText: "Check source context.", action: "defer", retireHostedRuleIds: [] };
    const issue = { rules: [rule], recommendedMaintainerAction: { summary: "Defer the proposal.", operations: [operation] } };
    const override = { sourceContentSha256: "previous", state: "provisional", originalHostedApplicable: false,
      effectiveHostedApplicable: true, rationale: "The scope was verified.", recordedAt: "2025-01-01", recordedBy: { login: "fixture" } };
    state.assessedCandidates = [candidate];
    state.session = { applicabilityOverrides: { proposal: override } };
  `);
  assert.equal(run("getRuleIssueOperations(issue).length"), 0);
  run("override.sourceContentSha256 = candidate.hash");
  assert.equal(run("getRuleIssueOperations(issue)[0] === operation"), true);
  run(`delete state.session.applicabilityOverrides.proposal; rule.disposition = operation.action = "exclude";
    issue.recommendedMaintainerAction.summary = "Keep the assessment exclusion."`);
  assert.equal(run("getRuleIssueOperations(issue)[0] === operation"), true);
  run(`operation.retireHostedRuleIds = ["EXAMPLE-002"]`);
  assert.equal(run("getRuleIssueOperations(issue).length"), 0);
});

test("rechecks retain distinct findings and only an exact current overlap can be kept as written", () => {
  const run = client();
  run(`
    const candidate = { key: "subject" };
    const rules = ["A", "B", "C"].map(id => ({ id, text: id + " wording", status: "active", candidateKeys: [] }));
    const original = { id: "original", title: "Original relationship", rules: [rules[0], rules[2]], ruleIds: ["A", "C"],
      classification: "overlap", relationships: [{ sourceRuleId: "A", relatedRuleId: "C", relationship: "partial-overlap" }] };
    const projection = { rules: new Map(rules.slice(0, 2).map(rule => [rule.id, rule])), ambiguousIds: new Set() };
    const findings = [rules[1], rules[2]].map(rule => ({ ruleId: "A", relatedRuleId: rule.id, relatedText: rule.text,
      relationship: "partial-overlap", ruleQuote: "A", relatedQuote: rule.id, rationale: "Only the quoted passages overlap." }));
    const review = { status: "current", checkedWording: rules[0].text, result: { requestId: "check-one", findings, comparisonRules: rules } };
    state.assessedCandidates = [candidate];
    state.candidates = [candidate];
    state.ruleIssues = [original];
    state.bundle = { catalog: { rules, protectedRules: [] } };
    state.session = { relationshipReviews: { subject: review } };
    getEffectiveHostedRuleId = () => "A";
    getCurrentRelationshipReview = () => review.status === "current" ? review : null;
    getDecision = () => ({ inPlan: true, proposedText: rules[0].text });
    getProjectedRuleCatalog = () => projection;
    const [active, outside] = getRuleIssues().filter(issue => issue.recheck);
  `);
  assert.equal(run("getRuleIssues().find(issue => issue.id === 'original') === original"), true);
  assert.equal(run("getRuleIssueState(original).status"), "resolved");
  assert.equal(run("active.id !== outside.id && active.recheck.finding === findings[0]"), true);
  assert.equal(run("getOpenRuleIssues().map(issue => issue.id).join()"), run("active.id"));
  run(`findings[0].keepBoth = { note: "The narrower scope is intentional." }`);
  assert.equal(run("getRuleIssueState(active).status"), "resolved");
  assert.equal(run("getApplicableRelationshipFindings(candidate, review.result).length"), 0);
  run(`projection.rules.set("C", rules[2])`);
  assert.equal(run("getApplicableRelationshipFindings(candidate, review.result)[0] === findings[1]"), true);
  run(`projection.rules.set("B", { ...rules[1], text: "Changed B" })`);
  assert.equal(run("getRuleIssueState(active).status"), "needs-review");
  run(`projection.rules.set("B", rules[1]); review.status = "failed"`);
  assert.equal(run("getRuleIssueState(active).status"), "needs-review");
});

test("an untouched proposed conflict stays open until it is explicitly declined", () => {
  const run = client();
  run(`
    const candidate = { key: "proposal", hash: "fixture-source" };
    const decision = { action: "no-change", inPlan: false, proposedText: "Proposal wording" };
    state.assessedCandidates = [candidate];
    state.session = { decisions: {} };
    getDecision = () => decision;
    getRelationshipPairReview = () => ({ covered: false, findings: [] });
    const issue = {
      classification: "duplicate", label: "Duplicate", ruleIds: ["P", "A"], candidateKeys: [candidate.key],
      rules: [
        { id: "P", status: "proposed", text: decision.proposedText, candidateKeys: [candidate.key] },
        { id: "A", status: "active", text: "Active wording", candidateKeys: [] }
      ],
      relationships: [{ sourceRuleId: "P", relatedRuleId: "A", relationship: "equivalent" }]
    };
    const projection = { rules: new Map([["A", issue.rules[1]]]), ambiguousIds: new Set() };
    getRuleIssues = () => [issue];
    getProjectedRuleCatalog = () => projection;
    getEffectiveHostedRuleId = () => "P";
  `);
  assert.equal(run("getRuleIssueState(issue, projection).status"), "unresolved");
  assert.equal(run("getProjectedCatalogIssues().length"), 0);
  assert.equal(run("getCandidateOpenRuleIssues(candidate).length"), 0);
  run('decision.inPlan = true; projection.rules.set("P", issue.rules[0])');
  assert.equal(run("getProjectedCatalogIssues().length"), 1);
  assert.equal(run("getCandidateOpenRuleIssues(candidate).length"), 1);
  run('decision.inPlan = false; projection.rules.delete("P")');
  run('state.session.decisions.proposal = { sourceHash: candidate.hash, action: "exclude", rationale: "Keep the active owner." }');
  assert.equal(run("getRuleIssueState(issue, projection).status"), "resolved");
  run('state.session.decisions.proposal.sourceHash = "outdated-source"');
  assert.equal(run("getRuleIssueState(issue, projection).status"), "unresolved");
});

test("explicit runtime reads update idle composer branding without replacing buffers or an active profile", async () => {
  const run = client();
  run(`
    const chip = { innerHTML: "Previous profile", querySelector: () => null };
    const buttonClasses = new Set();
    const send = { disabled: true, classList: { toggle(name, enabled) {
      enabled ? buttonClasses.add(name) : buttonClasses.delete(name);
    } } };
    const composer = { value: "Unsent question", selectionStart: 3, selectionEnd: 7 };
    const history = { scrollTop: 120 };
    document.activeElement = composer;
    elements["assist-sidebar-content"] = { querySelector: selector =>
      selector === ".assist-chat-profile" ? chip : selector === "[data-assist-send]" ? send : null };
    const chat = { viewKind: "candidate-sources", input: composer.value, active: null, turns: [{ answer: { model: "gpt-fixture-old" } }] };
    ruleAssistance = chat;
    const runtime = { operationToken: "a".repeat(64), ruleAssistance: { model: "grok-fixture-new", reasoningEffort: "medium" } };
    fetch = async () => ({ ok: true, json: async () => runtimeChatProfiles(runtime) });
    renderRuleAssistanceSidebar = () => { throw new Error("Refresh must not replace the sidebar"); };
  `);
  run(`llmBrandMap = validateLlmBrandMap(${JSON.stringify(llmBrands)})`);
  await run("loadWorkbenchRuntimeConfig()");
  assert.match(run("chip.innerHTML"), /#llm-grok/);
  assert.match(run("chip.innerHTML"), /grok-fixture-new[\s\S]*Medium/);
  assert.equal(run("send.disabled"), false);
  assert.equal(run("ruleAssistance === chat && document.activeElement === composer"), true);
  assert.equal(run("composer.value"), "Unsent question");
  assert.equal(run("composer.selectionStart"), 3);
  assert.equal(run("composer.selectionEnd"), 7);
  assert.equal(run("history.scrollTop"), 120);
  assert.equal(run("chat.turns[0].answer.model"), "gpt-fixture-old");
  run(`
    chat.active = { requestId: "pending", profile: structuredClone(getAssistanceModelProfile()) };
    runtime.ruleAssistance = { model: "gemini-fixture-next", reasoningEffort: "high" };
    send.disabled = true;
  `);
  await run("loadWorkbenchRuntimeConfig()");
  assert.match(run("chip.innerHTML"), /#llm-grok[\s\S]*Grok Fixture New[\s\S]*Medium/);
  assert.doesNotMatch(run("chip.innerHTML"), /gemini-fixture-next/);
  assert.equal(run("send.disabled"), true);
  assert.equal(run("chat.active.requestId"), "pending");
});

function modelSelectionClient() {
  const run = client({ TextEncoder, btoa, Buffer });
  run(`
    const base = { model: "gpt-fixture-default", reasoningEffort: "high" };
    const configuration = {
      revision: 0, profiles: { default: base, ruleEvaluation: base },
      effectiveProfiles: {
        default: base, ruleEvaluation: base, "chat-details": base, "assessment-details": base, "rule-issue": base
      },
      chatProfiles: {
        "candidate-sources": { ...base, profile: "chat-details", inherited: true },
        "assessment-results": { ...base, profile: "assessment-details", inherited: true },
        "rule-issues": { ...base, profile: "rule-issue", inherited: true }
      }
    };
    const chip = { innerHTML: "", querySelector: () => null };
    const send = { disabled: false, classList: { toggle() {} } };
    elements["assist-sidebar-content"] = { querySelector: selector =>
      selector === ".assist-chat-profile" ? chip : selector === "[data-assist-send]" ? send : null };
    const chat = { viewKind: "candidate-sources", input: "Unsent question", turns: [], active: null };
    ruleAssistance = chat;
    const runtime = { operationToken: "a".repeat(64), ruleAssistance: { ...base, profiles: configuration.chatProfiles } };
    globalThis.__HOSTED_RULE_WORKBENCH__ = structuredClone(runtime);
    const requests = [];
    const notifications = [];
    const saveUpdates = [];
    const workbenchStatusBar = { update: (key, value) => saveUpdates.push({ key, ...value }) };
    showToast = message => notifications.push(message);
    let failure = null;
    fetch = async (url, options) => {
      if (url === "/runtime-config") throw new Error("Picker operations must use the initialized runtime");
      const request = JSON.parse(Buffer.from(JSON.parse(options.body).payloadBase64, "base64").toString("utf8"));
      requests.push(request);
      if (failure) return { ok: false, status: 409, json: async () => ({ error: { message: failure } }) };
      if (["cached-model-options", "model-options"].includes(request.operation)) return { ok: true, json: async () => ({ value: {
        models: [{ model: base.model, reasoningEfforts: ["medium", "high"], retirementStatusId: 0 }, { model: "grok-fixture-model", reasoningEfforts: ["low"], retirementStatusId: 1 }],
        configuration: structuredClone(configuration)
      } }) };
      if (request.args.expectedRevision !== configuration.revision) throw new Error("Unexpected saved revision");
      const settings = request.args.settings || base;
      const profile = request.args.profile;
      configuration.revision++;
      configuration.effectiveProfiles[profile] = settings;
      if (request.args.settings) configuration.profiles[profile] = settings;
      else delete configuration.profiles[profile];
      const view = Object.keys(configuration.chatProfiles).find(view => configuration.chatProfiles[view].profile === profile);
      configuration.chatProfiles[view] = { ...settings, profile, inherited: request.args.settings === null };
      runtime.ruleAssistance.profiles = configuration.chatProfiles;
      return { ok: true, json: async () => ({ value: structuredClone(configuration) }) };
    };
    function modelChange(field, value) {
      return changeAssistanceModelSelection(field, value);
    }
  `);
  run(`llmBrandMap = validateLlmBrandMap(${JSON.stringify(llmBrands)})`);
  return run;
}

test("model effort resolution preserves applicable choices and follows the supported preference sequence", () => {
  const run = client();
  const model = { model: "grok-fixture-model", reasoningEfforts: ["low", "medium", "high", "xhigh"] };
  const unrelated = { model: "gpt-fixture-default", reasoningEffort: "high" };
  const cases = [
    { supported: ["low", "medium", "high", "xhigh"], profile: unrelated, effort: "medium", source: "fallback" },
    { supported: ["low", "high", "xhigh"], profile: unrelated, effort: "low", source: "fallback" },
    { supported: ["high", "xhigh"], profile: unrelated, effort: "high", source: "fallback" },
    { supported: ["xhigh"], profile: unrelated, effort: "xhigh", source: "fallback" },
    { supported: model.reasoningEfforts, profile: { model: model.model, reasoningEffort: "high" }, effort: "high", source: "configured" },
    { supported: model.reasoningEfforts, profile: { model: model.model, reasoningEffort: "high" },
      draft: { model: model.model, reasoningEffort: "low" }, effort: "low", source: "configured" },
    { supported: model.reasoningEfforts, profile: unrelated, draft: { model: "claude-fixture-model", reasoningEffort: "high" },
      effort: "medium", source: "fallback" }
  ];
  for (const item of cases) {
    const result = JSON.parse(run(`JSON.stringify(resolveAssistanceModelEffort(
      ${JSON.stringify({ ...model, reasoningEfforts: item.supported })}, ${JSON.stringify(item.profile)}, ${JSON.stringify(item.draft)}))`));
    assert.deepEqual(result, { effort: item.effort, source: item.source });
  }
});

test("cached model loading reads SQL choices while explicit refresh alone requests discovery", async () => {
  const run = modelSelectionClient();
  await run("loadAssistanceModelOptions()");
  assert.equal(run("requests[0].operation"), "cached-model-options");
  assert.equal(run("notifications.length"), 0);
  await run("loadAssistanceModelOptions(true)");
  assert.equal(run("requests[1].operation"), "model-options");
  assert.equal(run("requests.length"), 2);
  assert.equal(run("notifications.at(-1)"), "Supported model choices refreshed and saved.");
  run('failure = "Synthetic discovery failure"');
  await run("loadAssistanceModelOptions(true)");
  assert.equal(run("assistanceModelOptions.length"), 2);
  assert.equal(run("assistanceModelOptionsRefreshing"), false);
  assert.equal(run("getAssistanceModelProfile().model"), "gpt-fixture-default");
  assert.equal(run("saveUpdates.length"), 1);
  assert.equal(run("notifications.at(-1)"), "Synthetic discovery failure");
});

test("composer saves a model with its resolved supported effort only in its own panel and can restore inheritance", async () => {
  const run = modelSelectionClient();
  await run("loadAssistanceModelOptions()");
  await run('modelChange("model", "grok-fixture-model")');
  assert.equal(run("requests.length"), 2);
  assert.equal(run("getAssistanceModelProfile().model"), "grok-fixture-model");
  assert.equal(run("getAssistanceModelProfile().reasoningEffort"), "low");
  assert.equal(run("send.disabled"), false);
  await run('modelChange("effort", "low")');
  assert.equal(run("requests.length"), 2);
  assert.equal(run("requests[1].operation"), "save-model-profile");
  assert.equal(run("requests[1].args.profile"), "chat-details");
  assert.equal(run("getAssistanceModelProfile().model"), "grok-fixture-model");
  assert.equal(run("getAssistanceModelProfile().reasoningEffort"), "low");
  assert.equal(run("configuration.chatProfiles['assessment-results'].model"), "gpt-fixture-default");
  assert.equal(run("configuration.chatProfiles['rule-issues'].model"), "gpt-fixture-default");
  assert.equal(run("chat.input"), "Unsent question");
  assert.equal(run("send.disabled"), false);
  assert.match(run("chip.innerHTML"), /#llm-grok/);
  await run("saveAssistanceModelSelection(chat, null)");
  assert.equal(run("getAssistanceModelProfile().inherited"), true);
  assert.equal(run("getAssistanceModelProfile().model"), "gpt-fixture-default");
  assert.equal(run("notifications.length"), 0);
  assert.equal(run("saveUpdates.length"), 2);
  assert.equal(run("saveUpdates.at(-1).tooltip"), "Save Status");
  assert.match(run("saveUpdates.at(-1).text"), /^Saved /);
});

for (const [view, profile] of [
  ["candidate-sources", "chat-details"], ["assessment-results", "assessment-details"], ["rule-issues", "rule-issue"]
]) {
  test(`composer restores actual default inheritance for ${profile} only when the complete pair matches`, async () => {
    const run = modelSelectionClient();
    run(`chat.viewKind = ${JSON.stringify(view)}`);
    await run("loadAssistanceModelOptions()");
    await run('modelChange("effort", "medium")');
    assert.equal(run("getAssistanceModelProfile().inherited"), false);
    assert.equal(run(`configuration.profiles[${JSON.stringify(profile)}].reasoningEffort`), "medium");
    await run('modelChange("effort", "high")');
    assert.equal(run("requests.at(-1).args.profile"), profile);
    assert.equal(run("requests.at(-1).args.settings"), null);
    assert.equal(run(`configuration.profiles[${JSON.stringify(profile)}]`), undefined);
    assert.equal(run("getAssistanceModelProfile().inherited"), true);
    run("const savedRequestCount = requests.length");
    await run('modelChange("model", "gpt-fixture-default")');
    assert.equal(run("requests.length"), run("savedRequestCount"));
    run(`
      configuration.profiles[${JSON.stringify(profile)}] = { ...base };
      configuration.chatProfiles[${JSON.stringify(view)}].inherited = false;
      applyAssistanceModelConfiguration(structuredClone(configuration));
    `);
    await run('modelChange("model", "gpt-fixture-default")');
    assert.equal(run("requests.length"), run("savedRequestCount + 1"));
    assert.equal(run("requests.at(-1).args.settings"), null);
    assert.equal(run("getAssistanceModelProfile().inherited"), true);
    assert.equal(run("chat.input"), "Unsent question");
    assert.equal(run("Object.keys(configuration.profiles).sort().join(',')"), "default,ruleEvaluation");
  });
}

test("failed composer saves preserve settings, draft selection and input without accepting stale snapshots", async () => {
  const run = modelSelectionClient();
  await run("loadAssistanceModelOptions()");
  run('failure = "Model configuration changed; read current settings before retrying."');
  await run('modelChange("effort", "medium")');
  assert.equal(run("getAssistanceModelProfile().model"), "gpt-fixture-default");
  assert.equal(run("chat.modelSelectionDraft.reasoningEffort"), "medium");
  assert.equal(run("chat.input"), "Unsent question");
  assert.equal(run("send.disabled"), true);
  assert.match(run("notifications.at(-1)"), /Model configuration changed/);
  assert.equal(run("saveUpdates.length"), 0);
  run("failure = null");
  await run("saveAssistanceModelSelection(chat, chat.modelSelectionDraft)");
  assert.equal(run("chat.modelSelectionDraft"), undefined);
  assert.equal(run("assistanceModelConfiguration.revision"), 1);
  assert.equal(run("saveUpdates.length"), 1);
  run("applyAssistanceModelConfiguration({ ...configuration, revision: 0 })");
  assert.equal(run("assistanceModelConfiguration.revision"), 1);
});

function mountedModelSelectionClient() {
  const run = modelSelectionClient();
  run(`
    let attributeWrites = 0;
    const controls = Object.fromEntries([
      "model", "effort", "model-brand", "model-label", "effort-label", "settings-label", "model-status"
    ].map(name => {
      const attributes = new Map();
      return ["[data-assist-" + name + "]", {
        dataset: {}, textContent: "", innerHTML: "", disabled: false,
        getAttribute: name => attributes.get(name) ?? null,
        hasAttribute: name => attributes.has(name),
        removeAttribute(name) { attributeWrites++; attributes.delete(name); },
        setAttribute(name, value) { attributeWrites++; attributes.set(name, value); }
      }];
    }));
    controls["[data-assist-model-brand]"].dataset.model = base.model;
    chip.querySelector = selector => controls[selector] || null;
    Object.defineProperty(chip, "innerHTML", {
      get: () => "Mounted composer",
      set: () => { throw new Error("Model changes must not replace the mounted composer"); }
    });
  `);
  return run;
}

test("effort saves update mounted composer controls and repeated explicit selections do not write or repaint", async () => {
  const run = mountedModelSelectionClient();
  await run("loadAssistanceModelOptions()");
  await run('modelChange("effort", "medium")');
  assert.equal(run("getAssistanceModelProfile().reasoningEffort"), "medium");
  assert.equal(run('controls["[data-assist-effort-label]"].textContent'), "Medium");
  assert.equal(run('controls["[data-assist-settings-label]"].textContent'), "User defined");
  assert.equal(run('controls["[data-assist-effort]"].dataset.workbenchTooltip'),
    "GPT-Fixture Default details, Effort Level: Medium, Chat LLM Settings: User Defined");
  assert.equal(run("chat.input"), "Unsent question");
  assert.equal(run("requests.length"), 2);
  run("attributeWrites = 0");
  await run('modelChange("effort", "medium")');
  assert.equal(run("requests.length"), 2);
  assert.equal(run("attributeWrites"), 0);
  assert.equal(run("send.disabled"), false);
});

test("cached selections update mounted controls immediately and confirm saves only after backend success without toasts", async () => {
  const run = mountedModelSelectionClient();
  await run("loadAssistanceModelOptions()");
  run(`
    const originalFetch = fetch;
    let releaseSave;
    fetch = (...args) => new Promise(resolve => {
      releaseSave = async () => resolve(await originalFetch(...args));
    });
    const pendingSave = modelChange("effort", "medium");
  `);
  assert.equal(run('controls["[data-assist-effort-label]"].textContent'), "Medium");
  assert.equal(run('controls["[data-assist-model-status]"].textContent'), "");
  assert.equal(run("chat.modelSelectionSaving"), true);
  assert.equal(run("notifications.length"), 0);
  assert.equal(run("saveUpdates.length"), 0);
  assert.equal(run("getAssistanceModelProfile().reasoningEffort"), "high");
  await run("releaseSave()");
  await run("pendingSave");
  assert.equal(run("getAssistanceModelProfile().reasoningEffort"), "medium");
  assert.equal(run("notifications.length"), 0);
  assert.equal(run("saveUpdates.length"), 1);
  assert.equal(run("saveUpdates[0].key"), "save");
  assert.equal(run("saveUpdates[0].kind"), "success");
  assert.equal(run("saveUpdates[0].tooltip"), "Save Status");
  assert.match(run("saveUpdates[0].text"), /^Saved /);
  await run('modelChange("effort", "medium")');
  assert.equal(run("saveUpdates.length"), 1);
});

test("failed effort saves retain the mounted controls and draft until an explicit successful retry", async () => {
  const run = mountedModelSelectionClient();
  await run("loadAssistanceModelOptions()");
  await run('modelChange("effort", "medium")');
  run('failure = "Synthetic model-save failure"');
  await run('modelChange("effort", "high")');
  assert.equal(run("getAssistanceModelProfile().reasoningEffort"), "medium");
  assert.equal(run("chat.modelSelectionDraft.reasoningEffort"), "high");
  assert.equal(run('controls["[data-assist-model-status]"].textContent'), "Unsaved");
  assert.equal(run("chat.input"), "Unsent question");
  assert.equal(run("send.disabled"), true);
  run("failure = null");
  assert.equal(await run("saveAssistanceModelSelection(chat, chat.modelSelectionDraft)"), true);
  assert.equal(run("getAssistanceModelProfile().reasoningEffort"), "high");
  assert.equal(run("getAssistanceModelProfile().inherited"), true);
  assert.equal(run('controls["[data-assist-settings-label]"].textContent'), "Default");
  assert.equal(run('controls["[data-assist-effort]"].dataset.workbenchTooltip'),
    "GPT-Fixture Default details, Effort Level: High, Chat LLM Settings: Default");
  assert.equal(run("chat.modelSelectionDraft"), undefined);
  assert.equal(run("chat.modelSelectionError"), undefined);
  assert.equal(run("send.disabled"), false);
});

test("restored chat preserves unknown historical attribution and duration without inventing a measured completion time", () => {
  const run = client();
  run(`
    restoreSqlConversations([{
      id: 1, revision: 3, viewKind: "candidate-sources", targetKey: "example", input: "Unsent follow-up",
      messages: [
        { role: "user", requestId: "historical", content: "Earlier question", proposedText: "Earlier wording", status: "accepted" },
        { role: "assistant", requestId: "historical", content: "Earlier answer", suggestedWording: null,
          model: null, reasoningEffort: null, elapsedMilliseconds: null }
      ]
    }]);
    ruleAssistance = ruleAssistanceChats.get(JSON.stringify(["candidate-sources", "example"]));
    getAssistanceModelProfile = () => null;
    getEffectiveHostedRuleId = () => "EXAMPLE-001";
  `);
  assert.equal(run("ruleAssistance.input"), "Unsent follow-up");
  assert.equal(run("ruleAssistance.turns[0].answer.model"), null);
  assert.equal(run("ruleAssistance.turns[0].answer.reasoningEffort"), null);
  assert.equal(run("ruleAssistance.turns[0].duration"), null);
  assert.match(run('renderRuleAssistance({ key: "example" })'), /Completion time unavailable/);
  assert.doesNotMatch(run('renderRuleAssistance({ key: "example" })'), /Completed in 1s/);
  run("ruleAssistance.turns[0].duration = formatElapsedTime(1700)");
  assert.match(run('renderRuleAssistance({ key: "example" })'), /Completed in 2s/);
});

function assistanceClient() {
  const run = client({ AbortController, TextEncoder, crypto: webcrypto, performance, btoa, Buffer,
    setTimeout: () => { throw new Error("Chat configuration must not schedule background refresh"); }
  });
  run(`
    const chip = { innerHTML: "Previous profile", querySelector: () => null };
    const send = { disabled: false, classList: { toggle() {} } };
    const editor = { value: "Saved wording", selectionStart: 2, selectionEnd: 5 };
    const transcript = { scrollTop: 120 };
    document.activeElement = editor;
    elements["assist-sidebar-content"] = { querySelector: selector =>
      selector === ".assist-chat-profile" ? chip : selector === "[data-assist-send]" ? send : null };
    const candidate = { key: "example", hash: "a".repeat(64) };
    const chat = {
      contextKey: "assessment-results:example", viewKind: "assessment-results", candidateKey: candidate.key,
      input: "First question", turns: [], active: null, followOutput: false, scrollTop: transcript.scrollTop,
      conversationId: null, composerRevision: 0, persistence: Promise.resolve(), persistenceError: null
    };
    ruleAssistance = chat;
    ruleAssistanceChats.set(chat.contextKey, chat);
    getRuleAssistanceTarget = () => candidate;
    getAssistanceEditorText = () => editor.value;
    nextRuleAssistanceWaitingPhrase = () => "Waiting";
    syncRuleAssistance = () => syncAssistanceModelProfile();
    state.bundle = { catalog: {
      contentSha256: "b".repeat(64), protectedRulesContentSha256: "c".repeat(64),
      rules: [{ id: "EXAMPLE-001", status: "active" }], protectedRules: [{ id: "PROTECTED-001" }]
    } };
    const runtime = { operationToken: "d".repeat(64), ruleAssistance: {
      model: "grok-fixture-first", reasoningEffort: "medium", authoritySha256: "e".repeat(64),
      catalogSha256: state.bundle.catalog.contentSha256, protectedRulesSha256: state.bundle.catalog.protectedRulesContentSha256
    } };
    globalThis.__HOSTED_RULE_WORKBENCH__ = structuredClone(runtime);
    globalThis.__HOSTED_RULE_WORKBENCH__.ruleAssistance.model = "gpt-fixture-previous";
    const calls = [];
    const operations = [];
    const toasts = [];
    const pending = [];
    let announcePost;
    let posted = new Promise(resolve => { announcePost = resolve; });
    const savedChat = { id: 1, revision: 0, viewKind: chat.viewKind, targetKey: candidate.key, input: "", messages: [] };
    let hasConversation = false;
    let failComposer = false;
    let losePreparation = false;
    let loseDelivery = false;
    let holdClear = false;
    let failClear = false;
    let holdComposer = false;
    let releaseComposer;
    let announceComposer;
    const composerStarted = new Promise(resolve => { announceComposer = resolve; });
    let releaseClear;
    let announceClear;
    const clearingStarted = new Promise(resolve => { announceClear = resolve; });
    confirmSavedChanges = () => {};
    showToast = (message, error = false) => { toasts.push({ message, error }); };
    setSaveIndicator = () => {};
    fetch = async (url, options) => {
      calls.push(url);
      if (url === "/runtime-config") return { ok: true, json: async () => runtimeChatProfiles(structuredClone(runtime)) };
      if (url === "/working-data") {
        const { operation, args } = JSON.parse(Buffer.from(JSON.parse(options.body).payloadBase64, "base64").toString("utf8"));
        operations.push({ operation, args: structuredClone(args) });
        let value;
        if (operation === "save-composer") {
          if (holdComposer) {
            holdComposer = false;
            await new Promise(resolve => { releaseComposer = resolve; announceComposer(); });
          }
          if (failComposer) { failComposer = false; throw new Error("Synthetic composer save failure"); }
          if (args.expectedRevision !== savedChat.revision || args.conversationId !== (hasConversation ? savedChat.id : null)) {
            throw new Error("Stale fixture composer write");
          }
          hasConversation = true;
          savedChat.input = args.input;
          savedChat.revision += 1;
          value = savedChat;
        } else if (operation === "prepare-chat") {
          if (args.conversationId !== savedChat.id || args.composerRevision !== savedChat.revision) {
            throw new Error("Stale fixture chat preparation");
          }
          savedChat.messages.push({ role: "user", content: savedChat.input.trim(), status: "pending",
            requestId: args.requestId, proposedText: args.proposedText });
          savedChat.input = "";
          savedChat.revision += 1;
          value = { conversationId: savedChat.id, composerRevision: savedChat.revision, requestId: args.requestId,
            model: runtime.ruleAssistance.model, reasoningEffort: runtime.ruleAssistance.reasoningEffort };
          if (losePreparation) { losePreparation = false; throw new Error("Synthetic lost preparation response"); }
        } else if (operation === "cancel-chat") {
          const message = savedChat.messages.find(item => item.requestId === args.requestId && item.status === "pending");
          if (message) {
            message.status = "interrupted";
            if (!savedChat.input) savedChat.input = message.content;
            savedChat.revision += 1;
          }
          value = savedChat;
        } else if (operation === "get-chat") value = hasConversation ? savedChat : null;
        else if (operation === "load-workbench") value = { conversations: hasConversation ? [savedChat] : [] };
        else if (operation === "new-chat") {
          if (holdClear) await new Promise(resolve => { releaseClear = resolve; announceClear(); });
          if (failClear) throw new Error("Synthetic clear failure");
          if (args.conversationId !== savedChat.id || args.expectedRevision !== savedChat.revision) throw new Error("Stale fixture New Chat");
          savedChat.id += 1;
          savedChat.revision = 0;
          if (Object.hasOwn(args, "input")) savedChat.input = args.input;
          savedChat.messages = [];
          value = savedChat;
        } else throw new Error("Unexpected working-data operation: " + operation);
        const snapshot = structuredClone(value);
        return { ok: true, json: async () => ({ value: snapshot }) };
      }
      if (url !== "/assist-rule") throw new Error("Unexpected endpoint");
      const request = JSON.parse(Buffer.from(JSON.parse(options.body).payloadBase64, "base64").toString("utf8"));
      return new Promise((resolve, reject) => {
        options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true });
        pending.push({ request, resolve, reject, profile: structuredClone(chat.active.profile) });
        announcePost();
      });
    };
    function waitForPost(operation) {
      return Promise.race([posted, operation.then(() => {
        throw new Error("AI request completed before POST: " + chat.turns.at(-1)?.error?.message);
      })]);
    }
    async function complete(index, model = pending[index].profile.model) {
      const { request, resolve, reject, profile } = pending[index];
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(editor.value))),
        byte => byte.toString(16).padStart(2, "0")).join("");
      savedChat.messages.find(item => item.requestId === request.requestId).status = "accepted";
      savedChat.messages.push({ role: "assistant", content: "Reply " + index, requestId: request.requestId,
        status: "accepted", suggestedWording: null, model, reasoningEffort: profile.reasoningEffort, elapsedMilliseconds: 10 });
      if (loseDelivery) { reject(new Error("Synthetic lost response after SQL acceptance")); return; }
      resolve({ ok: true, json: async () => ({
        schemaVersion: 1, requestId: request.requestId, viewKind: request.viewKind, candidateKey: request.candidateKey,
        authoritySha256: request.authoritySha256, proposedTextSha256: hash,
        catalogSha256: profile.catalogSha256, protectedRulesSha256: profile.protectedRulesSha256,
        model, reasoningEffort: profile.reasoningEffort, elapsedMilliseconds: 10,
        catalogRuleIds: ["EXAMPLE-001", "PROTECTED-001"], message: "Reply " + index, suggestedWording: null
      }) });
    }
  `);
  run(`llmBrandMap = validateLlmBrandMap(${JSON.stringify(llmBrands)})`);
  return run;
}

test("each AI question pulls fresh settings before POST and keeps its profile and history through later changes", async () => {
  const run = assistanceClient();
  run("const first = sendRuleAssistance()");
  await run("waitForPost(first)");
  assert.equal(run('calls.join(",")'), "/working-data,/runtime-config,/working-data,/assist-rule");
  assert.match(run("chip.innerHTML"), /#llm-grok[\s\S]*Grok Fixture First[\s\S]*Medium/);
  run('runtime.ruleAssistance.model = "gemini-fixture-next"; runtime.ruleAssistance.reasoningEffort = "high"');
  await run("loadWorkbenchRuntimeConfig()");
  assert.match(run("chip.innerHTML"), /#llm-grok[\s\S]*Grok Fixture First[\s\S]*Medium/);
  assert.equal(run("editor.value"), "Saved wording");
  assert.equal(run("document.activeElement === editor && editor.selectionStart === 2 && editor.selectionEnd === 5"), true);
  assert.equal(run("transcript.scrollTop"), 120);
  await run("complete(0)");
  await run("first");
  assert.equal(run("chat.turns[0].answer.model"), "grok-fixture-first");
  run(`
    chat.input = "Second question";
    posted = new Promise(resolve => { announcePost = resolve; });
    const second = sendRuleAssistance();
  `);
  await run("waitForPost(second)");
  assert.match(run("chip.innerHTML"), /#llm-gemini[\s\S]*Gemini Fixture Next[\s\S]*High/);
  assert.equal(run('calls.slice(-3).join(",")'), "/runtime-config,/working-data,/assist-rule");
  assert.equal(run('pending[1].request.messages.map(message => message.content).join("|")'), "First question|Reply 0|Second question");
  await run("complete(1)");
  await run("second");
  assert.equal(run("chat.turns[0].answer.model"), "grok-fixture-first");
  assert.equal(run("chat.turns[1].answer.model"), "gemini-fixture-next");
});

test("an invalid freshly pulled effort blocks the AI request and preserves submitted input", async () => {
  const run = assistanceClient();
  run('runtime.ruleAssistance.reasoningEffort = ""');
  await run("sendRuleAssistance()");
  assert.equal(run('calls.join(",")'), "/working-data,/runtime-config,/working-data");
  assert.equal(run("chat.input"), "First question");
  assert.equal(run("chat.active"), null);
  assert.equal(run("chat.turns[0].failed"), true);
  assert.equal(run("chat.turns[0].error.message"), "Rule assistance runtime configuration is unavailable.");
  assert.equal(run("editor.value"), "Saved wording");
});

test("a model change after preparation cannot replace the originating request assignment", async () => {
  const run = assistanceClient();
  run("const request = sendRuleAssistance()");
  await run("waitForPost(request)");
  run('runtime.ruleAssistance.model = "gemini-fixture-next"');
  await run("complete(0)");
  await run("request");
  assert.equal(run("chat.turns[0].answer.model"), "grok-fixture-first");
  assert.equal(run("chat.turns[0].failed"), false);
});

test("cancellation retains request ownership until SQL completion and preserves a newer composer", async () => {
  const run = assistanceClient();
  run("const request = sendRuleAssistance()");
  await run("waitForPost(request)");
  await run('chat.input = "Keep my newer input"; persistChatComposer(chat)');
  run("cancelRuleAssistance()");
  assert.equal(run("chat.active !== null"), true);
  await run("request");
  assert.equal(run("chat.active"), null);
  assert.equal(run("chat.input"), "Keep my newer input");
  assert.equal(run("savedChat.input"), "Keep my newer input");
  assert.equal(run("savedChat.messages[0].status"), "interrupted");
  assert.equal(run("editor.value"), "Saved wording");
});

test("lost HTTP delivery restores the exact accepted SQL answer without replaying or replacing newer input", async () => {
  const run = assistanceClient();
  run("loseDelivery = true; const request = sendRuleAssistance()");
  await run("waitForPost(request)");
  await run('chat.input = "A newer question"; persistChatComposer(chat)');
  await run("complete(0); request");
  assert.equal(run("chat.turns[0].answer.message"), "Reply 0");
  assert.equal(run("chat.turns[0].failed"), false);
  assert.equal(run("chat.turns[0].error"), null);
  assert.equal(run("chat.input"), "A newer question");
  assert.equal(run("savedChat.input"), "A newer question");
  assert.equal(run('calls.filter(url => url === "/assist-rule").length'), 1);
});

test("uncertain preparation interrupts only its own SQL request and restores submitted input", async () => {
  const run = assistanceClient();
  run("losePreparation = true");
  await run("sendRuleAssistance()");
  assert.equal(run("savedChat.messages[0].status"), "interrupted");
  assert.equal(run("savedChat.input"), "First question");
  assert.equal(run("chat.input"), "First question");
  assert.equal(run("chat.active"), null);
  assert.equal(run('calls.includes("/assist-rule")'), false);
});

test("an explicit retry after a composer save failure reconciles SQL revision without discarding input", async () => {
  const run = assistanceClient();
  run("failComposer = true");
  await run("sendRuleAssistance()");
  assert.equal(run("chat.input"), "First question");
  assert.equal(run("chat.persistenceError !== null"), true);
  run("const retry = sendRuleAssistance()");
  await run("waitForPost(retry)");
  await run("complete(0); retry");
  assert.equal(run("chat.persistenceError"), null);
  assert.equal(run("chat.turns.at(-1).answer.message"), "Reply 0");
  assert.equal(run("savedChat.messages.length"), 2);
});

test("New Chat serializes conversation replacement before a newer composer save without replacing editor buffers", async () => {
  const run = assistanceClient();
  run("const first = sendRuleAssistance()");
  await run("waitForPost(first)");
  await run("complete(0); first");
  run(`
    chat.input = "Keep this unsent question";
    holdClear = true;
    operations.length = 0;
    toasts.length = 0;
    const clearing = startNewRuleAssistanceChat(chat);
  `);
  await run("clearingStarted");
  assert.equal(run("chat.turns.length"), 1);
  assert.equal(run("toasts.length"), 0);
  assert.equal(run("operations.length"), 1);
  assert.equal(run("operations[0].operation"), "new-chat");
  assert.equal(run("operations[0].args.input"), "Keep this unsent question");
  run('chat.input = "Newer input during New Chat"; const savedInput = persistChatComposer(chat); releaseClear()');
  await run("Promise.all([clearing, savedInput])");
  assert.equal(run("chat.conversationId"), 2);
  assert.equal(run("savedChat.id"), 2);
  assert.equal(run("chat.turns.length"), 0);
  assert.equal(run("savedChat.messages.length"), 0);
  assert.equal(run("savedChat.input"), "Newer input during New Chat");
  assert.equal(run('toasts.filter(item => item.message === "New chat started." && !item.error).length'), 1);
  assert.equal(run("editor.value"), "Saved wording");
  assert.equal(run("document.activeElement === editor && editor.selectionStart === 2 && editor.selectionEnd === 5"), true);
});

test("New Chat failure preserves history and unsent input without a success toast", async () => {
  const run = assistanceClient();
  run("const first = sendRuleAssistance()");
  await run("waitForPost(first)");
  await run("complete(0); first");
  run('chat.input = "Keep my unsent question"; failClear = true; toasts.length = 0');
  await run("startNewRuleAssistanceChat(chat)");
  assert.equal(run("chat.turns[0].answer.message"), "Reply 0");
  assert.equal(run("savedChat.messages.length"), 2);
  assert.equal(run("chat.input"), "Keep my unsent question");
  assert.equal(run("chat.conversationId"), 1);
  assert.equal(run("chat.clearing"), false);
  assert.equal(run("toasts.length"), 1);
  assert.equal(run("toasts[0].error"), true);
  assert.match(run("toasts[0].message"), /Chat was not cleared/);
  run("failClear = false; operations.length = 0; toasts.length = 0");
  await run("startNewRuleAssistanceChat(chat)");
  assert.equal(run('operations.map(item => item.operation).join("|")'), "get-chat|new-chat");
  assert.equal(run("chat.turns.length"), 0);
  assert.equal(run("chat.persistenceError"), null);
  assert.equal(run("savedChat.input"), "Keep my unsent question");
  assert.equal(run("toasts[0].message"), "New chat started.");
  assert.equal(run("toasts[0].error"), false);
});

test("composer input coalesces queued keystrokes while preserving the in-flight save and latest draft", async () => {
  const run = assistanceClient();
  run("holdComposer = true; const firstSave = persistChatComposer(chat, chat.input, true)");
  await run("composerStarted");
  run(`
    chat.input = "N"; persistChatComposer(chat, chat.input, true);
    chat.input = "Ne"; persistChatComposer(chat, chat.input, true);
    chat.input = "Newest input"; const latestSave = persistChatComposer(chat, chat.input, true);
  `);
  assert.equal(run("operations.length"), 1);
  run("releaseComposer()");
  await run("Promise.all([firstSave, latestSave])");
  assert.equal(run("operations.length"), 2);
  assert.equal(run("operations[0].args.input"), "First question");
  assert.equal(run("operations[1].args.input"), "Newest input");
  assert.equal(run("savedChat.input"), "Newest input");
  assert.equal(run("chat.composerRevision"), 2);
});

test("an explicit composer save remains a barrier between coalesced typing edits", async () => {
  const run = assistanceClient();
  run(`
    chat.input = "Typing"; const typed = persistChatComposer(chat, chat.input, true);
    const submitted = persistChatComposer(chat, "Submitted question");
    chat.input = "Newer typing"; const newer = persistChatComposer(chat, chat.input, true);
  `);
  await run("Promise.all([typed, submitted, newer])");
  assert.equal(run('operations.map(item => item.args.input).join("|")'), "Typing|Submitted question|Newer typing");
  assert.equal(run("savedChat.input"), "Newer typing");
});

test("an older runtime fetch cannot replace a newer configuration and invalid metadata preserves it", async () => {
  const run = client();
  run(`
    const pending = [];
    fetch = () => new Promise(resolve => pending.push(resolve));
    const oldConfig = { operationToken: "a".repeat(64), ruleAssistance: { model: "gpt-fixture-old", reasoningEffort: "high" } };
    const newConfig = { operationToken: "a".repeat(64), ruleAssistance: { model: "grok-fixture-new", reasoningEffort: "medium" } };
    const older = loadWorkbenchRuntimeConfig();
    const newer = loadWorkbenchRuntimeConfig();
    pending[1]({ ok: true, json: async () => newConfig });
  `);
  await run("newer");
  run("pending[0]({ ok: true, json: async () => oldConfig })");
  await run("older");
  assert.equal(run("globalThis.__HOSTED_RULE_WORKBENCH__.ruleAssistance.model"), "grok-fixture-new");
  run("fetch = async () => ({ ok: true, json: async () => ({ operationToken: 'invalid' }) })");
  await assert.rejects(run("loadWorkbenchRuntimeConfig()"), /runtime configuration is invalid/);
  assert.equal(run("globalThis.__HOSTED_RULE_WORKBENCH__.ruleAssistance.model"), "grok-fixture-new");
});

test("relationship replies may use a newly configured model but retain request and attribution validation", () => {
  const run = client();
  run(`
    const runtime = { model: "gpt-fixture-old", reasoningEffort: "high", authoritySha256: "a".repeat(64) };
    const request = { requestId: "fixture-request", candidateKey: "fixture-candidate", snapshotKey: "b".repeat(64) };
    const result = {
      schemaVersion: 1, ...request, authoritySha256: runtime.authoritySha256, inputSha256: "c".repeat(64),
      changedRuleIds: ["EXAMPLE-001"], removedRuleIds: [], effectiveRuleIds: ["EXAMPLE-001", "EXAMPLE-002"],
      comparisonRules: [], findings: [], elapsedMilliseconds: 10, model: "grok-fixture-new", reasoningEffort: "medium"
    };
  `);
  assert.equal(run("isRelationshipReviewResponse(result, request, runtime)"), true);
  assert.equal(run("isRelationshipReviewResponse({ ...result, requestId: 'another-request' }, request, runtime)"), false);
  assert.equal(run("isRelationshipReviewResponse({ ...result, model: '' }, request, runtime)"), false);
  assert.equal(run("isRelationshipReviewResponse({ ...result, reasoningEffort: null }, request, runtime)"), false);
});
