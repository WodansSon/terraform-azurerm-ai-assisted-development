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
    structuredClone,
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

test("startup reaches SQL initialization without requiring display artifacts or initialized chat metadata", async () => {
  const requests = [];
  const run = client({
    TextEncoder, btoa,
    fetch: async (url, options) => {
      requests.push(url);
      if (url === "assistance-waiting-phrases.json") return { ok: true, json: async () => [] };
      if (url === "/runtime-config") return { ok: true, json: async () => ({
        operationToken: "b".repeat(64), workingDataInitialized: false, ruleAssistance: null, relationshipReview: null
      }) };
      if (url === "/working-data") {
        assert.equal(options.headers["X-Workbench-Operation-Token"], "b".repeat(64));
        const request = JSON.parse(Buffer.from(JSON.parse(options.body).payloadBase64, "base64").toString("utf8"));
        assert.equal(request.operation, "load-workbench");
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
    renderFatalError = error => { failedLoad = error; };
  `);
  await run("loadBundle()");
  assert.equal(run("failedLoad.code"), "not-initialized");
  assert.equal(run("failedLoad.message"), "Explicit SQL initialization is required");
  assert.deepEqual(requests, ["assistance-waiting-phrases.json", "/runtime-config", "/working-data"]);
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
  assert.equal(run("getRuleIssueState(issue, projection).status"), "needs-review");
  run('isRuleIssueRecommendationStaged = () => true; projection.rules.set("A", issue.rules[0])');
  assert.equal(run("getRuleIssueState(issue, projection).status"), "unresolved");
  run(`
    projection.rules.delete("A");
    getRelationshipPairReview = () => ({ covered: true, findings: [{ relationship: "assessment-overlaps-hosted" }] });
  `);
  assert.equal(run("getRuleIssueState(issue, projection).status"), "unresolved");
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
    const pending = [];
    let announcePost;
    let posted = new Promise(resolve => { announcePost = resolve; });
    const savedChat = { id: 1, revision: 0, viewKind: chat.viewKind, targetKey: candidate.key, input: "", messages: [] };
    let hasConversation = false;
    let failComposer = false;
    let losePreparation = false;
    let loseDelivery = false;
    let holdClear = false;
    let releaseClear;
    let announceClear;
    const clearingStarted = new Promise(resolve => { announceClear = resolve; });
    confirmSavedChanges = () => {};
    showToast = () => {};
    setSaveIndicator = () => {};
    fetch = async (url, options) => {
      calls.push(url);
      if (url === "/runtime-config") return { ok: true, json: async () => runtimeChatProfiles(structuredClone(runtime)) };
      if (url === "/working-data") {
        const { operation, args } = JSON.parse(Buffer.from(JSON.parse(options.body).payloadBase64, "base64").toString("utf8"));
        let value;
        if (operation === "save-composer") {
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
        } else if (operation === "load-workbench") value = { conversations: hasConversation ? [savedChat] : [] };
        else if (operation === "new-chat") {
          if (holdClear) await new Promise(resolve => { releaseClear = resolve; announceClear(); });
          if (args.conversationId !== savedChat.id || args.expectedRevision !== savedChat.revision) throw new Error("Stale fixture New Chat");
          savedChat.id += 1;
          savedChat.revision = 0;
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
    document.querySelector = () => null;
    let confirmClear;
    openWorkbenchDialog = options => { confirmClear = options.actions.find(action => action.onConfirm).onConfirm; return null; };
    chat.input = "Keep this unsent question";
    holdClear = true;
    openNewRuleAssistanceDialog(chat, {}, { title: "New Chat", message: "Clear this conversation" });
    const clearing = confirmClear();
  `);
  await run("clearingStarted");
  run('chat.input = "Newer input during New Chat"; const savedInput = persistChatComposer(chat); releaseClear()');
  await run("Promise.all([clearing, savedInput])");
  assert.equal(run("chat.conversationId"), 2);
  assert.equal(run("savedChat.id"), 2);
  assert.equal(run("chat.turns.length"), 0);
  assert.equal(run("savedChat.messages.length"), 0);
  assert.equal(run("savedChat.input"), "Newer input during New Chat");
  assert.equal(run("editor.value"), "Saved wording");
  assert.equal(run("document.activeElement === editor && editor.selectionStart === 2 && editor.selectionEnd === 5"), true);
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
