import test from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, delimiter } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { createContext, runInContext } from "node:vm";
import { SqliteWorkingStore } from "../internal/workbench/SqliteWorkingStore.mjs";

const firstKey = "maintainer:example-source-a:example";
const secondKey = "maintainer:example-source-b:example";
const firstId = "EXAMPLE-RULE-001";
const secondId = "EXAMPLE-RULE-002";
const relatedId = "EXAMPLE-RULE-003";
const protectedId = "EXAMPLE-PROTECTED-001";
const catalogSha256 = "a".repeat(64);
const protectedRulesSha256 = "b".repeat(64);
const authoritySha256 = "c".repeat(64);
const currentContext = { catalogSha256, protectedRulesSha256, authoritySha256 };
const maintainerIdentity = { status: "validated", isCodeOwner: true, login: "fixture-maintainer" };
const catalogContext = {
  catalogSha256, protectedRulesSha256,
  rules: [
    { id: relatedId, status: "active", text: "Preserve separately scoped guidance." },
    { id: protectedId, status: "protected", text: "Only maintainers approve rule changes." }
  ]
};

function workingData() {
  const data = {
    sourceFiles: ["a", "b"].map((suffix, index) => ({
      sourceDefinitionId: "maintainer-proposals", sourceId: `example-source-${suffix}`,
      contentSha256: String(index + 1).repeat(64)
    })),
    rules: [[firstKey, firstId], [secondKey, secondId]].map(([candidateKey, ruleId], index) => ({
      candidateKey, ruleId, catalogState: "unmapped", category: "implementation", guardedTokenDelta: 12 + index,
      sourceDefinitionId: "maintainer-proposals", sourceId: `example-source-${index === 0 ? "a" : "b"}`,
      assessment: {
        id: "example", title: `Scoped proposal ${index + 1}`,
        sourceMeaning: `Preserve the scope of proposal ${index + 1}.`,
        impactDescription: "Keeps guidance within its supported scope.",
        hostedApplicable: true, applicabilityRationale: "The supported scope applies to Hosted reviews.",
        selectionFactors: {
          severity: 5, frequency: 3, breadth: 2, hostedDetectability: 4, evidenceStrength: 5, falsePositiveRisk: 0, redundancy: 1
        },
        selectionRationale: "Preserve this independently enforceable meaning.",
        confidence: { level: "medium", rationale: "The local evidence supports the meaning.", uncertainties: ["Broader cases were not assessed."] },
        affectedSurfaces: ["implementation", "review-skill"],
        existingCoverage: { score: 1, rationale: "Related guidance covers a different scope." },
        relatedHostedCoverage: [{
          hostedRuleId: relatedId, relationship: "related", rationale: "The related rule has a distinct supported scope.",
          suggestedConsolidatedText: "Keep both supported scopes explicit."
        }],
        evaluatedAt: "2026-01-01T00:00:00Z", evaluator: "fixture-assessor"
      },
      baseline: {
        sourceHash: String(index + 1).repeat(64), catalogContentSha256: catalogSha256,
        action: "add", proposedText: `Preserve the scope of proposal ${index + 1}.`, rationale: "",
        retireHostedRuleIds: [], implementationModels: ["legacy", "typed"]
      }
    })),
    catalogRuleStates: [{ id: relatedId, status: "active" }, { id: protectedId, status: "protected" }],
    issueIds: ["example-overlap"],
    modelProfiles: {
      default: { model: "gpt-fixture-chat", reasoningEffort: "high" },
      ruleEvaluation: { model: "claude-fixture-check", reasoningEffort: "high" }
    },
    catalogSha256, protectedRulesSha256,
    generatedAt: "2026-01-01T00:00:00Z", issuesGeneratedAt: "2026-01-01T00:01:00Z"
  };
  data.issueSourceFiles = structuredClone(data.sourceFiles);
  for (const rule of data.rules) {
    rule.source = {
      lane: "maintainer", id: rule.sourceId, title: rule.assessment.title, location: "proposals/example.md",
      text: rule.assessment.sourceMeaning, contentSha256: rule.baseline.sourceHash,
      provenance: "local-safeguard", transition: "current"
    };
    rule.reviewState = "recommended";
    rule.catalogMapping = { state: "unmapped", hostedRuleId: null };
    rule.recommendation = {
      action: rule.baseline.action, hostedId: rule.ruleId, idState: "tentative", targetHostedId: null,
      ruleText: rule.baseline.proposedText, category: rule.category, placement: "Supported Scope",
      rationale: "Preserve the independently assessed meaning.", needsReview: false, guardedTokenDelta: rule.guardedTokenDelta,
      relatedHostedCoverage: structuredClone(rule.assessment.relatedHostedCoverage), retireHostedRuleIds: [],
      provenance: ["local-safeguard"], evidenceIds: ["example-evidence"], implementationModels: ["typed"],
      sourceRelationships: [{
        sourceDefinitionId: rule.sourceDefinitionId, sourceId: rule.sourceId,
        relationshipKind: "supports", rationale: "This source supports the recommendation."
      }]
    };
    const assessment = structuredClone(rule.assessment);
    assessment.title = `Original passage for ${rule.sourceId}`;
    rule.members = [{
      source: structuredClone(rule.source), assessment,
      meaningCoverageRationale: "The recommendation preserves this source meaning.",
      catalogMapping: structuredClone(rule.catalogMapping)
    }];
  }
  data.issues = [{
    id: "example-overlap", classification: "overlap", label: "Overlapping Guidance", title: "Preserve Both Scopes",
    bannerTitle: "Review the overlap", bannerMessage: "Confirm that both supported scopes are retained.", blocking: false,
    ruleIds: [firstId, relatedId], protectedRuleIds: [], candidateKeys: [firstKey],
    rules: [
      { id: firstId, status: "proposed", disposition: "promote", text: data.rules[0].baseline.proposedText, candidateKeys: [firstKey] },
      { id: relatedId, status: "active", disposition: "keep", text: catalogContext.rules[0].text, candidateKeys: [] }
    ],
    relationships: [{
      sourceRuleId: firstId, relatedRuleId: relatedId, relationship: "partial-overlap", kind: "overlap",
      rationale: "The two passages share a narrow scope.", candidateKey: firstKey
    }],
    assessmentSummary: "The source evidence supports two independently scoped meanings.",
    wording: {
      status: "selected", label: "Suggested Consolidated Wording", presentation: "member",
      text: "Preserve both independent scopes.", sourceRuleId: firstId
    },
    recommendedMaintainerAction: {
      summary: "Review the scoped recommendation without automatically applying it.",
      operations: [{ candidateKey: firstKey, ruleId: firstId, action: "add", proposedText: data.rules[0].baseline.proposedText, retireHostedRuleIds: [] }]
    }
  }];
  return data;
}

function fixture(t, data = workingData()) {
  const root = mkdtempSync(join(tmpdir(), "hosted-new-sql-test-"));
  const path = join(root, "workbench.sqlite");
  let store = new SqliteWorkingStore(path, { initialize: true });
  t.after(() => {
    store.close();
    rmSync(root, { recursive: true, force: true });
  });
  if (data !== null) store.initializeWorkingData(data);
  return {
    path,
    get store() { return store; },
    reopen() {
      store.close();
      store = new SqliteWorkingStore(path);
      store.recoverInterruptedRequests();
    }
  };
}

test("production-sized startup loading preserves current work and measures SQL transport", t => {
  const data = workingData();
  const passage = "Synthetic source passage for startup performance measurements. ".repeat(220);
  for (let index = 0; index < 182; index++) {
    const rule = structuredClone(data.rules[0]);
    const sourceId = `startup-source-${index}`;
    rule.sourceId = sourceId;
    rule.candidateKey = `maintainer:${sourceId}:example`;
    rule.ruleId = `EXAMPLE-PERF-${String(index + 1).padStart(3, "0")}`;
    rule.source.id = sourceId;
    rule.source.text = passage;
    rule.recommendation.hostedId = rule.ruleId;
    rule.recommendation.sourceRelationships[0].sourceId = sourceId;
    rule.members[0].source.id = sourceId;
    rule.members[0].source.text = passage;
    data.sourceFiles.push({ sourceDefinitionId: rule.sourceDefinitionId, sourceId, contentSha256: rule.baseline.sourceHash });
    data.rules.push(rule);
  }
  data.issueSourceFiles = structuredClone(data.sourceFiles);
  const f = fixture(t, data);
  f.store.saveWording(firstKey, 0, "Preserve this saved synthetic wording.");
  f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: null, expectedRevision: 0,
    input: "Preserve this synthetic unsent question."
  });
  const started = performance.now();
  const working = f.store.loadWorkingData();
  const sqlMilliseconds = performance.now() - started;
  assert.equal(working.displayEvidence.candidates.length, 184);
  assert.ok(JSON.stringify(working.displayEvidence).length >= 4_000_000);
  assert.equal(working.decisions.find(decision => decision.candidateKey === firstKey).proposedText,
    "Preserve this saved synthetic wording.");
  assert.equal(working.conversations[0].input, "Preserve this synthetic unsent question.");
  const transportStarted = performance.now();
  const loaded = spawnSync(process.execPath, [
    fileURLToPath(new URL("../internal/workbench/Invoke-WorkingStore.mjs", import.meta.url)), f.path
  ], {
    input: JSON.stringify({ operation: "load", args: {}, context: currentContext }),
    encoding: "utf8", maxBuffer: 32 * 1024 * 1024
  });
  const transportMilliseconds = performance.now() - transportStarted;
  assert.equal(loaded.status, 0, loaded.stderr);
  assert.deepEqual(JSON.parse(loaded.stdout).value, working);
  f.store.saveWording(secondKey, 0, "A later read must observe this saved change.");
  assert.equal(f.store.loadWorkingData().decisions.find(decision => decision.candidateKey === secondKey).proposedText,
    "A later read must observe this saved change.");
  t.diagnostic(`Production-sized startup: SQL ${Math.round(sqlMilliseconds)} ms; Node transport ${Math.round(transportMilliseconds)} ms`);
});

test("browser recovery accepts the actual sparse frontend save shape without inventing edits on untouched candidates", t => {
  const inputs = displayInputs();
  const context = createContext({
    structuredClone, display: inputs.display,
    document: { addEventListener() {} }, window: { matchMedia: () => ({ matches: false }) },
    navigator: { userAgent: "Desktop" }
  });
  runInContext(readFileSync(new URL("../../NewWorkbench/app.js", import.meta.url), "utf8"), context);
  runInContext(`
    state.bundle = display;
    state.session = createSession("current", display);
    state.assessedCandidates = normalizeDisplayCandidates(display);
    persistSession = () => Promise.resolve();
    renderBulkActions = () => {};
    renderDecisionOutputs = () => {};
    const candidate = state.assessedCandidates[0];
    saveDecision(candidate, { ...getDecision(candidate), action: "add", rationale: "Keep this explicit decision.", ...createPlanMembership("manual") });
  `, context);
  const session = JSON.parse(runInContext("JSON.stringify(state.session)", context));
  assert.equal(Object.hasOwn(session.decisions[firstKey], "hasSavedEdits"), false);
  const f = fixture(t, null);
  f.store.initializeFromDisplay({
    ...inputs, modelProfiles: workingData().modelProfiles, identity: maintainerIdentity,
    browserWork: { session, conversations: [] }
  });
  assert.equal(f.store.getDecision(firstKey).rationale, "Keep this explicit decision.");
  assert.equal(f.store.getDecision(firstKey).hasSavedEdits, true);
  assert.equal(f.store.getDecision(secondKey).hasSavedEdits, false);
  assert.equal(Object.hasOwn(session.decisions[firstKey], "hasSavedEdits"), false);
});

test("prepared chats capture one saved conversation and assignment while preserving newer input and other view histories", t => {
  const f = fixture(t);
  const viewKind = "candidate-sources";
  const composer = f.store.saveComposer({ viewKind, targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "Explain this scope." });
  const request = {
    viewKind, targetKey: firstKey, conversationId: composer.id, composerRevision: composer.revision,
    sourceHash: f.store.getDecision(firstKey).sourceHash, proposedText: "Current wording.",
    requestId: randomUUID(), messages: [{ role: "user", content: composer.input }]
  };
  assert.throws(() => f.store.prepareChatRequest({ ...request, messages: [{ role: "user", content: "Not the saved input." }] }), { code: "conflict" });
  assert.deepEqual(f.store.getConversation(viewKind, firstKey), composer);
  const captured = f.store.prepareChatRequest(request);
  assert.equal(captured.model, workingData().modelProfiles.default.model);
  const newer = f.store.saveComposer({
    viewKind, targetKey: firstKey, conversationId: composer.id,
    expectedRevision: captured.composerRevision, input: "Preserve my next question."
  });
  const configuration = f.store.getModelConfiguration();
  f.store.saveModelConfiguration(configuration.revision, {
    ...configuration.profiles, default: { model: "gpt-fixture-next", reasoningEffort: "low" }
  });
  f.store.acceptChatAnswer({ ...captured, message: "Keep the scope explicit.", suggestedWording: null, elapsedMilliseconds: 1700 });
  const other = f.store.saveComposer({
    viewKind: "assessment-results", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "Explain the original assessment."
  });
  f.store.resetCandidate(firstKey, f.store.getDecision(firstKey).revision);
  f.reopen();
  const saved = f.store.getConversation(viewKind, firstKey);
  assert.equal(saved.input, newer.input);
  assert.equal(saved.messages[1].model, captured.model);
  assert.equal(saved.messages.length, 2);
  assert.deepEqual(f.store.getConversation("assessment-results", firstKey), other);
  const cleared = f.store.clearConversation(viewKind, firstKey, saved.revision, saved.id);
  assert.equal(cleared.input, newer.input);
  assert.deepEqual(cleared.messages, []);
  assert.notEqual(cleared.id, saved.id);
  assert.deepEqual(f.store.getConversation("assessment-results", firstKey), other);
  assert.throws(() => f.store.acceptChatAnswer({
    ...captured, message: "Late answer.", suggestedWording: null, elapsedMilliseconds: 1700
  }), { code: "conflict" });
});

test("runtime settlement interrupts only its own pending request and cannot change an accepted answer", t => {
  const f = fixture(t);
  const composer = f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "Keep this question."
  });
  const pending = f.store.beginChatRequest(composer.id, composer.revision, randomUUID(), "Saved wording.");
  const args = { kind: "chat", viewKind: "candidate-sources", targetKey: firstKey, conversationId: composer.id };
  assert.equal(invokeBridge(f.path, "settle-request", { ...args, targetKey: secondKey, requestId: pending.requestId }, {}).value.owned, false);
  assert.equal(invokeBridge(f.path, "settle-request", { ...args, requestId: randomUUID() }, {}).ok, true);
  assert.equal(f.store.getConversation("candidate-sources", firstKey).messages[0].status, "pending");
  assert.equal(invokeBridge(f.path, "settle-request", { ...args, requestId: pending.requestId }, {}).ok, true);
  const interrupted = f.store.getConversation("candidate-sources", firstKey);
  assert.equal(interrupted.messages[0].status, "interrupted");
  assert.equal(interrupted.input, composer.input);
  const second = f.store.beginChatRequest(interrupted.id, interrupted.revision, randomUUID(), "Saved wording.");
  f.store.acceptChatAnswer({ ...second, message: "Saved answer.", suggestedWording: null, elapsedMilliseconds: 10 });
  const accepted = f.store.getConversation("candidate-sources", firstKey);
  assert.equal(invokeBridge(f.path, "settle-request", { ...args, requestId: second.requestId }, {}).ok, true);
  assert.deepEqual(f.store.getConversation("candidate-sources", firstKey), accepted);
});

test("settlement rejects unknown ownership without requiring an initialized working set", t => {
  const f = fixture(t, null);
  const requestId = randomUUID();
  assert.deepEqual(f.store.settleRequest({
    kind: "chat", conversationId: 1, viewKind: "candidate-sources", targetKey: "unknown", requestId
  }), { settled: true, owned: false });
  assert.deepEqual(f.store.settleRequest({ kind: "check", candidateKey: "unknown", requestId }), { settled: true, owned: false });
  assert.throws(() => f.store.loadWorkingData(), { code: "not-initialized" });
});

function decisionClient(t) {
  const inputs = displayInputs();
  const f = fixture(t, null);
  f.store.initializeFromDisplay({ ...inputs, modelProfiles: workingData().modelProfiles });
  const load = () => ({ ...f.store.loadWorkingData(), display: inputs.display });
  const control = { beforeSave: async () => {}, invalidHydration: false };
  const context = createContext({
    structuredClone, working: load(),
    document: { addEventListener() {} }, window: { matchMedia: () => ({ matches: false }) },
    navigator: { userAgent: "Desktop" },
    save: async (operation, args) => {
      await control.beforeSave();
      const response = invokeBridge(f.path, operation, JSON.parse(JSON.stringify(args)));
      if (!response.ok) throw Object.assign(new Error(response.error.message), { code: response.error.code });
      return { result: response.value, working: control.invalidHydration ? {} : load() };
    }
  });
  runInContext(readFileSync(new URL("../../NewWorkbench/app.js", import.meta.url), "utf8"), context);
  const run = code => runInContext(code, context);
  run(`
    state.bundle = working.display;
    sqlWorkingData = working;
    state.session = sessionFromSql(working);
    state.assessedCandidates = normalizeDisplayCandidates(working.display);
    requestWorkingData = save;
    confirmSavedChanges = () => {};
    renderBulkActions = renderDecisionOutputs = renderCapacity = renderPreview = () => {};
    showToast = setSaveIndicator = () => {};
    const first = state.assessedCandidates[0];
    const second = state.assessedCandidates[1];
  `);
  return { f, run, control };
}

test("queued decision saves retain newer edits on the same and other candidates while advancing SQL revisions", async t => {
  const { f, run, control } = decisionClient(t);
  let release;
  let announce;
  const started = new Promise(resolve => { announce = resolve; });
  control.beforeSave = async () => {
    control.beforeSave = async () => {};
    await new Promise(resolve => { release = resolve; announce(); });
  };
  run('saveDecision(first, { ...getDecision(first), rationale: "First saved intent." })');
  await started;
  run(`
    saveDecision(first, { ...getDecision(first), rationale: "Newer same-rule intent." });
    saveDecision(second, { ...getDecision(second), rationale: "Independent rule intent." });
  `);
  release();
  await run("persistencePromise");
  assert.equal(run("getDecision(first).rationale"), "Newer same-rule intent.");
  assert.equal(run("getDecision(second).rationale"), "Independent rule intent.");
  assert.equal(f.store.getDecision(firstKey).rationale, "Newer same-rule intent.");
  assert.equal(f.store.getDecision(secondKey).rationale, "Independent rule intent.");
  assert.equal(f.store.getDecision(firstKey).revision, 2);
  assert.equal(run("hasUnconfirmedWorkingEdits()"), false);
});

test("wording queued behind another candidate save preserves both edits without treating its SQL confirmation as a stale draft", async t => {
  const { f, run, control } = decisionClient(t);
  let release;
  let announce;
  const started = new Promise(resolve => { announce = resolve; });
  control.beforeSave = async () => {
    control.beforeSave = async () => {};
    await new Promise(resolve => { release = resolve; announce(); });
  };
  run('saveDecision(second, { ...getDecision(second), rationale: "Keep the unrelated decision." })');
  await started;
  run('elements["assessment-panel"] = { querySelector: () => null }');
  const saving = run('persistProposedRuleText(first, "Keep this independently edited wording.")');
  release();
  assert.equal(await saving, true);
  assert.equal(run("getDecision(first).proposedText"), "Keep this independently edited wording.");
  assert.equal(f.store.getDecision(firstKey).proposedText, "Keep this independently edited wording.");
  assert.equal(f.store.getDecision(secondKey).rationale, "Keep the unrelated decision.");
  assert.equal(run("hasUnconfirmedWorkingEdits()"), false);
});

test("a successful SQL write with invalid hydration blocks retries without replacing confirmed state or attempted edits", async t => {
  const { f, run, control } = decisionClient(t);
  control.invalidHydration = true;
  run('saveDecision(first, { ...getDecision(first), rationale: "Preserve my attempted save." })');
  await assert.rejects(run("persistencePromise"), /incomplete/);
  assert.equal(f.store.getDecision(firstKey).rationale, "Preserve my attempted save.");
  assert.equal(run("getDecision(first).rationale"), "Preserve my attempted save.");
  assert.equal(run("sqlWorkingData.decisions[0].revision"), 0);
  assert.equal(run("workingSaveOutcomeUnknown"), true);
  run('saveDecision(first, { ...getDecision(first), rationale: "Keep my newer unsaved edit." })');
  await assert.rejects(run("persistencePromise"), /outcome is unknown/);
  assert.equal(f.store.getDecision(firstKey).revision, 1);
  assert.equal(run("getDecision(first).rationale"), "Keep my newer unsaved edit.");
});

function displayInputs(data = workingData()) {
  return {
    display: {
      $schema: "workbench-display-v4.schema.json", schemaVersion: 4, kind: "hosted-rule-workbench-display",
      generatedAt: data.generatedAt, readOnly: true, sourceFiles: structuredClone(data.sourceFiles), reconciliation: { status: "ready" },
      candidates: data.rules.map(({ source, assessment, reviewState, recommendation, catalogMapping, members }) =>
        structuredClone({ source, assessment, reviewState, recommendation, catalogMapping, members })),
      catalog: {
        contentSha256: data.catalogSha256, protectedRulesContentSha256: data.protectedRulesSha256,
        rules: [{
          id: relatedId, origin: "hosted-catalog-addition", status: "active", text: catalogContext.rules[0].text,
          provenance: ["local-safeguard"], evidenceIds: ["example-evidence"],
          canonicalCandidate: { sourceDefinitionId: "maintainer-proposals", sourceId: "example-catalog-source" },
          placements: [{ surfaceId: "testing", sectionHeading: "Supported Scope" }]
        }],
        protectedRules: [{
          id: protectedId, status: "protected", surfaceId: "implementation", title: "Maintainer Authority",
          text: catalogContext.rules[1].text, provenance: "local-safeguard", protectionReason: "Explicit approval is required.",
          impact: 100, guardedTokens: 12, sourcePath: "hosted_copilot/authored-rules/protected/example.rules.md",
          contentSha256: protectedRulesSha256
        }],
        protectedRuleFiles: [{
          path: "hosted_copilot/authored-rules/protected/example.rules.md", surfaceId: "implementation",
          content: catalogContext.rules[1].text, contentSha256: protectedRulesSha256, ruleIds: [protectedId]
        }]
      },
      guidanceCapacity: {
        status: "passed", tokenPolicySha256: "9".repeat(64), maximumGuidanceTokens: 1000, totalGuardedTokens: 24,
        estimator: "character-quarter-estimate-v1", safetyMarginPercent: 20, reportCount: 1,
        reports: [{
          name: "example-guidance", kind: "file", paths: ["example.instructions.md"],
          characterCount: 80, estimatedTokens: 20, guardedTokens: 24, budgetTokens: 1000,
          budgetHeadroomTokens: 976, utilizationPercent: 2.4, withinBudget: true
        }]
      }
    },
    ruleIssues: {
      $schema: "workbench-rule-issues-v4.schema.json", schemaVersion: 4, kind: "hosted-rule-workbench-rule-issues",
      generatedAt: data.issuesGeneratedAt, readOnly: true, sourceFiles: structuredClone(data.issueSourceFiles), issues: structuredClone(data.issues)
    },
    modelProfiles: structuredClone(data.modelProfiles)
  };
}

function browserWork(store) {
  const data = store.loadWorkingData();
  return {
    session: {
      schemaVersion: 7, id: "current", createdAt: "2026-01-02T00:00:00Z", updatedAt: "2026-01-03T00:00:00Z",
      sourceFiles: structuredClone(data.displayEvidence.sourceFiles), approverName: "",
      decisions: Object.fromEntries(data.decisions.map(({ candidateKey, revision, ...decision }) => [candidateKey, decision])),
      ruleBaselines: Object.fromEntries(data.originalBaselines.map(({ candidateKey, ...baseline }) => [candidateKey, baseline])),
      applicabilityOverrides: Object.fromEntries(data.applicabilityOverrides.filter(item => item.override)
        .map(item => [item.candidateKey, item.override])),
      bulkOperations: structuredClone(data.bulkOperations), relationshipReviews: {}
    },
    conversations: []
  };
}

function invokeBridge(path, operation, args = {}, context = currentContext) {
  const result = spawnSync(process.execPath, [
    fileURLToPath(new URL("../internal/workbench/Invoke-WorkingStore.mjs", import.meta.url)), path
  ], { input: JSON.stringify({ operation, args, context }), encoding: "utf8", timeout: 30000 });
  assert.ifError(result.error);
  return { status: result.status, ...JSON.parse(result.stdout) };
}

test("browser recovery preserves a recommended exclusion in Plan without granting promotion authority", t => {
  const data = workingData();
  const rule = data.rules[0];
  rule.assessment.hostedApplicable = false;
  rule.assessment.applicabilityRationale = "This source is outside the Hosted review scope.";
  rule.members[0].assessment = structuredClone(rule.assessment);
  rule.reviewState = "excluded";
  rule.baseline.action = "exclude";
  rule.recommendation.action = "exclude";
  data.issues[0].recommendedMaintainerAction.operations[0].action = "exclude";
  const source = fixture(t, data);
  const exclusion = decisionChanges(source.store, firstKey, "Accept the recommended exclusion.");
  exclusion.decision.action = "exclude";
  exclusion.proposedText = rule.baseline.proposedText;
  source.store.saveResolution([exclusion]);
  const saved = source.store.getDecision(firstKey);
  assert.equal(saved.inPlan, true);
  assert.equal(source.store.getApplicabilityOverride(firstKey), null);

  const recovered = browserWork(source.store);
  const destination = fixture(t, null);
  destination.store.initializeFromDisplay({ ...displayInputs(data), browserWork: recovered });
  destination.reopen();
  const { revision: originalRevision, ...expected } = saved;
  const { revision: recoveredRevision, ...actual } = destination.store.getDecision(firstKey);
  assert.deepEqual(actual, expected);
  assert.equal(destination.store.getOriginalAssessment(firstKey).hostedApplicable, false);
  assert.equal(destination.store.getApplicabilityOverride(firstKey), null);
  const { revision: peerSourceRevision, ...expectedPeer } = source.store.getDecision(secondKey);
  const { revision: peerRecoveredRevision, ...actualPeer } = destination.store.getDecision(secondKey);
  assert.deepEqual(actualPeer, expectedPeer);
  assert.throws(() => destination.store.saveDecisions([decisionChanges(destination.store, firstKey)]),
    { code: "invalid-input", message: "This candidate requires an explicit applicability override" });
  assert.deepEqual(destination.store.getDecision(firstKey), { revision: recoveredRevision, ...actual });
});

test("browser recovery preserves saved decisions, bulk ownership, original exclusion and chat continuity", t => {
  const data = workingData();
  data.rules[1].assessment.hostedApplicable = false;
  const source = fixture(t, data);
  source.store.saveBulkDecisions(bulkChanges(source.store, [firstKey]), catalogContext);
  source.store.saveApplicabilityOverride({
    candidateKey: secondKey, expectedDecisionRevision: 0, expectedOverrideRevision: null,
    rationale: "The maintainer confirmed this narrower supported scope."
  }, maintainerIdentity);
  const recovered = browserWork(source.store);
  const answerId = randomUUID();
  recovered.conversations = [{
    viewKind: "assessment-results", candidateKey: firstKey, input: "A newer unsent question.", turns: [{
      question: "Explain the scoped wording.", proposedText: source.store.getDecision(firstKey).proposedText,
      answer: {
        requestId: answerId, message: "Keep the supported scope explicit.", suggestedWording: "Keep this scope explicit.",
        elapsedMilliseconds: 61000, model: "gpt-fixture-recorded-model", reasoningEffort: "medium"
      },
      duration: "1m 5s", failed: false
    }]
  }, {
    viewKind: "rule-issues", ruleIssueId: "example-overlap", input: "",
    active: { submittedInput: "Explain this pending issue." },
    turns: [{ question: "Explain this pending issue.", proposedText: '{"quoted":"issue presentation"}', answer: null, failed: false }]
  }, {
    viewKind: "candidate-sources", candidateKey: secondKey, input: "", turns: [{
      question: "Explain this earlier answer.", proposedText: source.store.getDecision(secondKey).proposedText,
      answer: { requestId: randomUUID(), message: "Preserve the earlier advice.", suggestedWording: null, elapsedMilliseconds: 10 },
      failed: false
    }]
  }];
  const before = structuredClone(recovered);
  const destination = fixture(t, null);
  assert.throws(() => destination.store.initializeFromDisplay({
    ...displayInputs(data), browserWork: recovered, identity: { ...maintainerIdentity, isCodeOwner: false }
  }), { code: "unauthorized" });
  assert.throws(() => destination.store.loadWorkingData(), { code: "not-initialized" });
  destination.store.initializeFromDisplay({ ...displayInputs(data), browserWork: recovered, identity: maintainerIdentity });
  destination.reopen();
  assert.deepEqual(recovered, before);
  for (const key of [firstKey, secondKey]) {
    const { revision: sourceRevision, ...expected } = source.store.getDecision(key);
    const { revision: destinationRevision, ...actual } = destination.store.getDecision(key);
    assert.deepEqual(actual, expected);
  }
  assert.equal(destination.store.getOriginalAssessment(secondKey).hostedApplicable, false);
  assert.deepEqual(destination.store.getApplicabilityOverride(secondKey), source.store.getApplicabilityOverride(secondKey));
  assert.deepEqual(destination.store.getBulkOperations().map(({ storeId, revision, ...operation }) => operation),
    recovered.session.bulkOperations.map(({ storeId, revision, ...operation }) => operation));
  const chat = destination.store.getConversation("assessment-results", firstKey);
  assert.equal(chat.input, "A newer unsent question.");
  assert.equal(chat.messages[1].content, recovered.conversations[0].turns[0].answer.message);
  assert.equal(chat.messages[1].requestId, answerId);
  assert.equal(chat.messages[1].elapsedMilliseconds, 65000);
  assert.equal(chat.messages[1].suggestedWording, "Keep this scope explicit.");
  assert.equal(chat.messages[1].model, "gpt-fixture-recorded-model");
  assert.equal(chat.messages[1].reasoningEffort, "medium");
  const pending = destination.store.getConversation("rule-issues", "example-overlap");
  assert.equal(pending.input, "Explain this pending issue.");
  assert.equal(pending.messages[0].status, "interrupted");
  assert.equal(pending.messages[0].proposedText, "");
  assert.equal(pending.messages[0].model, null);
  assert.equal(pending.messages[0].reasoningEffort, null);
  const older = destination.store.getConversation("candidate-sources", secondKey);
  assert.equal(older.messages[1].content, "Preserve the earlier advice.");
  assert.equal(older.messages[1].model, null);
  assert.equal(older.messages[1].reasoningEffort, null);
});

test("browser checks recover evidence and timestamps without granting approval or fabricating failed context", t => {
  const source = fixture(t);
  const check = beginCheck(source.store);
  const recovered = browserWork(source.store);
  const snapshot = {
    authoritySha256, candidateKey: firstKey, sourceFiles: recovered.session.sourceFiles,
    catalog: displayInputs().display.catalog, sourceHash: source.store.getDecision(firstKey).sourceHash,
    proposedText: source.store.getDecision(firstKey).proposedText
  };
  recovered.session.relationshipReviews = {
    [firstKey]: { status: "current", snapshot: JSON.stringify(snapshot), result: check.result, checkedAt: "2026-01-02T03:04:05Z" },
    [secondKey]: { status: "failed", failure: { code: "runtime-missing" }, checkedAt: "2026-01-02T03:05:05Z" }
  };
  const destination = fixture(t, null);
  destination.store.initializeFromDisplay({ ...displayInputs(), browserWork: recovered });
  destination.reopen();
  const retained = destination.store.getRelationshipCheck(firstKey);
  assert.equal(retained.status, "stale");
  assert.equal(retained.accepted.validationState, "retained-evidence");
  assert.equal(retained.accepted.checkedAt, "2026-01-02T03:04:05.000Z");
  assert.deepEqual(retained.accepted.comparisonRules, check.comparisons);
  assert.throws(() => destination.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: check.comparisons
  }), { code: "stale-check" });
  const failed = destination.store.getRelationshipCheck(secondKey);
  assert.equal(failed.failureCode, "runtime-missing");
  assert.equal(failed.requestId, null);
  assert.equal(failed.accepted, null);
});

test("invalid browser recovery rolls back intake and preserves the recovery source for a corrected retry", t => {
  const source = fixture(t);
  source.store.saveWording(firstKey, 0, "A saved draft that must not be lost.");
  const recovered = browserWork(source.store);
  recovered.conversations = [{
    viewKind: "rule-issues", ruleIssueId: "missing-issue", input: "", turns: []
  }];
  const original = structuredClone(recovered);
  const destination = fixture(t, null);
  assert.throws(() => destination.store.initializeFromDisplay({ ...displayInputs(), browserWork: recovered }));
  assert.throws(() => destination.store.loadWorkingData(), { code: "not-initialized" });
  assert.deepEqual(recovered, original);
  recovered.conversations = [];
  destination.store.initializeFromDisplay({ ...displayInputs(), browserWork: recovered });
  assert.equal(destination.store.getDecision(firstKey).proposedText, "A saved draft that must not be lost.");
  assert.equal(destination.store.getDecision(secondKey).hasSavedEdits, false);
  const saved = destination.store.loadWorkingData();
  assert.throws(() => destination.store.initializeFromDisplay({ ...displayInputs(), browserWork: recovered }), { code: "conflict" });
  assert.deepEqual(destination.store.loadWorkingData(), saved);
});

test("Node bridge enforces current backend bindings, revisions and non-overwriting initialization", t => {
  const f = fixture(t, null);
  assert.equal(invokeBridge(f.path, "model-configuration").error.code, "not-initialized");
  assert.equal(invokeBridge(f.path, "initialize", {}, {
    ...displayInputs(), ...currentContext, catalogSha256: "f".repeat(64)
  }).error.code, "stale-context");
  assert.equal(invokeBridge(f.path, "initialize", {}, { ...displayInputs(), ...currentContext }).ok, true);
  const stale = invokeBridge(f.path, "save-wording", {
    candidateKey: firstKey, expectedRevision: 0, proposedText: "Do not replace saved work."
  }, { ...currentContext, catalogSha256: "f".repeat(64) });
  assert.equal(stale.error.code, "stale-context");
  const changed = invokeBridge(f.path, "save-wording", {
    candidateKey: firstKey, expectedRevision: 0, proposedText: "Preserve the café scope."
  });
  assert.equal(changed.ok, true);
  assert.equal(changed.value.proposedText, "Preserve the café scope.");
  assert.equal(invokeBridge(f.path, "save-wording", {
    candidateKey: firstKey, expectedRevision: 0, proposedText: "An outdated save."
  }).error.code, "conflict");
  assert.equal(invokeBridge(f.path, "initialize-schema").ok, false);
  assert.equal(invokeBridge(f.path, "initialize", {}, { ...displayInputs(), ...currentContext }).error.code, "conflict");
  assert.equal(invokeBridge(f.path, "unsupported").error.code, "invalid-input");
  assert.equal(f.store.getDecision(firstKey).proposedText, "Preserve the café scope.");
});

test("chat context validation reads only current bindings and still rejects changed catalog and intake", t => {
  const f = fixture(t);
  f.store.loadWorkingData = () => { throw new Error("Chat validation must not hydrate the entire Workbench"); };
  f.store.validateContext(currentContext);
  const display = { sourceFiles: workingData().sourceFiles };
  f.store.validateContext({ ...currentContext, display });
  assert.throws(() => f.store.validateContext({ ...currentContext, catalogSha256: "f".repeat(64) }), { code: "stale-context" });
  assert.throws(() => f.store.validateContext({ ...currentContext, protectedRulesSha256: "f".repeat(64) }), { code: "stale-context" });
  assert.throws(() => f.store.validateContext({ ...currentContext, display: { sourceFiles: [] } }), { code: "stale-context" });
});

test("New Chat bridge atomically keeps the latest unsent input and rejects stale, active and invalid clears", t => {
  const f = fixture(t);
  for (const [viewKind, targetKey] of [
    ["candidate-sources", firstKey], ["assessment-results", firstKey], ["rule-issues", "example-overlap"]
  ]) {
    let chat = f.store.saveComposer({ viewKind, targetKey, conversationId: null, expectedRevision: 0, input: "First question." });
    const request = f.store.beginChatRequest(chat.id, chat.revision, randomUUID(), "");
    chat = f.store.getConversation(viewKind, targetKey);
    const args = { viewKind, targetKey, conversationId: chat.id, expectedRevision: chat.revision, input: "Latest unsent question." };
    assert.equal(invokeBridge(f.path, "new-chat", args).error.code, "conflict");
    f.store.acceptChatAnswer({
      conversationId: chat.id, requestId: request.requestId, message: "Saved answer.", suggestedWording: null,
      elapsedMilliseconds: 10, model: request.model, reasoningEffort: request.reasoningEffort
    });
    const before = f.store.loadWorkingData();
    assert.equal(invokeBridge(f.path, "new-chat", args, { ...currentContext, catalogSha256: "f".repeat(64) }).error.code, "stale-context");
    assert.equal(invokeBridge(f.path, "new-chat", { ...args, expectedRevision: args.expectedRevision + 1 }).error.code, "conflict");
    assert.equal(invokeBridge(f.path, "new-chat", { ...args, input: null }).error.code, "invalid-input");
    assert.deepEqual(f.store.loadWorkingData(), before);
    const cleared = invokeBridge(f.path, "new-chat", args);
    assert.equal(cleared.ok, true);
    assert.notEqual(cleared.value.id, chat.id);
    assert.equal(cleared.value.input, args.input);
    assert.deepEqual(cleared.value.messages, []);
    assert.equal(invokeBridge(f.path, "new-chat", args).error.code, "conflict");
    assert.deepEqual(f.store.loadWorkingData().conversations.filter(item => item.viewKind !== viewKind),
      before.conversations.filter(item => item.viewKind !== viewKind));
  }
});

test("PowerShell bridge preserves Unicode, typed failure codes and SQL-owned profile resolution", t => {
  const f = fixture(t);
  const modulePath = fileURLToPath(new URL("../modules/workbench/WorkingStore.psm1", import.meta.url));
  const script = `
    [Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    Import-Module $env:WORKING_STORE_TEST_MODULE -Force
    $request = [Console]::In.ReadToEnd() | ConvertFrom-Json -AsHashtable
    try {
      $value = Invoke-WorkbenchWorkingStore -DatabasePath $env:WORKING_STORE_TEST_DATABASE -Operation $request.operation -Arguments $request.args -Context $request.context
      @{ ok = $true; value = $value } | ConvertTo-Json -Depth 100 -Compress
    } catch {
      @{ ok = $false; code = $_.Exception.GetBaseException().Data['WorkingStoreCode'] } | ConvertTo-Json -Compress
    }
  `;
  const invoke = (operation, args) => JSON.parse(execFileSync("pwsh", ["-NoProfile", "-Command", script], {
    input: JSON.stringify({ operation, args, context: { ...currentContext, ...displayInputs() } }), encoding: "utf8",
    env: { ...process.env, WORKING_STORE_TEST_MODULE: modulePath, WORKING_STORE_TEST_DATABASE: f.path }
  }));
  const wording = "Preserve the café scope and its résumé.";
  assert.equal(invoke("save-wording", { candidateKey: firstKey, expectedRevision: 0, proposedText: wording }).value.proposedText, wording);
  assert.deepEqual(invoke("save-wording", { candidateKey: firstKey, expectedRevision: 0, proposedText: "An obsolete draft." }),
    { ok: false, code: "conflict" });
  assert.deepEqual(invoke("model-configuration", {}).value.profiles, workingData().modelProfiles);
  const profileScript = `
    [Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    Import-Module $env:WORKING_STORE_TEST_HELPERS -Force
    $profiles = [Console]::In.ReadToEnd() | ConvertFrom-Json -AsHashtable
    @{
      sql = Resolve-HostedLlmProfile -Profile default -Profiles $profiles -ConfigurationPath 'not-required.json'
      file = Resolve-HostedLlmProfile -Profile default
    } | ConvertTo-Json -Depth 5 -Compress
  `;
  const profile = JSON.parse(execFileSync("pwsh", ["-NoProfile", "-Command", profileScript], {
    input: JSON.stringify(workingData().modelProfiles), encoding: "utf8",
    env: { ...process.env, WORKING_STORE_TEST_HELPERS: fileURLToPath(new URL("../modules/shared/HostedToolkit.Helpers.psm1", import.meta.url)) }
  }));
  assert.deepEqual(profile.sql, workingData().modelProfiles.default);
  assert.deepEqual(profile.file, JSON.parse(readFileSync(new URL("../config/workbench.json", import.meta.url), "utf8")).initialModelProfiles.default);
});

test("launcher rejects publicly reachable database paths before initialization or evaluator startup", () => {
  const launcherPath = fileURLToPath(new URL("../Start-RuleWorkbench.ps1", import.meta.url));
  const forbiddenPath = fileURLToPath(new URL(`../../../forbidden-working-${randomUUID()}.sqlite`, import.meta.url));
  const script = `
    try {
      & $env:WORKING_STORE_TEST_LAUNCHER -WorkingDatabasePath $env:WORKING_STORE_TEST_FORBIDDEN -NoLaunch
      throw 'The launcher accepted a public database path'
    } catch {
      if ($_.Exception.Message -cne 'WorkingDatabasePath must remain outside the source repository and the publicly served site') { throw }
      'PASS'
    }
  `;
  assert.equal(execFileSync("pwsh", ["-NoProfile", "-Command", script], {
    encoding: "utf8", env: {
      ...process.env, WORKING_STORE_TEST_LAUNCHER: launcherPath, WORKING_STORE_TEST_FORBIDDEN: forbiddenPath
    }
  }).trim(), "PASS");
  assert.equal(existsSync(forbiddenPath), false);
});

test("SQL configuration can be repaired before intake without allowing intake to replace stored profiles", t => {
  const f = fixture(t, null);
  const profiles = workingData().modelProfiles;
  assert.equal(invokeBridge(f.path, "initialize-configuration", { profiles }, {}).ok, true);
  const updated = structuredClone(profiles);
  updated.default.model = "gpt-fixture-replacement";
  assert.equal(invokeBridge(f.path, "save-configuration", { expectedRevision: 0, profiles: updated }, {}).ok, true);
  assert.throws(() => f.store.loadWorkingData(), { code: "not-initialized" });
  assert.equal(invokeBridge(f.path, "initialize-configuration", { profiles }, {}).error.code, "conflict");
  assert.throws(() => f.store.initializeWorkingData(workingData()), { code: "conflict" });
  assert.throws(() => f.store.loadWorkingData(), { code: "not-initialized" });
  const data = workingData();
  data.modelProfiles = updated;
  f.store.initializeWorkingData(data);
  f.reopen();
  assert.deepEqual(f.store.getModelConfiguration(), { revision: 1, profiles: updated });
});

function invokeModelScript(path, args = [], scenario = "") {
  return spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-File",
    fileURLToPath(new URL("../Set-WorkbenchModelConfiguration.ps1", import.meta.url)),
    "-WorkingDatabasePath", path, ...args
  ], {
    encoding: "utf8", timeout: 30000,
    env: { ...process.env, HOSTED_CLI_TEST_SCENARIO: scenario }
  });
}

const metadataEvaluator = fileURLToPath(new URL("./fixtures/copilot-metadata-evaluator.ps1", import.meta.url));

test("cached model options read supported efforts, retirement and panel settings without changing saved work", t => {
  const f = fixture(t);
  const model = f.store.getModelSelections().profiles.default.model;
  f.store.saveSupportedModelEfforts([{ model, reasoningEfforts: ["medium", "high"] }], [{ model, retirementStatusId: 1 }]);
  const before = f.store.loadWorkingData();
  const options = f.store.getModelOptions();
  assert.deepEqual(options.models, [{ model, reasoningEfforts: ["medium", "high"], retirementStatusId: 1 }]);
  assert.deepEqual(options.configuration, f.store.getModelSelections());
  assert.deepEqual(invokeBridge(f.path, "cached-model-options", {}, {}), { status: 0, ok: true, value: options });
  assert.deepEqual(f.store.loadWorkingData(), before);
});

test("five profiles inherit dynamically, preserve independent overrides and pin each chat request to its owning panel", t => {
  const f = fixture(t);
  const initial = f.store.getModelSelections();
  assert.deepEqual(initial.effectiveProfiles["chat-details"], initial.profiles.default);
  assert.deepEqual(initial.effectiveProfiles["assessment-details"], initial.profiles.default);
  assert.equal(initial.chatProfiles["rule-issues"].inherited, true);
  const chat = { model: "grok-fixture-model", reasoningEffort: "high" };
  const assessment = { model: "claude-fixture-normal-model", reasoningEffort: "low" };
  const replacement = { model: "gemini-fixture-model", reasoningEffort: "medium" };
  cacheModelChoices(f.store, [chat, assessment, replacement]);
  f.store.saveModelProfile(0, "chat-details", chat);
  f.store.saveModelProfile(1, "assessment-details", assessment);
  const pending = ["candidate-sources", "assessment-results", "rule-issues"].map(viewKind => {
    const composer = f.store.saveComposer({ viewKind, targetKey: viewKind === "rule-issues" ? "example-overlap" : firstKey,
      conversationId: null, expectedRevision: 0, input: "Explain the saved scope." });
    return f.store.beginChatRequest(composer.id, composer.revision, randomUUID(), "Saved wording.");
  });
  assert.deepEqual(pending.map(({ model, reasoningEffort }) => ({ model, reasoningEffort })),
    [chat, assessment, initial.profiles.default]);
  const saved = f.store.saveModelProfile(2, "default", replacement);
  assert.deepEqual(saved.effectiveProfiles["chat-details"], chat);
  assert.deepEqual(saved.effectiveProfiles["assessment-details"], assessment);
  assert.deepEqual(saved.effectiveProfiles["rule-issue"], replacement);
  assert.deepEqual(saved.effectiveProfiles.ruleEvaluation, initial.profiles.ruleEvaluation);
  assert.throws(() => f.store.saveModelProfile(2, "rule-issue", chat), { code: "conflict" });
  assert.throws(() => f.store.saveModelProfile(3, "rule-issue", { model: chat.model }), { code: "invalid-input" });
  assert.throws(() => f.store.saveModelProfile(3, "default", null), { code: "invalid-input" });
  for (const request of pending) f.store.acceptChatAnswer({
    ...request, message: "Retain the original request assignment.", suggestedWording: null, elapsedMilliseconds: 10
  });
  const inherited = f.store.saveModelProfile(3, "chat-details", null);
  assert.equal(inherited.chatProfiles["candidate-sources"].inherited, true);
  assert.deepEqual(inherited.effectiveProfiles["chat-details"], replacement);
  f.reopen();
  assert.deepEqual(f.store.getModelSelections(), inherited);
  assert.equal(f.store.getConversation("candidate-sources", firstKey).messages[1].model, chat.model);
  assert.equal(f.store.getConversation("assessment-results", firstKey).messages[1].model, assessment.model);
  assert.equal(f.store.getConversation("rule-issues", "example-overlap").messages[1].model, initial.profiles.default.model);
});

test("supported model efforts are normalized and refreshed without removing configured or historical model identities", t => {
  const f = fixture(t);
  const before = f.store.getModelConfiguration();
  const models = [
    { model: before.profiles.default.model, reasoningEfforts: ["low", "high"] },
    { model: "grok-fixture-model", reasoningEfforts: ["medium"] }
  ];
  f.store.saveSupportedModelEfforts(models, modelRetirements(models));
  const database = new DatabaseSync(f.path);
  const pairs = () => database.prepare(`SELECT m.name AS model, e.name AS effort FROM model_reasoning_efforts p
    JOIN models m ON m.id = p.model_id JOIN reasoning_efforts e ON e.id = p.reasoning_effort_id
    ORDER BY m.name, e.name`).all().map(row => ({ ...row }));
  try {
    assert.deepEqual(pairs(), [
      { model: before.profiles.default.model, effort: "high" },
      { model: before.profiles.default.model, effort: "low" },
      { model: "grok-fixture-model", effort: "medium" }
    ]);
    assert.throws(() => f.store.saveSupportedModelEfforts([
      { model: "grok-fixture-model", reasoningEfforts: ["unsupported"] }
    ], modelRetirements([{ model: "grok-fixture-model" }])), { code: "invalid-input" });
    assert.equal(pairs().length, 3);
    f.store.saveSupportedModelEfforts([models[1]], modelRetirements([models[1]]));
    assert.deepEqual(pairs(), [{ model: "grok-fixture-model", effort: "medium" }]);
    assert.deepEqual(f.store.getModelConfiguration(), before);
    assert.equal(database.prepare("PRAGMA foreign_key_check").all().length, 0);
  } finally { database.close(); }
});

function modelRetirements(models) {
  return models.map(({ model }) => ({ model, retirementStatusId: 0 }));
}

function cacheModelChoices(store, profiles) {
  const choices = new Map();
  for (const { model, reasoningEffort } of [...Object.values(store.getModelProfiles()), ...profiles]) {
    if (!choices.has(model)) choices.set(model, new Set());
    choices.get(model).add(reasoningEffort);
  }
  const models = [...choices].map(([model, efforts]) => ({ model, reasoningEfforts: [...efforts] }));
  store.saveSupportedModelEfforts(models, modelRetirements(models));
}

test("profile saves enforce cached pairs atomically, including inheritance, without refreshing choices", t => {
  const f = fixture(t);
  const initial = f.store.getModelSelections();
  const chat = { model: "grok-fixture-model", reasoningEffort: "medium" };
  let before = savedSqlRows(f.path);
  assert.throws(() => f.store.saveModelProfile(initial.revision, "chat-details", chat), { code: "model-unavailable" });
  assert.deepEqual(savedSqlRows(f.path), before);
  cacheModelChoices(f.store, [chat]);
  before = savedSqlRows(f.path);
  for (const [settings, code] of [
    [{ model: "gpt-fixture-missing", reasoningEffort: "high" }, "model-unavailable"],
    [{ ...chat, reasoningEffort: "high" }, "reasoning-effort-unsupported"],
    [{ model: "other-fixture-model", reasoningEffort: "medium" }, "unsupported-model-family"]
  ]) {
    assert.throws(() => f.store.saveModelProfile(initial.revision, "chat-details", settings), { code });
    assert.deepEqual(savedSqlRows(f.path), before);
  }
  const choices = f.store.getSupportedModelEfforts();
  const saved = f.store.saveModelProfile(initial.revision, "chat-details", chat);
  assert.deepEqual(saved.profiles["chat-details"], chat);
  assert.deepEqual(f.store.getSupportedModelEfforts(), choices);
  assert.throws(() => f.store.saveModelProfile(initial.revision, "chat-details", null), { code: "conflict" });
  f.store.saveSupportedModelEfforts([{ model: chat.model, reasoningEfforts: ["medium"] }], modelRetirements([chat]));
  before = savedSqlRows(f.path);
  assert.throws(() => f.store.saveModelProfile(saved.revision, "chat-details", null), { code: "model-unavailable" });
  assert.deepEqual(savedSqlRows(f.path), before);
  f.reopen();
  assert.deepEqual(f.store.getModelSelections(), saved);
});

test("retirement is advisory, persists unavailable identities, clears only discovered notices and rolls back with choices", t => {
  const f = fixture(t);
  const initial = f.store.getModelSelections();
  cacheModelChoices(f.store, []);
  f.store.saveModelProfile(initial.revision, "chat-details", initial.profiles.default);
  const configuration = f.store.getModelSelections();
  const models = Object.values(initial.profiles).map(profile => ({
    model: profile.model, reasoningEfforts: [profile.reasoningEffort]
  }));
  const statuses = modelRetirements(models);
  statuses[0].retirementStatusId = 1;
  statuses[1].retirementStatusId = 2;
  statuses.push({ model: "grok-fixture-unavailable", retirementStatusId: 2 });
  assert.deepEqual(f.store.refreshStartupModels(configuration.revision, models, statuses).resetProfiles, []);
  assert.deepEqual(f.store.getModelSelections(), configuration);
  const saved = savedSqlRows(f.path);
  assert.equal(saved.models.find(row => row.name === "grok-fixture-unavailable").retirement_status_id, 2);
  assert.equal(f.store.getSupportedModelEfforts().some(row => row.model === "grok-fixture-unavailable"), false);
  assert.deepEqual(f.store.getSupportedModelEfforts().map(row => row.retirementStatusId).sort(), [1, 2]);
  for (const invalid of [
    undefined, [], [{ ...statuses[0], retirementStatusId: null }],
    [{ ...statuses[0], retirementStatusId: 3 }], [statuses[0], statuses[0]], [statuses[0]]
  ]) {
    assert.throws(() => f.store.saveSupportedModelEfforts(models, invalid), { code: "invalid-input" });
    assert.deepEqual(savedSqlRows(f.path), saved);
  }
  assert.throws(() => f.store.refreshStartupModels(configuration.revision, [models[0]], statuses),
    { code: "required-profile-unavailable" });
  assert.deepEqual(savedSqlRows(f.path), saved);
  f.store.saveSupportedModelEfforts(models, modelRetirements(models));
  f.reopen();
  const after = savedSqlRows(f.path);
  assert.equal(after.models.find(row => row.name === "grok-fixture-unavailable").retirement_status_id, 2);
  assert.deepEqual(f.store.getSupportedModelEfforts().map(row => row.retirementStatusId), [0, 0]);
  assert.deepEqual(f.store.getModelSelections(), configuration);
  const database = new DatabaseSync(f.path);
  try {
    database.exec("PRAGMA foreign_keys = ON");
    assert.throws(() => database.exec("UPDATE models SET retirement_status_id = 3"), /FOREIGN KEY/);
    assert.throws(() => database.exec("UPDATE models SET retirement_status_id = NULL"), /NOT NULL/);
    database.exec("INSERT INTO models (name) VALUES ('gpt-fixture-default-status')");
    assert.equal(database.prepare("SELECT retirement_status_id FROM models WHERE name = ?")
      .get("gpt-fixture-default-status").retirement_status_id, 0);
    assert.equal(database.prepare("PRAGMA foreign_key_check").all().length, 0);
  } finally { database.close(); }
});

test("startup atomically refreshes choices and resets only unusable panels to lasting default inheritance", t => {
  const f = fixture(t);
  const initial = f.store.getModelSelections();
  const retired = { model: "gpt-fixture-retired", reasoningEffort: "high" };
  const unsupported = { model: "gemini-fixture-model", reasoningEffort: "high" };
  const preserved = { model: "grok-fixture-model", reasoningEffort: "medium" };
  cacheModelChoices(f.store, [retired, unsupported, preserved]);
  f.store.saveModelProfile(0, "chat-details", retired);
  f.store.saveModelProfile(1, "assessment-details", unsupported);
  f.store.saveModelProfile(2, "rule-issue", preserved);
  const composer = f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: null,
    expectedRevision: 0, input: "Explain the preserved wording."
  });
  const pending = f.store.beginChatRequest(composer.id, composer.revision, randomUUID(), "Saved wording.");
  const conversation = f.store.getConversation("candidate-sources", firstKey);
  const decisions = [firstKey, secondKey].map(key => f.store.getDecision(key));
  const models = [
    ...Object.values(initial.profiles).map(profile => ({ model: profile.model, reasoningEfforts: [profile.reasoningEffort] })),
    { model: unsupported.model, reasoningEfforts: ["low"] },
    { model: preserved.model, reasoningEfforts: ["medium"] }
  ];
  const initialModels = [...models, { model: retired.model, reasoningEfforts: ["high"] }];
  f.store.saveSupportedModelEfforts(initialModels, modelRetirements(initialModels));
  const refreshed = invokeBridge(f.path, "refresh-startup-models", {
    expectedRevision: 3, models, retirementStatuses: modelRetirements(models)
  }, {});
  assert.equal(refreshed.ok, true);
  const { configuration, resetProfiles } = refreshed.value;
  assert.deepEqual(resetProfiles, ["chat-details", "assessment-details"]);
  assert.equal(configuration.revision, 4);
  assert.deepEqual(configuration.profiles, { ...initial.profiles, "rule-issue": preserved });
  assert.deepEqual(configuration.effectiveProfiles["chat-details"], initial.profiles.default);
  assert.deepEqual(configuration.effectiveProfiles["assessment-details"], initial.profiles.default);
  assert.equal(configuration.chatProfiles["candidate-sources"].inherited, true);
  assert.equal(configuration.chatProfiles["assessment-results"].inherited, true);
  assert.equal(configuration.chatProfiles["rule-issues"].inherited, false);
  assert.deepEqual(f.store.getSupportedModelEfforts(), models.map(model => ({ ...model, retirementStatusId: 0 }))
    .sort((left, right) => left.model.localeCompare(right.model)));
  assert.deepEqual([firstKey, secondKey].map(key => f.store.getDecision(key)), decisions);
  assert.deepEqual(f.store.getConversation("candidate-sources", firstKey), conversation);
  const replacement = { model: "gpt-fixture-next-default", reasoningEffort: "low" };
  cacheModelChoices(f.store, [replacement]);
  const changed = f.store.saveModelProfile(4, "default", replacement);
  assert.deepEqual(changed.effectiveProfiles["chat-details"], replacement);
  assert.deepEqual(changed.effectiveProfiles["assessment-details"], replacement);
  assert.deepEqual(changed.effectiveProfiles["rule-issue"], preserved);
  f.store.acceptChatAnswer({ ...pending, message: "Keep the captured assignment.", suggestedWording: null, elapsedMilliseconds: 10 });
  f.reopen();
  assert.deepEqual(f.store.getModelSelections(), changed);
  assert.equal(f.store.getConversation("candidate-sources", firstKey).messages[1].model, retired.model);
});

test("startup refresh rolls back choices and panels for required-profile failures, invalid metadata and stale revisions", t => {
  const f = fixture(t);
  const profiles = f.store.getModelProfiles();
  const models = Object.values(profiles).map(profile => ({ model: profile.model, reasoningEfforts: [profile.reasoningEffort] }));
  cacheModelChoices(f.store, [{ model: "gpt-fixture-retired", reasoningEffort: "high" }]);
  f.store.saveModelProfile(0, "chat-details", { model: "gpt-fixture-retired", reasoningEffort: "high" });
  f.store.saveSupportedModelEfforts(models, modelRetirements(models));
  const before = f.store.getModelSelections();
  const supported = f.store.getSupportedModelEfforts();
  for (const invalid of [
    [models[0]], [models[1]],
    [models[0], { model: models[1].model, reasoningEfforts: ["low"] }]
  ]) {
    assert.throws(() => f.store.refreshStartupModels(before.revision, invalid, modelRetirements(invalid)),
      { code: "required-profile-unavailable" });
    assert.deepEqual(f.store.getModelSelections(), before);
    assert.deepEqual(f.store.getSupportedModelEfforts(), supported);
  }
  assert.throws(() => f.store.refreshStartupModels(before.revision, [...models, {
    model: "grok-fixture-model", reasoningEfforts: ["unsupported"]
  }], modelRetirements([...models, { model: "grok-fixture-model" }])), { code: "invalid-input" });
  assert.deepEqual(f.store.getSupportedModelEfforts(), supported);
  assert.deepEqual(f.store.getModelSelections(), before);
  const newer = f.store.saveModelProfile(before.revision, "rule-issue", profiles.default);
  assert.throws(() => f.store.refreshStartupModels(before.revision, models, modelRetirements(models)), { code: "conflict" });
  f.reopen();
  assert.deepEqual(f.store.getModelSelections(), newer);
  assert.deepEqual(f.store.getSupportedModelEfforts(), supported);
});

function invokeStartupModelRefresh(path, scenario = "", validateOnly = false) {
  const script = `
    Import-Module $env:WORKING_STORE_TEST_STARTUP_MODULE -Force
    Import-Module $env:WORKING_STORE_TEST_CLI_MODULE -Force
    try {
      $launch = Resolve-HostedCliLaunch -EvaluatorCommand $env:WORKING_STORE_TEST_EVALUATOR
      $result = Update-WorkbenchStartupModelConfiguration -DatabasePath $env:WORKING_STORE_TEST_DATABASE -Launch $launch -ValidateOnly:($env:WORKING_STORE_TEST_VALIDATE_ONLY -ceq 'true')
      @{ ok = $true; protocolVersion = $result.availability.protocolVersion; configuration = $result.configuration; resetProfiles = @($result.resetProfiles) } | ConvertTo-Json -Depth 20 -Compress
    } catch {
      $exception = $_.Exception.GetBaseException()
      $code = $exception.Data['HostedCliFailureKind']
      if (-not $code) { $code = $exception.Data['WorkingStoreCode'] }
      if (-not $code) { $code = 'preflight-failed' }
      @{ ok = $false; error = @{ code = $code } } | ConvertTo-Json -Compress
    }
  `;
  return JSON.parse(execFileSync("pwsh", ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8", timeout: 30000, env: {
      ...process.env, HOSTED_CLI_TEST_SCENARIO: scenario, HOSTED_ASSISTANCE_TEST_CONTROL: "",
      WORKING_STORE_TEST_DATABASE: path, WORKING_STORE_TEST_EVALUATOR: metadataEvaluator,
      WORKING_STORE_TEST_STARTUP_MODULE: fileURLToPath(new URL("../modules/workbench/WorkingStore.psm1", import.meta.url)),
      WORKING_STORE_TEST_CLI_MODULE: fileURLToPath(new URL("../modules/shared/HostedCli.psm1", import.meta.url)),
      WORKING_STORE_TEST_VALIDATE_ONLY: String(validateOnly)
    }
  }));
}

test("startup preflight reports the verified CLI protocol and rejects an unknown protocol before refreshing SQL", t => {
  const f = fixture(t);
  const before = savedSqlRows(f.path);
  assert.equal(invokeStartupModelRefresh(f.path, "unsupported-protocol").ok, false);
  assert.deepEqual(savedSqlRows(f.path), before);
  assert.equal(invokeStartupModelRefresh(f.path, "", true).protocolVersion, 3);
  assert.equal(invokeStartupModelRefresh(f.path, "protocol-4").protocolVersion, 4);
  assert.ok(f.store.getSupportedModelEfforts().some(row => row.model === "grok-fixture-model"));
});

test("first-launch prerequisites reject broken runtimes and unauthenticated Copilot before creating SQL or staging assets", t => {
  const root = mkdtempSync(join(tmpdir(), "workbench-preflight-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const database = join(root, "store", "working.sqlite");
  const site = join(root, "site");
  const launcher = fileURLToPath(new URL("../Start-RuleWorkbench.ps1", import.meta.url));
  const missingPackage = join(root, "missing-package.cjs");
  writeFileSync(missingPackage, `
    const Module = require("node:module");
    const load = Module._load;
    Module._load = function(name, ...args) {
      if (name === "ajv-formats") throw new Error("unavailable package");
      return load.call(this, name, ...args);
    };`);
  for (const [nodeOptions, scenario, message] of [
    ["--no-experimental-sqlite", "", /cannot run an in-memory node:sqlite query/],
    ["--require ./missing-package.cjs", "", /Restore the locked dependencies/],
    ["", "unauthenticated", /sign in with the configured CLI/]
  ]) {
    const result = spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-File", launcher,
      "-WorkingDatabasePath", database, "-SiteDirectory", site, "-EvaluatorCommand", metadataEvaluator,
      "-SkipGitHubAuthorization", "-NoLaunch"], { cwd: root, encoding: "utf8", timeout: 30000,
      env: { ...process.env, NODE_OPTIONS: nodeOptions, HOSTED_CLI_TEST_SCENARIO: scenario, HOSTED_ASSISTANCE_TEST_CONTROL: "" } });
    assert.equal(result.status, 1);
    assert.match(stripVTControlCharacters(result.stderr).replace(/\s+/g, " "), message);
    assert.equal(existsSync(dirname(database)), false);
    assert.equal(existsSync(site), false);
  }
  assert.equal(invokeStartupModelRefresh(database, "protocol-4").ok, true);
  const store = new SqliteWorkingStore(database);
  try { assert.equal(store.getModelSelections().revision, 0); } finally { store.close(); }
});

test("changing declared Copilot compatibility takes effect without changing the checker", t => {
  const root = mkdtempSync(join(tmpdir(), "workbench-compatibility-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const modules = join(root, "modules", "shared");
  mkdirSync(modules, { recursive: true });
  mkdirSync(join(root, "config"));
  const cli = join(modules, "HostedCli.psm1");
  copyFileSync(new URL("../modules/shared/HostedCli.psm1", import.meta.url), cli);
  const config = JSON.parse(readFileSync(new URL("../config/workbench.json", import.meta.url), "utf8"));
  const check = () => spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `
    $ErrorActionPreference = 'Stop'
    Import-Module $env:CLI_MODULE
    (Get-HostedCliAvailability -Launch (Resolve-HostedCliLaunch $env:CLI_FIXTURE) -Profiles @{}).protocolVersion
  `], { encoding: "utf8", timeout: 30000, env: { ...process.env, CLI_MODULE: cli, CLI_FIXTURE: metadataEvaluator,
    HOSTED_CLI_TEST_SCENARIO: "unsupported-protocol", HOSTED_ASSISTANCE_TEST_CONTROL: "" } });
  config.prerequisites.copilotCli = { minimumVersion: "1.0.103", protocolVersions: [5] };
  writeFileSync(join(root, "config", "workbench.json"), JSON.stringify(config));
  assert.match(stripVTControlCharacters(check().stderr), /below the configured minimum/);
  config.prerequisites.copilotCli.minimumVersion = "1.0.102";
  writeFileSync(join(root, "config", "workbench.json"), JSON.stringify(config));
  assert.equal(check().stdout.trim(), "5");
});

test("local startup permits unavailable GitHub authorization but rebuild requires upstream read access before writes", t => {
  const root = mkdtempSync(join(tmpdir(), "workbench-github-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const windows = process.platform === "win32";
  writeFileSync(join(root, windows ? "gh.cmd" : "gh"), windows
    ? '@echo off\r\nif "%1"=="--version" (echo gh version 2.50.0 ^(fixture^) & exit /b 0)\r\nexit /b 1\r\n'
    : '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "gh version 2.50.0 (fixture)"; exit 0; fi\nexit 1\n', { mode: 0o755 });
  const pathKey = Object.keys(process.env).find(key => key.toLowerCase() === "path");
  const env = { ...process.env, [pathKey]: root + delimiter + process.env[pathKey], GH_TOKEN: "", GITHUB_TOKEN: "",
    HOSTED_CLI_TEST_SCENARIO: "unauthenticated", HOSTED_ASSISTANCE_TEST_CONTROL: "" };
  const database = join(root, "store", "working.sqlite");
  const site = join(root, "site");
  for (const [mode, expected] of [[[], /Copilot CLI is not authenticated/],
    [["-Rebuild", "-SkipGitHubAuthorization"], /Rebuild requires authenticated GitHub GraphQL read access/]]) {
    const result = spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-File",
      fileURLToPath(new URL("../Start-RuleWorkbench.ps1", import.meta.url)), "-WorkingDatabasePath", database,
      "-SiteDirectory", site, "-EvaluatorCommand", metadataEvaluator, "-NoLaunch", ...mode], { env, encoding: "utf8", timeout: 30000 });
    assert.equal(result.status, 1);
    assert.match(stripVTControlCharacters(result.stderr).replace(/\s+\|\s+/g, " ").replace(/\s+/g, " "), expected);
    assert.equal(existsSync(dirname(database)), false);
    assert.equal(existsSync(site), false);
  }
});

test("shared startup preflight honors disabled choices, refreshes each launch and keeps stage-only and metadata failures read-only", t => {
  const f = fixture(t);
  cacheModelChoices(f.store, [{ model: "grok-fixture-model", reasoningEffort: "high" }]);
  const before = f.store.saveModelProfile(0, "chat-details", { model: "grok-fixture-model", reasoningEffort: "high" });
  const cached = f.store.getSupportedModelEfforts();
  assert.equal(invokeStartupModelRefresh(f.path, "disabled-choice", true).error.code, "model-disabled");
  assert.deepEqual(f.store.getModelSelections(), before);
  assert.deepEqual(f.store.getSupportedModelEfforts(), cached);
  assert.equal(invokeStartupModelRefresh(f.path, "unknown-policy").ok, false);
  assert.deepEqual(f.store.getModelSelections(), before);
  assert.deepEqual(f.store.getSupportedModelEfforts(), cached);
  const first = invokeStartupModelRefresh(f.path, "disabled-choice");
  assert.equal(first.ok, true);
  assert.deepEqual(first.resetProfiles, ["chat-details"]);
  assert.equal(first.configuration.chatProfiles["candidate-sources"].inherited, true);
  assert.equal(f.store.getSupportedModelEfforts().some(model => model.model === "grok-fixture-model"), false);
  const second = invokeStartupModelRefresh(f.path);
  assert.equal(second.ok, true);
  assert.deepEqual(second.resetProfiles, []);
  assert.equal(second.configuration.revision, first.configuration.revision);
  assert.equal(f.store.getSupportedModelEfforts().some(model => model.model === "grok-fixture-model"), true);
  f.reopen();
  assert.deepEqual(f.store.getModelSelections(), second.configuration);
});

test("CLI discovery classifies only retirement codes across info and warning notices independently of selection", t => {
  const f = fixture(t);
  const configuration = f.store.getModelSelections();
  assert.equal(invokeStartupModelRefresh(f.path, "retirement-notices").ok, true);
  const rows = savedSqlRows(f.path).models;
  assert.equal(rows.find(row => row.name === "gpt-fixture-chat").retirement_status_id, 1);
  assert.equal(rows.find(row => row.name === "claude-fixture-check").retirement_status_id, 2);
  assert.equal(rows.find(row => row.name === "gemini-fixture-model").retirement_status_id, 0);
  assert.equal(rows.find(row => row.name === "grok-fixture-model").retirement_status_id, 2);
  assert.equal(rows.find(row => row.name === "claude-fixture-normal-model").retirement_status_id, 1);
  assert.equal(f.store.getSupportedModelEfforts().some(row => row.model === "grok-fixture-model"), false);
  assert.equal(f.store.getSupportedModelEfforts().some(row => row.model === "claude-fixture-normal-model"), false);
  assert.deepEqual(f.store.getModelSelections(), configuration);
  const before = savedSqlRows(f.path);
  for (const scenario of ["malformed-retirement-notices", "malformed-retirement-code"]) {
    assert.equal(invokeStartupModelRefresh(f.path, scenario).ok, false);
    assert.deepEqual(savedSqlRows(f.path), before);
  }
  assert.equal(invokeStartupModelRefresh(f.path).ok, true);
  assert.ok(savedSqlRows(f.path).models.every(row => row.retirement_status_id === 0));
});

for (const name of ["default", "ruleEvaluation"]) {
  test(`startup rejects an unavailable ${name} before changing supported pairs or recovering chat overrides`, t => {
    const f = fixture(t);
    cacheModelChoices(f.store, [
      { model: "gpt-fixture-retired", reasoningEffort: "high" },
      { model: "gpt-fixture-missing", reasoningEffort: "high" }
    ]);
    f.store.saveModelProfile(0, "chat-details", { model: "gpt-fixture-retired", reasoningEffort: "high" });
    const before = f.store.saveModelProfile(1, name, { model: "gpt-fixture-missing", reasoningEffort: "high" });
    const supported = f.store.getSupportedModelEfforts();
    assert.equal(invokeStartupModelRefresh(f.path).error.code, "model-unavailable");
    assert.deepEqual(f.store.getModelSelections(), before);
    assert.deepEqual(f.store.getSupportedModelEfforts(), supported);
  });
}

test("model command saves independent panel overrides, lists inheritance and resets explicitly without fallback", t => {
  const f = fixture(t);
  const saved = invokeModelScript(f.path, ["-Profile", "chat-details", "-Model", "grok-fixture-model",
    "-ReasoningEffort", "medium", "-EvaluatorCommand", metadataEvaluator]);
  assert.equal(saved.status, 0, saved.stderr);
  let config = f.store.getModelSelections();
  assert.equal(config.effectiveProfiles["chat-details"].model, "grok-fixture-model");
  assert.equal(config.chatProfiles["candidate-sources"].inherited, false);
  assert.equal(config.chatProfiles["assessment-results"].inherited, true);
  const preview = invokeModelScript(f.path, ["-Profile", "chat-details", "-InheritDefault",
    "-EvaluatorCommand", metadataEvaluator, "-WhatIf"]);
  assert.equal(preview.status, 0, preview.stderr);
  assert.deepEqual(f.store.getModelSelections(), config);
  const rejected = invokeModelScript(f.path, ["-Profile", "rule-issue", "-Model", "gpt-fixture-saved-model",
    "-ReasoningEffort", "high", "-EvaluatorCommand", metadataEvaluator], "disabled-model");
  assert.notEqual(rejected.status, 0);
  assert.deepEqual(f.store.getModelSelections(), config);
  const reset = invokeModelScript(f.path, ["-Profile", "chat-details", "-InheritDefault", "-EvaluatorCommand", metadataEvaluator]);
  assert.equal(reset.status, 0, reset.stderr);
  config = f.store.getModelSelections();
  assert.equal(config.chatProfiles["candidate-sources"].inherited, true);
  assert.deepEqual(config.effectiveProfiles["chat-details"], config.profiles.default);
  assert.match(reset.stdout, /Inherited default/);
});

test("model command help explains five profiles and inheritance without accessing SQL or running the CLI", t => {
  const f = fixture(t);
  const original = f.store.loadWorkingData();
  const missingPath = f.path + "-missing";
  for (const flag of ["-Help", "-h", "-Detailed", "-?"]) {
    const shown = invokeModelScript(missingPath, [flag]);
    assert.ifError(shown.error);
    assert.equal(shown.status, 0, shown.stderr);
    const text = stripVTControlCharacters(shown.stdout).replace(/\s+/g, " ");
    assert.match(text, /five assignable SQL profiles/i);
    assert.match(text, /assessment\/rebuild and explicit reassessment\/reconciliation\/adjudication/i);
    assert.match(text, /ruleEvaluation.*rule evaluation workflow/i);
    assert.match(text, /chat-details.*assessment-details.*rule-issue/);
    assert.match(text, /InheritDefault/);
    if (flag !== "-?") {
      assert.match(text, /Set-WorkbenchModelConfiguration\.ps1 -List/);
      assert.match(text, /Set-WorkbenchModelConfiguration\.ps1 -Profile default -Model 'MODEL_ID'/);
      assert.match(text, /Set-WorkbenchModelConfiguration\.ps1 -Profile ruleEvaluation -Model 'MODEL_ID'/);
    }
    assert.equal(existsSync(missingPath), false);
  }
  for (const flag of ["-Help", "-List"]) {
    const rejected = invokeModelScript(f.path, [
      flag, "-Profile", "default", "-Model", "gpt-fixture-saved-model"
    ]);
    assert.ifError(rejected.error);
    assert.notEqual(rejected.status, 0);
  }
  f.reopen();
  assert.deepEqual(f.store.loadWorkingData(), original);
});

test("maintainer model script lists SQL settings without a CLI and describes an independently validated repair", t => {
  const f = fixture(t);
  f.store.saveWording(firstKey, 0, "Preserve this independently saved draft.");
  const check = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, check.requestId, check.result, currentContext);
  const original = f.store.loadWorkingData();
  const originalCheck = f.store.getRelationshipCheck(firstKey);
  const originalConfiguration = f.store.getModelConfiguration();
  for (const args of [[], ["-List"]]) {
    const shown = invokeModelScript(f.path, args);
    assert.ifError(shown.error);
    assert.equal(shown.status, 0, shown.stderr);
    assert.match(shown.stdout, /gpt-fixture-chat/);
    assert.match(shown.stdout, /claude-fixture-check/);
    assert.match(shown.stdout, /ReasoningEffort/);
    assert.match(shown.stdout, /Listing saved SQL settings only/);
    assert.match(shown.stdout, /No SQL update was performed; CLI availability was not checked/);
    assert.doesNotMatch(shown.stdout, /Validation passed|SQL model configuration saved/);
    f.reopen();
    assert.deepEqual(f.store.getModelConfiguration(), originalConfiguration);
    assert.deepEqual(f.store.loadWorkingData(), original);
  }
  const changed = invokeModelScript(f.path, [
    "-Profile", "default", "-Model", "gpt-fixture-saved-model", "-EvaluatorCommand", metadataEvaluator
  ]);
  assert.ifError(changed.error);
  assert.equal(changed.status, 0, changed.stderr);
  assert.match(changed.stdout, /Reasoning effort omitted: retaining saved 'high'/);
  assert.match(changed.stdout, /Validation passed: model 'gpt-fixture-saved-model'.*reasoning effort 'high'/);
  assert.match(changed.stdout, /SQL model configuration saved for profile 'default' \(revision 1\)/);
  assert.match(changed.stdout, /Model changed: 'gpt-fixture-chat' -> 'gpt-fixture-saved-model'/);
  assert.match(changed.stdout, /Reasoning effort unchanged: 'high'/);
  f.reopen();
  assert.deepEqual(f.store.getModelConfiguration(), { revision: 1, profiles: {
    default: { model: "gpt-fixture-saved-model", reasoningEffort: "high" },
    ruleEvaluation: workingData().modelProfiles.ruleEvaluation
  } });
  const saved = f.store.loadWorkingData();
  for (const field of ["displayEvidence", "ruleIssues", "decisions", "originalBaselines", "relationshipChecks", "conversations"]) {
    assert.deepEqual(saved[field], original[field]);
  }
  assert.deepEqual(f.store.getRelationshipCheck(firstKey), originalCheck);
  const second = invokeModelScript(f.path, [
    "-Profile", "ruleEvaluation", "-Model", "claude-fixture-normal-model", "-ReasoningEffort", "low",
    "-EvaluatorCommand", metadataEvaluator
  ]);
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /Reasoning effort explicitly requested: 'low'/);
  assert.match(second.stdout, /SQL model configuration saved for profile 'ruleEvaluation' \(revision 2\)/);
  assert.match(second.stdout, /Model changed: 'claude-fixture-check' -> 'claude-fixture-normal-model'/);
  assert.match(second.stdout, /Reasoning effort changed: 'high' -> 'low'/);
  f.reopen();
  assert.deepEqual(f.store.getModelConfiguration(), { revision: 2, profiles: {
    default: { model: "gpt-fixture-saved-model", reasoningEffort: "high" },
    ruleEvaluation: { model: "claude-fixture-normal-model", reasoningEffort: "low" }
  } });
  assert.deepEqual(f.store.getRelationshipCheck(firstKey), originalCheck);
  assert.deepEqual(f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: check.comparisons
  }), { valid: true, requestId: check.requestId });
});

test("model command describes a validated save without claiming identical model or effort values changed", t => {
  const data = workingData();
  data.modelProfiles.default.model = "gpt-fixture-saved-model";
  const f = fixture(t, data);
  const original = f.store.loadWorkingData();
  const saved = invokeModelScript(f.path, [
    "-Profile", "default", "-Model", "gpt-fixture-saved-model", "-EvaluatorCommand", metadataEvaluator
  ]);
  assert.ifError(saved.error);
  assert.equal(saved.status, 0, saved.stderr);
  assert.match(saved.stdout, /Validation passed/);
  assert.match(saved.stdout, /SQL model configuration saved for profile 'default'/);
  assert.match(saved.stdout, /Model unchanged: 'gpt-fixture-saved-model'/);
  assert.match(saved.stdout, /Reasoning effort unchanged: 'high'/);
  assert.doesNotMatch(saved.stdout, /Model changed:|Reasoning effort changed:/);
  f.reopen();
  const { audits: originalAudits, modelConfiguration: originalConfiguration, ...originalWork } = original;
  const { audits: savedAudits, modelConfiguration: savedConfiguration, ...savedWork } = f.store.loadWorkingData();
  assert.deepEqual(savedConfiguration, { ...originalConfiguration, revision: originalConfiguration.revision + 1 });
  assert.deepEqual(savedWork, originalWork);
  assert.deepEqual(savedAudits.slice(0, originalAudits.length), originalAudits);
  assert.equal(savedAudits.length, originalAudits.length + 2);
  assert.match(savedAudits.at(-2).comment, /Supported model and effort combinations refreshed/);
  assert.equal(savedAudits.at(-1).action, "Save Configuration");
  assert.equal(savedAudits.at(-1).outcome, "Succeeded");
});

test("model repair works with configuration only and rejects missing or uninitialized databases without creating work", t => {
  const f = fixture(t, null);
  const missingPath = join(f.path + "-missing");
  for (const args of [[], ["-List"]]) {
    const unconfigured = invokeModelScript(f.path, args);
    assert.notEqual(unconfigured.status, 0);
    const missing = invokeModelScript(missingPath, args);
    assert.notEqual(missing.status, 0);
    assert.equal(existsSync(missingPath), false);
  }
  f.store.initializeModelConfiguration(workingData().modelProfiles);
  const repaired = invokeModelScript(f.path, [
    "-Profile", "default", "-Model", "gpt-fixture-saved-model", "-EvaluatorCommand", metadataEvaluator
  ]);
  assert.equal(repaired.status, 0, repaired.stderr);
  f.reopen();
  assert.equal(f.store.getModelProfiles().default.model, "gpt-fixture-saved-model");
  assert.throws(() => f.store.loadWorkingData(), { code: "not-initialized" });
});

test("model script rejects unavailable, disabled and unsupported replacements and WhatIf preserves SQL state", t => {
  const f = fixture(t);
  const original = f.store.getModelConfiguration();
  for (const [model, scenario, effort] of [
    ["gpt-fixture-unavailable-model", ""], ["gpt-fixture-saved-model", "disabled-model"],
    ["gpt-fixture-saved-model", "unsupported-effort"], ["gpt-fixture-saved-model", "unauthenticated"],
    ["gpt-fixture-saved-model", "unsupported-effort", "medium"],
    ["grok-fixture-model", "disabled-model"], ["grok-fixture-model", "unsupported-effort"],
    ["gpt-fixture-saved-model", "no-reasoning-effort"]
  ]) {
    const rejected = invokeModelScript(f.path, [
      "-Profile", "default", "-Model", model, "-EvaluatorCommand", metadataEvaluator,
      ...(effort ? ["-ReasoningEffort", effort] : [])
    ], scenario);
    assert.ifError(rejected.error);
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stdout, /CLI validation failed for profile 'default'. No SQL update was performed/);
    assert.doesNotMatch(rejected.stdout, /SQL model configuration saved|Validation passed/);
    const errorText = stripVTControlCharacters(rejected.stderr).replace(/\r?\n\s*\|\s*/g, " ");
    if (scenario === "unsupported-effort") {
      assert.ok(errorText.includes(`Model '${model}'`), errorText);
      assert.ok(errorText.includes(`does not support reasoning effort '${effort ?? "high"}'`), errorText);
      assert.match(errorText, /Supported V1 efforts reported by the CLI: low/);
      assert.match(errorText, /No SQL update was performed/);
      assert.match(errorText, effort ? /effort was explicitly requested/ : /effort was retained from SQL/);
    } else if (scenario === "disabled-model") {
      assert.ok(errorText.includes(`Model '${model}'`), errorText);
      assert.match(errorText, /disabled by account policy/);
    } else if (scenario === "no-reasoning-effort") {
      assert.match(errorText, /does not support reasoning effort/);
      assert.doesNotMatch(errorText, /Supported V1 efforts/);
    } else if (!scenario) {
      assert.ok(errorText.includes(`Model '${model}'`), errorText);
      assert.match(errorText, /not found in the installed CLI model catalog/);
    }
    assert.deepEqual(f.store.getModelConfiguration(), original);
  }
  const preview = invokeModelScript(f.path, [
    "-Profile", "default", "-Model", "gpt-fixture-saved-model", "-EvaluatorCommand", metadataEvaluator, "-WhatIf"
  ]);
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /No SQL update was performed/);
  assert.match(preview.stdout, /Validation passed, but the save was not performed/);
  assert.match(preview.stdout, /gpt-fixture-chat/);
  assert.doesNotMatch(preview.stdout, /SQL model configuration saved/);
  assert.deepEqual(f.store.getModelConfiguration(), original);
});

test("model command reports only verified V1 effort options without exposing unexpected CLI metadata", t => {
  const f = fixture(t);
  const original = f.store.loadWorkingData();
  const configuration = f.store.getModelConfiguration();
  for (const scenario of ["missing-efforts", "missing-capability", "malformed-supported-efforts", "private-supported-efforts"]) {
    const rejected = invokeModelScript(f.path, [
      "-Profile", "default", "-Model", "gpt-fixture-saved-model", "-EvaluatorCommand", metadataEvaluator
    ], scenario);
    assert.ifError(rejected.error);
    assert.notEqual(rejected.status, 0);
    assert.doesNotMatch(rejected.stdout + rejected.stderr, /SYNTHETIC_SENSITIVE_VALUE/);
    assert.doesNotMatch(rejected.stdout, /SQL model configuration saved|Validation passed/);
    const errorText = stripVTControlCharacters(rejected.stderr).replace(/\r?\n\s*\|\s*/g, " ");
    if (scenario === "private-supported-efforts") {
      assert.match(errorText, /does not support reasoning effort 'high'/);
      assert.match(errorText, /Supported V1 efforts reported by the CLI: low/);
    } else {
      assert.match(errorText, /missing or malformed/);
      assert.doesNotMatch(errorText, /Supported V1 efforts/);
    }
    f.reopen();
    assert.deepEqual(f.store.getModelConfiguration(), configuration);
    assert.deepEqual(f.store.loadWorkingData(), original);
  }
});

test("model configuration permits each V1 family and rejects other families without changing saved work", t => {
  const f = fixture(t);
  f.store.saveWording(firstKey, 0, "Preserve this saved family-validation draft.");
  const original = f.store.loadWorkingData();
  for (const model of ["gpt-fixture-saved-model", "claude-fixture-normal-model", "gemini-fixture-model", "grok-fixture-model"]) {
    const updated = invokeModelScript(f.path, [
      "-Profile", "default", "-Model", model, "-EvaluatorCommand", metadataEvaluator
    ]);
    assert.ifError(updated.error);
    assert.equal(updated.status, 0, updated.stderr);
    f.reopen();
    assert.equal(f.store.getModelProfiles().default.model, model);
    assert.deepEqual(f.store.loadWorkingData().decisions, original.decisions);
  }
  const saved = f.store.loadWorkingData();
  const configuration = f.store.getModelConfiguration();
  for (const model of ["other-fixture-model"]) {
    const rejected = invokeModelScript(f.path, [
      "-Profile", "default", "-Model", model, "-EvaluatorCommand", metadataEvaluator
    ]);
    assert.ifError(rejected.error);
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stderr, /Unsupported LLM family/);
    assert.match(rejected.stderr, /GPT, Anthropic, Gemini, Grok/);
    assert.doesNotMatch(rejected.stderr, /other-fixture-model/);
    assert.match(stripVTControlCharacters(rejected.stderr), /CLI validation was not attempted/);
    assert.deepEqual(f.store.getModelConfiguration(), configuration);
    const profiles = structuredClone(configuration.profiles);
    profiles.default.model = model;
    assert.equal(invokeBridge(f.path, "save-configuration", {
      expectedRevision: configuration.revision, profiles
    }, {}).error.code, "unsupported-model-family");
    assert.deepEqual(f.store.loadWorkingData(), saved);
  }
});

test("model changes preserve pending request attribution and completed proof while subsequent checks use SQL settings", t => {
  const f = fixture(t);
  const pending = beginCheck(f.store);
  const profiles = structuredClone(workingData().modelProfiles);
  profiles.ruleEvaluation = { model: "gemini-fixture-next-check", reasoningEffort: "medium" };
  f.store.saveModelConfiguration(0, profiles);
  f.store.acceptRelationshipResult(firstKey, pending.requestId, pending.result, currentContext);
  assert.equal(f.store.getRelationshipCheck(firstKey).accepted.model, "claude-fixture-check");
  assert.deepEqual(f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: pending.comparisons
  }), { valid: true, requestId: pending.requestId });
  const next = beginCheck(f.store);
  const forged = { ...next.result, model: "claude-fixture-check" };
  assert.throws(() => f.store.acceptRelationshipResult(firstKey, next.requestId, forged, currentContext), { code: "invalid-response" });
  f.store.acceptRelationshipResult(firstKey, next.requestId, next.result, currentContext);
  assert.equal(f.store.getRelationshipCheck(firstKey).accepted.model, "gemini-fixture-next-check");
  assert.equal(f.store.getRelationshipCheck(firstKey).accepted.reasoningEffort, "medium");
});

test("runtime selection reads SQL on every request while model-only changes leave evidence authority unchanged", t => {
  const catalogBytes = readFileSync(new URL("../../copilot-rule-catalog/instruction-catalog.json", import.meta.url));
  const protectedBytes = readFileSync(new URL("../../copilot-rule-catalog/protected-rules.json", import.meta.url));
  const catalog = JSON.parse(catalogBytes);
  const protectedRules = JSON.parse(protectedBytes);
  const data = JSON.parse(JSON.stringify(workingData())
    .replaceAll(relatedId, catalog.rules.find(rule => rule.status === "active").id)
    .replaceAll(protectedId, protectedRules.rules[0].id));
  data.catalogSha256 = createHash("sha256").update(catalogBytes).digest("hex");
  data.protectedRulesSha256 = createHash("sha256").update(protectedBytes).digest("hex");
  data.catalogRuleStates = [
    ...catalog.rules.map(({ id, status }) => ({ id, status })),
    ...protectedRules.rules.map(({ id }) => ({ id, status: "protected" }))
  ];
  for (const rule of data.rules) rule.baseline.catalogContentSha256 = data.catalogSha256;
  const f = fixture(t, data);
  const script = `
    Import-Module $env:WORKING_STORE_TEST_ASSISTANCE -Force
    Import-Module $env:WORKING_STORE_TEST_RELATIONSHIPS -Force -DisableNameChecking
    @{
      assistance = Get-RuleAssistanceRuntime -RepositoryRoot $env:WORKING_STORE_TEST_ROOT -EvaluatorCommand 'synthetic-evaluator' -WorkingDatabasePath $env:WORKING_STORE_TEST_DATABASE
      relationships = Get-RelationshipReviewRuntime -RepositoryRoot $env:WORKING_STORE_TEST_ROOT -WorkingDatabasePath $env:WORKING_STORE_TEST_DATABASE
    } | ConvertTo-Json -Depth 5 -Compress
  `;
  const runtime = () => JSON.parse(execFileSync("pwsh", ["-NoProfile", "-Command", script], {
    encoding: "utf8", env: {
      ...process.env, WORKING_STORE_TEST_DATABASE: f.path,
      WORKING_STORE_TEST_ROOT: fileURLToPath(new URL("../../../", import.meta.url)),
      WORKING_STORE_TEST_ASSISTANCE: fileURLToPath(new URL("../modules/workbench/RuleAssistance.psm1", import.meta.url)),
      WORKING_STORE_TEST_RELATIONSHIPS: fileURLToPath(new URL("../modules/workbench/RelationshipReview.psm1", import.meta.url))
    }
  }));
  const before = runtime();
  assert.equal(before.assistance.model, "gpt-fixture-chat");
  assert.equal(before.relationships.model, "claude-fixture-check");
  const profiles = {
    default: { model: "gpt-fixture-next-chat", reasoningEffort: "medium" },
    ruleEvaluation: { model: "gemini-fixture-next-check", reasoningEffort: "low" }
  };
  f.store.saveModelConfiguration(0, profiles);
  const after = runtime();
  for (const [role, profile] of [["assistance", profiles.default], ["relationships", profiles.ruleEvaluation]]) {
    assert.equal(after[role].model, profile.model);
    assert.equal(after[role].reasoningEffort, profile.reasoningEffort);
    assert.equal(after[role].authoritySha256, before[role].authoritySha256);
  }
  const launcher = fileURLToPath(new URL("../Start-RuleWorkbench.ps1", import.meta.url));
  for (const argument of ["-Model", "-AssessmentReasoningEffort"]) {
    const rejected = spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-File", launcher,
      "-WorkingDatabasePath", f.path, "-StageOnly", "-NoLaunch", argument, "fixture-override"
    ], { encoding: "utf8", timeout: 30000 });
    assert.ifError(rejected.error);
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stderr, /parameter cannot be found/);
  }
  assert.deepEqual(f.store.getModelProfiles(), profiles);
});

function beginCheck(store, candidateKey = firstKey) {
  const requestId = randomUUID();
  const comparisons = [
    { id: firstId, status: "proposed", text: store.getDecision(firstKey).proposedText },
    { id: secondId, status: "proposed", text: store.getDecision(secondKey).proposedText },
    { id: relatedId, status: "active", text: "Preserve separately scoped guidance." },
    { id: protectedId, status: "protected", text: "Only maintainers approve rule changes." }
  ];
  const snapshotKey = "d".repeat(64);
  const inputSha256 = "e".repeat(64);
  store.beginRelationshipCheck({
    candidateKey, requestId, authoritySha256, snapshotKey, inputSha256, comparisonRules: comparisons
  });
  const result = {
    schemaVersion: 1, requestId, candidateKey, authoritySha256, snapshotKey, inputSha256,
    changedRuleIds: [store.getDecision(candidateKey).proposedHostedRuleId], removedRuleIds: [], effectiveRuleIds: comparisons.map(rule => rule.id),
    comparisonRules: comparisons.map(({ id, text }) => ({ id, text })),
    ...store.getModelProfiles().ruleEvaluation, elapsedMilliseconds: 20, findings: []
  };
  return { requestId, result, comparisons };
}

function decisionChanges(store, candidateKey, rationale = "Keep this explicitly scoped proposal.") {
  const saved = store.getDecision(candidateKey);
  return {
    candidateKey, expectedRevision: saved.revision,
    decision: {
      action: "add", rationale, inPlan: true, planMembershipSource: "manual",
      retireHostedRuleIds: [], implementationModels: saved.implementationModels
    }
  };
}

function bulkChanges(store, keys = [firstKey, secondKey], action = "add", operationId = randomUUID()) {
  return {
    operationId, action,
    entries: keys.map(key => {
      const entry = decisionChanges(store, key);
      entry.decision.action = store.getOriginalBaseline(key).action;
      entry.decision.planMembershipSource = "bulk";
      entry.decision.bulkOperationId = operationId;
      return entry;
    })
  };
}

test("working entities use integer primary and foreign keys while business identifiers round-trip", t => {
  const f = fixture(t);
  const change = decisionChanges(f.store, firstKey);
  change.decision.retireHostedRuleIds = [relatedId];
  f.store.saveDecisions([change]);
  const database = new DatabaseSync(f.path);
  try {
    database.exec("PRAGMA foreign_keys = ON");
    const tables = database.prepare(
      "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all();
    const columns = new Map(tables.map(table => [table.name,
      database.prepare(`PRAGMA table_xinfo("${table.name}")`).all()]));
    for (const table of tables) {
      const primary = columns.get(table.name).filter(column => column.pk > 0);
      assert.deepEqual(primary.map(column => ({ name: column.name, type: column.type })),
        [{ name: "id", type: "INTEGER" }], table.name);
      for (const foreign of database.prepare(`PRAGMA foreign_key_list("${table.name}")`).all()) {
        assert.equal(columns.get(table.name).find(column => column.name === foreign.from).type,
          "INTEGER", `${table.name}.${foreign.from}`);
        const referenced = columns.get(foreign.table).find(column => column.name === foreign.to);
        assert.equal(referenced.type, "INTEGER", `${foreign.table}.${foreign.to}`);
        if (foreign.seq === 0) assert.equal(referenced.pk, 1, `${foreign.table}.${foreign.to}`);
      }
    }
    const retirement = database.prepare(`SELECT s.decision_id, s.rule_reference_id, r.rule_id
      FROM decision_retirements s JOIN rule_references r ON r.id = s.rule_reference_id`).get();
    assert.equal(Number.isSafeInteger(retirement.decision_id), true);
    assert.equal(Number.isSafeInteger(retirement.rule_reference_id), true);
    assert.equal(retirement.rule_id, relatedId);
    assert.throws(() => database.prepare(
      `INSERT INTO decision_models (decision_id, position, implementation_model_id)
        VALUES (-1, 0, (SELECT id FROM implementation_models WHERE name = 'typed'))`).run(),
    /FOREIGN KEY constraint failed/);
    assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    database.close();
  }
  f.reopen();
  assert.deepEqual(f.store.getDecision(firstKey).retireHostedRuleIds, [relatedId]);
  assert.equal(f.store.getDecision(firstKey).candidateKey, firstKey);
  assert.equal(f.store.getDecision(firstKey).proposedHostedRuleId, firstId);
});

test("full source views, independent member assessments and recommendations round-trip without losing context", t => {
  const data = workingData();
  Object.assign(data.rules[0].source, {
    text: "# Scoped Evidence\n\n- Keep this condition.\n  - Except for the separately documented case.",
    priorText: "The earlier scoped passage.", surface: "implementation",
    rationale: "Preserve the condition and its nested exception.",
    revision: { repository: "example/provider", configuredRef: "main", resolvedCommit: "a".repeat(40) },
    evidence: ["Second supporting passage.", "First supporting passage."], sourceIds: ["earlier-source-z", "earlier-source-a"]
  });
  data.rules[0].members[0].source = structuredClone(data.rules[0].source);
  const sibling = structuredClone(data.rules[1].members[0]);
  sibling.source.surface = "testing";
  sibling.source.evidence = [];
  sibling.source.revision = { resolvedCommit: "b".repeat(40) };
  sibling.assessment.relatedHostedCoverage = [];
  sibling.assessment.selectionFactors.redundancy = 4;
  sibling.meaningCoverageRationale = "The second source supplies a separate condition, not the synthesized assessment.";
  data.rules[0].members.push(sibling);
  data.rules[0].recommendation.sourceRelationships.push({
    sourceDefinitionId: "maintainer-proposals", sourceId: data.rules[1].sourceId,
    relationshipKind: "included", rationale: "Include the separately assessed condition."
  });
  data.rules[0].recommendation.relatedHostedCoverage = [{
    hostedRuleId: secondId, relationship: "assessment-extends-hosted", rationale: "The recommendation includes this narrower scope."
  }];
  data.rules[0].recommendation.provenance = ["local-safeguard", "confirmed-maintainer-convention"];
  data.rules[0].recommendation.evidenceIds = ["example-evidence-z", "example-evidence-a"];
  data.rules[0].recommendation.retireHostedRuleIds = [relatedId];
  data.rules[0].baseline.retireHostedRuleIds = [relatedId];
  data.rules[1].source.evidence = [];
  data.rules[1].source.sourceIds = [];
  delete data.rules[1].assessment.evaluatedAt;
  delete data.rules[1].assessment.evaluator;
  data.issueSourceFiles.reverse();
  const inputs = displayInputs(data);
  const f = fixture(t, null);
  f.store.initializeFromDisplay(inputs);
  const saved = f.store.loadWorkingData();
  f.reopen();
  assert.deepEqual(f.store.loadWorkingData(), saved);
  assert.deepEqual(saved.displayEvidence.candidates, inputs.display.candidates);
  assert.deepEqual(saved.displayEvidence.sourceFiles, inputs.display.sourceFiles);
  assert.deepEqual(saved.ruleIssues, inputs.ruleIssues);
  assert.deepEqual(saved.decisions[0].implementationModels, ["legacy", "typed"]);
  assert.deepEqual(saved.displayEvidence.candidates[0].recommendation.implementationModels, ["typed"]);
  const artifacts = {
    display: { ...inputs.display, ...saved.displayEvidence },
    ruleIssues: saved.ruleIssues
  };
  const result = execFileSync("pwsh", ["-NoProfile", "-Command", `
    $ErrorActionPreference = 'Stop'
    $artifacts = [Console]::In.ReadToEnd() | ConvertFrom-Json -DateKind String
    foreach ($entry in @(
      @{ Name = 'display'; Schema = '.\\hosted_copilot\\NewContracts\\workbench\\workbench-display-v4.schema.json' },
      @{ Name = 'ruleIssues'; Schema = '.\\hosted_copilot\\NewContracts\\workbench\\workbench-rule-issues-v4.schema.json' }
    )) {
      if (-not (($artifacts.($entry.Name) | ConvertTo-Json -Depth 100) | Test-Json -SchemaFile $entry.Schema)) {
        throw 'Loaded synthetic evidence does not satisfy its owning v4 schema'
      }
    }
    Write-Output 'Loaded display and Rule Issues satisfy v4 schemas'
  `], { input: JSON.stringify(artifacts), encoding: "utf8" });
  assert.equal(result.trim(), "Loaded display and Rule Issues satisfy v4 schemas");
});

test("removed source evidence does not invent a current inventory binding", t => {
  const data = workingData();
  data.sourceFiles.shift();
  data.issueSourceFiles.shift();
  data.rules[0].source.transition = "removed";
  data.rules[0].members[0].source.transition = "removed";
  const f = fixture(t, data);
  f.reopen();
  const saved = f.store.loadWorkingData();
  assert.deepEqual(saved.displayEvidence.candidates[0].source, data.rules[0].source);
  assert.deepEqual(saved.displayEvidence.candidates[0].members, data.rules[0].members);
  assert.deepEqual(saved.displayEvidence.candidates[0].recommendation.sourceRelationships, data.rules[0].recommendation.sourceRelationships);
  assert.deepEqual(saved.displayEvidence.sourceFiles, data.sourceFiles);
  assert.equal(f.store.getOriginalBaseline(firstKey).sourceHash, data.rules[0].source.contentSha256);
  const database = new DatabaseSync(f.path);
  try {
    const passage = database.prepare("SELECT source_file_id FROM source_passages WHERE source_key = ?").get(data.rules[0].sourceId);
    assert.equal(passage.source_file_id, null);
    assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    database.close();
  }
});

test("imported Rule Issue wording variants and ordered associations remain advisory", t => {
  const data = workingData();
  const protectedIssue = structuredClone(data.issues[0]);
  Object.assign(protectedIssue, {
    id: "example-protected-conflict", classification: "protected-conflict", blocking: true,
    ruleIds: [protectedId, firstId], protectedRuleIds: [protectedId],
    rules: [
      { ...protectedIssue.rules[0], disposition: "review" },
      { id: protectedId, status: "protected", disposition: "keep", text: catalogContext.rules[1].text, candidateKeys: [] }
    ],
    relationships: [{
      sourceRuleId: firstId, relatedRuleId: protectedId, relationship: "conflicts", kind: "contradiction",
      rationale: "The proposal must preserve maintainer authority.", candidateKey: firstKey
    }],
    wording: { status: "canonical", label: "Canonical Protected Wording", presentation: "section", text: catalogContext.rules[1].text, sourceRuleId: protectedId },
    recommendedMaintainerAction: { summary: "Keep protected wording and review the proposal.", operations: [] }
  });
  const unresolved = structuredClone(data.issues[0]);
  unresolved.id = "example-unresolved-overlap";
  unresolved.candidateKeys = [secondKey, firstKey];
  unresolved.rules[0].candidateKeys = [firstKey, secondKey];
  unresolved.wording = { status: "unresolved", label: "Consolidated Wording Unresolved", presentation: "section", reason: "Separate conditions require a maintainer decision." };
  unresolved.recommendedMaintainerAction.operations[0].retireHostedRuleIds = [relatedId];
  data.issues = [protectedIssue, unresolved, data.issues[0]];
  data.issueIds = data.issues.map(issue => issue.id);
  const f = fixture(t, data);
  f.reopen();
  assert.deepEqual(f.store.loadWorkingData().ruleIssues.issues, data.issues);
  for (const key of [firstKey, secondKey]) {
    assert.equal(f.store.getDecision(key).action, "no-change");
    assert.equal(f.store.getDecision(key).hasSavedEdits, false);
    assert.equal(f.store.getDecision(key).inPlan, false);
    assert.deepEqual(f.store.getDecision(key).retireHostedRuleIds, []);
  }
});

test("incomplete intake and cross-candidate or cross-issue evidence reject atomically without replacing saved work", t => {
  const f = fixture(t, null);
  for (const invalidate of [
    data => { data.rules[0].members = []; },
    data => { data.rules[0].members[0].source.contentSha256 = "f".repeat(64); },
    data => { data.rules[0].source.transition = "unknown"; },
    data => { data.rules[0].source.revision = { resolvedCommit: "a".repeat(40), repository: "example/provider" }; },
    data => { data.rules[0].source.unpersistedContext = "Must not be silently lost."; },
    data => { data.rules[0].recommendation.sourceRelationships[0].sourceId = data.rules[1].sourceId; },
    data => { data.issues[0].relationships[0].candidateKey = secondKey; },
    data => { data.issues[0].wording.sourceRuleId = protectedId; },
    data => { data.issues[0].protectedRuleIds = [firstId]; },
    data => { data.issues[0].recommendedMaintainerAction.operations[0].candidateKey = secondKey; },
    data => { data.issues[0].wording.reason = "Cannot add an unresolved reason to selected wording."; },
    data => { data.issues[0].assessmentSummary = "x".repeat(601); }
  ]) {
    const data = workingData();
    invalidate(data);
    assert.throws(() => f.store.initializeWorkingData(data), { code: "invalid-input" });
    const database = new DatabaseSync(f.path);
    try {
      for (const table of ["working_set", "source_files", "source_passages", "candidate_members", "recommendations", "rule_issues", "audits"]) {
        assert.equal(database.prepare(`SELECT count(*) AS count FROM ${table}`).get().count, 0, table);
      }
    } finally {
      database.close();
    }
  }
  f.store.initializeWorkingData(workingData());
  const saved = f.store.loadWorkingData();
  assert.throws(() => f.store.initializeFromDisplay(displayInputs()), { code: "conflict" });
  assert.deepEqual(f.store.loadWorkingData(), saved);
});

test("raw display initialization preserves existing mapped model defaults rather than recommendation models", t => {
  const inputs = displayInputs();
  const mappedId = "IMPL-SCOPE-001";
  inputs.display.catalog.rules[0].id = mappedId;
  inputs.display.catalog.rules[0].implementationModels = ["framework"];
  inputs.display.catalog.rules[0].placements[0].surfaceId = "implementation";
  for (const candidate of inputs.display.candidates) {
    for (const assessment of [candidate.assessment, ...candidate.members.map(member => member.assessment)]) {
      assessment.relatedHostedCoverage.forEach(related => { related.hostedRuleId = mappedId; });
    }
    candidate.recommendation.relatedHostedCoverage.forEach(related => { related.hostedRuleId = mappedId; });
  }
  inputs.display.candidates[0].catalogMapping = { state: "active", hostedRuleId: mappedId };
  Object.assign(inputs.display.candidates[0].recommendation, {
    action: "update", hostedId: mappedId, targetHostedId: mappedId, idState: "existing"
  });
  inputs.ruleIssues.issues = [];
  const f = fixture(t, null);
  const badBinding = structuredClone(inputs);
  badBinding.ruleIssues.sourceFiles[0].contentSha256 = "f".repeat(64);
  assert.throws(() => f.store.initializeFromDisplay(badBinding), { code: "invalid-input" });
  f.store.initializeFromDisplay(inputs);
  f.reopen();
  assert.deepEqual(f.store.getDecision(firstKey).implementationModels, ["framework"]);
  assert.deepEqual(f.store.getOriginalBaseline(firstKey).implementationModels, ["framework"]);
  assert.deepEqual(f.store.loadWorkingData().displayEvidence.candidates, inputs.display.candidates);
});

test("loading all working data preserves saved ownership, overrides, checks, conversation targets and audit context", t => {
  const data = workingData();
  data.rules[1].assessment.hostedApplicable = false;
  const f = fixture(t, data);
  f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey]), catalogContext);
  f.store.saveApplicabilityOverride({
    candidateKey: secondKey, expectedDecisionRevision: 0, expectedOverrideRevision: null,
    rationale: "Use only the supported narrower scope."
  }, maintainerIdentity);
  const check = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, check.requestId, check.result, currentContext);
  for (const [viewKind, targetKey] of [["candidate-sources", firstKey], ["rule-issues", "example-overlap"]]) {
    f.store.saveComposer({ viewKind, targetKey, conversationId: null, expectedRevision: 0, input: `Review the ${viewKind} evidence.` });
  }
  const saved = f.store.loadWorkingData();
  f.reopen();
  assert.deepEqual(f.store.loadWorkingData(), saved);
  assert.equal(saved.decisions[0].planMembershipSource, "bulk");
  assert.equal(saved.decisions[0].hasSavedEdits, true);
  assert.equal(saved.applicabilityOverrides[1].override.rationale, "Use only the supported narrower scope.");
  assert.deepEqual(saved.relationshipChecks[0].accepted, f.store.getRelationshipCheck(firstKey).accepted);
  assert.deepEqual(f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: check.comparisons
  }), { valid: true, requestId: check.requestId });
  assert.deepEqual(saved.conversations.map(conversation => conversation.targetKey), [firstKey, "example-overlap"]);
  assert.deepEqual(saved.modelProfiles, data.modelProfiles);
  assert.deepEqual(saved.ruleIssues.issues, data.issues);
  assert.ok(saved.audits.every(audit => audit.comment.length > 0 && Array.isArray(audit.items)));
});

test("opening an earlier standalone schema fails explicitly without migrating or overwriting it", t => {
  const f = fixture(t);
  const oldPath = join(f.path, "..", "earlier-schema.sqlite");
  const database = new DatabaseSync(oldPath);
  database.exec("CREATE TABLE saved_marker (id INTEGER PRIMARY KEY, text TEXT); INSERT INTO saved_marker VALUES (1, 'Preserve saved work'); PRAGMA user_version = 4");
  database.close();
  assert.throws(() => new SqliteWorkingStore(oldPath), { code: "unsupported-schema" });
  assert.equal(invokeBridge(oldPath, "upgrade-schema", {}, {}).error.code, "unsupported-schema");
  const preserved = new DatabaseSync(oldPath);
  try {
    assert.equal(preserved.prepare("PRAGMA user_version").get().user_version, 4);
    assert.equal(preserved.prepare("SELECT text FROM saved_marker").get().text, "Preserve saved work");
  } finally {
    preserved.close();
  }
});

test("findings reference comparisons from their own result and replacement clears only old result evidence", t => {
  const f = fixture(t);
  const first = beginCheck(f.store);
  first.result.findings = [{
    ruleId: firstId, relatedRuleId: relatedId, relationship: "partial-overlap",
    ruleQuote: "scope", relatedQuote: "separately scoped", relatedText: first.comparisons[2].text,
    rationale: "The passages overlap within this exact comparison."
  }];
  f.store.acceptRelationshipResult(firstKey, first.requestId, first.result, currentContext);
  f.reopen();
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings, first.result.findings);
  const otherRequestId = randomUUID();
  f.store.beginRelationshipCheck({
    candidateKey: secondKey, requestId: otherRequestId, authoritySha256,
    snapshotKey: first.result.snapshotKey, inputSha256: first.result.inputSha256, comparisonRules: first.comparisons
  });
  f.store.acceptRelationshipResult(secondKey, otherRequestId, {
    ...first.result, requestId: otherRequestId, candidateKey: secondKey, changedRuleIds: [secondId], findings: []
  }, currentContext);
  const other = f.store.getRelationshipCheck(secondKey);
  const database = new DatabaseSync(f.path);
  try {
    database.exec("PRAGMA foreign_keys = ON");
    const subject = database.prepare(`SELECT c.id, c.check_result_id FROM check_comparisons c
      JOIN check_results r ON r.id = c.check_result_id WHERE r.request_id = ? AND c.position = 0`).get(first.requestId);
    const related = database.prepare(`SELECT c.id, c.check_result_id FROM check_comparisons c
      JOIN check_results r ON r.id = c.check_result_id WHERE r.request_id = ? AND c.position = 1`).get(otherRequestId);
    assert.throws(() => database.prepare(`INSERT INTO check_findings
      (check_result_id, position, subject_comparison_id, related_comparison_id, relationship_kind_id, rule_quote, related_quote, rationale)
      VALUES (?, 0, ?, ?, (SELECT id FROM relationship_kinds WHERE name = 'partial-overlap'),
        'scope', 'scope', 'An invalid cross-result association.')`)
      .run(related.check_result_id, subject.id, related.id), /FOREIGN KEY constraint failed/);
  } finally {
    database.close();
  }
  const replacement = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, replacement.requestId, replacement.result, currentContext);
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings, []);
  assert.deepEqual(f.store.getRelationshipCheck(secondKey), other);
});

const overlapContext = { ...catalogContext, authoritySha256, identity: maintainerIdentity };

function saveCheckedFindings(store, pairs, candidateKey = firstKey) {
  const check = beginCheck(store, candidateKey);
  const ruleId = check.result.changedRuleIds[0];
  const ruleQuote = check.comparisons.find(rule => rule.id === ruleId).text;
  check.result.findings = pairs.map(([relatedRuleId, relationship = "partial-overlap"]) => {
    const relatedText = check.comparisons.find(rule => rule.id === relatedRuleId).text;
    return { ruleId, relatedRuleId, relationship, ruleQuote, relatedQuote: relatedText, relatedText,
      rationale: "These exact passages share this tested relationship." };
  });
  store.acceptRelationshipResult(candidateKey, check.requestId, check.result, currentContext);
  const args = check.result.findings.map(({ relatedRuleId, relatedText }) =>
    ({ candidateKey, requestId: check.requestId, ruleId, relatedRuleId, relatedText }));
  return { ...check, args };
}

test("Keep Both retains exact evidence after restart without clearing another finding or missing coverage", t => {
  const f = fixture(t);
  f.store.saveDecisions([decisionChanges(f.store, firstKey), decisionChanges(f.store, secondKey)]);
  const { args, result, comparisons } = saveCheckedFindings(f.store, [[relatedId], [secondId]]);
  const verify = requiredRules => f.store.verifyRelationshipCheck({ ...currentContext, candidateKey: firstKey, requiredRules });
  assert.throws(() => verify(comparisons), { code: "unresolved-findings" });
  const first = invokeBridge(f.path, "accept-overlap", { ...args[0], note: "Keep both scopes explicit." }, overlapContext);
  assert.equal(first.ok, true);
  assert.throws(() => f.store.beginRelationshipCheck({
    candidateKey: secondKey, requestId: result.requestId, authoritySha256, snapshotKey: result.snapshotKey,
    inputSha256: result.inputSha256, comparisonRules: comparisons
  }), { code: "conflict" });
  const expected = [{ ...result.findings[0], keepBoth: { note: "Keep both scopes explicit." } }, result.findings[1]];
  f.reopen();
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings, expected);
  assert.deepEqual(f.store.loadWorkingData().relationshipChecks[0].accepted.findings, expected);
  assert.throws(() => verify(comparisons), { code: "unresolved-findings" });
  assert.equal(verify(comparisons.filter(rule => rule.id !== secondId)).valid, true);
  assert.throws(() => verify([...comparisons.filter(rule => rule.id !== secondId),
    { id: secondId, text: "A new version not covered." }]), { code: "incomplete-check" });
  f.store.acceptOverlap(args[1], overlapContext);
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings[1].keepBoth, { note: "" });
  assert.equal(verify(comparisons).valid, true);
  const replacement = saveCheckedFindings(f.store, [[relatedId], [secondId]]);
  assert.throws(() => f.store.acceptOverlap(args[0], overlapContext), { code: "conflict" });
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings, replacement.result.findings);
  assert.throws(() => verify(comparisons), { code: "unresolved-findings" });
});

test("Keep Both rejects stale, protected, non-overlap and unowned requests without changing evidence", t => {
  const f = fixture(t);
  f.store.saveDecisions([decisionChanges(f.store, firstKey)]);
  const checked = saveCheckedFindings(f.store, [[relatedId, "conflicts"], [secondId, "equivalent"], [protectedId]]);
  for (const args of checked.args) assert.throws(() => f.store.acceptOverlap(args, overlapContext));
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings, checked.result.findings);
  const { args: [exact] } = saveCheckedFindings(f.store, [[relatedId]]);
  const before = f.store.loadWorkingData();
  for (const [changes, context, code] of [
    [{ requestId: randomUUID() }, overlapContext, "conflict"],
    [{ candidateKey: secondKey }, overlapContext, "stale-check"],
    [{ ruleId: secondId }, overlapContext, "conflict"],
    [{ relatedText: `${exact.relatedText} ` }, overlapContext, "conflict"],
    [{ note: "x".repeat(501) }, overlapContext, "invalid-input"],
    [{ identity: maintainerIdentity }, overlapContext, "invalid-input"],
    [{ relationship: "partial-overlap" }, overlapContext, "invalid-input"],
    [{}, { ...overlapContext, identity: { ...maintainerIdentity, isCodeOwner: false } }, "unauthorized"],
    [{}, { ...overlapContext, authoritySha256: "f".repeat(64) }, "stale-check"],
    [{}, { ...overlapContext, rules: [] }, "context-changed"]
  ]) {
    assert.throws(() => f.store.acceptOverlap({ ...exact, ...changes }, context), { code });
  }
  assert.deepEqual(f.store.loadWorkingData(), before);
  f.store.acceptOverlap(exact, overlapContext);
  assert.throws(() => f.store.acceptOverlap({ ...exact, note: "Stale replacement." }, overlapContext), { code: "conflict" });
  const pending = beginCheck(f.store);
  assert.throws(() => f.store.acceptOverlap(exact, overlapContext), { code: "stale-check" });
  f.store.failRelationshipCheck(firstKey, pending.requestId, "deadline");
  assert.throws(() => f.store.verifyRelationshipCheck({ candidateKey: firstKey, ...currentContext,
    requiredRules: pending.comparisons }), { code: "stale-check" });
  assert.throws(() => f.store.acceptOverlap(exact, overlapContext), { code: "stale-check" });
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings[0].keepBoth, { note: "" });
});

test("Keep Both requires both exact projected wordings including Plan additions and linked retirements", t => {
  const f = fixture(t);
  const { args: [catalogPair, planPair] } = saveCheckedFindings(f.store, [[relatedId], [secondId]]);
  assert.throws(() => f.store.acceptOverlap(catalogPair, overlapContext), { code: "context-changed" });
  const mutation = decisionChanges(f.store, firstKey);
  mutation.decision.retireHostedRuleIds = [relatedId];
  f.store.saveDecisions([mutation]);
  assert.throws(() => f.store.acceptOverlap(catalogPair, overlapContext), { code: "context-changed" });
  assert.throws(() => f.store.acceptOverlap(planPair, overlapContext), { code: "context-changed" });
  f.store.saveDecisions([decisionChanges(f.store, secondKey)]);
  f.store.saveWording(secondKey, f.store.getDecision(secondKey).revision, `${planPair.relatedText}\u00ad`);
  assert.throws(() => f.store.acceptOverlap(planPair, overlapContext), { code: "context-changed" });
  f.store.saveWording(firstKey, f.store.getDecision(firstKey).revision, "Changed subject.");
  assert.throws(() => f.store.acceptOverlap(planPair, overlapContext), { code: "stale-check" });
});

test("final Plan approval honors only the accepted finding, including when both directions were checked", t => {
  const f = fixture(t);
  f.store.saveDecisions([decisionChanges(f.store, firstKey), decisionChanges(f.store, secondKey)]);
  const forward = saveCheckedFindings(f.store, [[secondId]]);
  const reverse = saveCheckedFindings(f.store, [[firstId]], secondKey);
  const display = displayInputs().display;
  const receipts = [forward, reverse].map(({ result: { candidateKey, requestId } }) => ({ candidateKey, requestId }));
  const verify = () => {
    const proposals = f.store.loadWorkingData().decisions.map(({ candidateKey, sourceHash, action, inPlan, proposedText, retireHostedRuleIds }) =>
      ({ candidateKey, sourceHash, action, inPlan, proposedTextBase64: Buffer.from(proposedText).toString("base64"), retireHostedRuleIds }));
    const request = { schemaVersion: 1, authoritySha256, sourceFiles: display.sourceFiles, proposals, receipts };
    const script = `
      $ErrorActionPreference = 'Stop'
      $fixture = [Console]::In.ReadToEnd() | ConvertFrom-Json -Depth 100 -DateKind String
      $module = Import-Module $fixture.module -PassThru -DisableNameChecking
      & $module {
        param($fixture)
        function Get-RelationshipReviewRuntime { @{ authoritySha256 = $fixture.request.authoritySha256 } }
        function Get-WorkbenchStoreContext { @{ catalogSha256 = $fixture.display.catalog.contentSha256; protectedRulesSha256 = $fixture.display.catalog.protectedRulesContentSha256 } }
        function Get-WorkbenchRuntimeData { @{ display = $fixture.display } }
        try {
          (Test-RelationshipReviewApproval -Request $fixture.request -RepositoryRoot (Get-Location).Path -WorkingDatabasePath $fixture.path).valid
        } catch {
          if ($_.Exception.Data['RelationshipReviewCode'] -ne 'snapshot-changed') { throw }
          'blocked'
        }
      } $fixture`;
    const response = spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-Command", script], {
      input: JSON.stringify({ display, request, path: f.path,
        module: fileURLToPath(new URL("../modules/workbench/RelationshipReview.psm1", import.meta.url)) }),
      encoding: "utf8", timeout: 30000
    });
    assert.ifError(response.error);
    assert.equal(response.status, 0, response.stderr);
    return response.stdout.trim();
  };
  assert.equal(verify(), "blocked");
  f.store.acceptOverlap(forward.args[0], overlapContext);
  assert.equal(verify(), "blocked");
  f.store.acceptOverlap(reverse.args[0], overlapContext);
  assert.equal(verify(), "True");
  const conflict = saveCheckedFindings(f.store, [[firstId, "conflicts"]], secondKey);
  assert.equal(verify(), "blocked");
  receipts[1].requestId = conflict.requestId;
  assert.equal(verify(), "blocked");
});

test("all controlled working values use typed lookup FKs and reject unknown choices without replacing saved data", t => {
  const f = fixture(t);
  const database = new DatabaseSync(f.path);
  try {
    database.exec("PRAGMA foreign_keys = ON");
    const controlledColumns = {
      rule_baselines: { action_id: "rule_actions", category_id: "rule_categories" },
      original_assessments: { confidence_level_id: "confidence_levels" },
      original_assessment_surfaces: { surface_id: "assessment_surfaces" },
      original_assessment_coverage: { relationship_kind_id: "coverage_relationship_kinds" },
      applicability_overrides: { state_id: "override_states" },
      maintainer_identities: { identity_type_id: "identity_types" },
      bulk_operations: { scope_id: "bulk_scopes" },
      rule_references: { status_id: "rule_statuses" },
      baseline_models: { implementation_model_id: "implementation_models" },
      decisions: { action_id: "rule_actions", membership_source_id: "membership_sources" },
      decision_models: { implementation_model_id: "implementation_models" },
      model_profiles: { profile_kind_id: "model_profile_kinds", model_id: "models", reasoning_effort_id: "reasoning_efforts" },
      models: { family_id: "model_families", retirement_status_id: "model_retirement_statuses" },
      check_attempts: { status_id: "check_statuses", model_id: "models", reasoning_effort_id: "reasoning_efforts", failure_code_id: "failure_codes" },
      pending_comparisons: { status_id: "comparison_statuses" },
      check_results: { model_id: "models", reasoning_effort_id: "reasoning_efforts" },
      check_comparisons: { status_id: "comparison_statuses" },
      check_findings: { relationship_kind_id: "relationship_kinds" },
      conversations: { view_kind_id: "chat_view_kinds" },
      messages: { role_id: "message_roles", status_id: "message_statuses", error_code_id: "failure_codes" },
      audits: { action_id: "audit_actions", outcome_id: "audit_outcomes" }
    };
    const repeatedLabels = new Set([
      "action", "status", "role", "outcome", "model", "reasoning_effort",
      "membership_source", "relationship", "view_kind", "failure_code", "error_code"
    ]);
    for (const [table, expected] of Object.entries(controlledColumns)) {
      const columns = database.prepare(`PRAGMA table_xinfo("${table}")`).all();
      const foreignKeys = database.prepare(`PRAGMA foreign_key_list("${table}")`).all();
      for (const [name, lookup] of Object.entries(expected)) {
        assert.equal(columns.find(column => column.name === name)?.type, "INTEGER", `${table}.${name}`);
        assert.ok(foreignKeys.some(key => key.from === name && key.table === lookup && key.to === "id"),
          `${table}.${name} must reference ${lookup}.id`);
      }
      assert.equal(columns.some(column => repeatedLabels.has(column.name)), false, table);
    }
    const modelFamilies = database.prepare(`SELECT m.name, f.name AS family FROM model_profiles p
      JOIN models m ON m.id = p.model_id JOIN model_families f ON f.id = m.family_id ORDER BY f.id`).all();
    assert.deepEqual(modelFamilies.map(row => [row.name, row.family]), [
      ["gpt-fixture-chat", "GPT"], ["claude-fixture-check", "Anthropic"]
    ]);
    const before = f.store.getDecision(firstKey);
    const unknown = decisionChanges(f.store, firstKey);
    unknown.decision.action = "unregistered-action";
    assert.throws(() => f.store.saveDecisions([unknown]), { code: "invalid-input" });
    const bulk = decisionChanges(f.store, firstKey);
    bulk.decision.planMembershipSource = "bulk";
    assert.throws(() => f.store.saveDecisions([bulk]), { code: "invalid-input" });
    assert.throws(() => database.prepare("UPDATE decisions SET membership_source_id = -1").run(),
      /FOREIGN KEY constraint failed/);
    assert.deepEqual(f.store.getDecision(firstKey), before);
    assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    database.close();
  }
});

test("normalized chat view lookups preserve candidate and issue target ownership constraints", t => {
  const f = fixture(t);
  const database = new DatabaseSync(f.path);
  try {
    database.exec("PRAGMA foreign_keys = ON");
    assert.throws(() => database.prepare(`INSERT INTO conversations
      (working_set_id, view_kind_id, baseline_id, issue_reference_id, composer, composer_revision)
      VALUES (1, (SELECT id FROM chat_view_kinds WHERE name = 'candidate-sources'), NULL,
        (SELECT id FROM issue_references WHERE issue_key = 'example-overlap'), '', 0)`).run(),
    /FOREIGN KEY constraint failed/);
    assert.throws(() => database.prepare(`INSERT INTO conversations
      (working_set_id, view_kind_id, baseline_id, issue_reference_id, composer, composer_revision)
      VALUES (1, (SELECT id FROM chat_view_kinds WHERE name = 'rule-issues'),
        (SELECT id FROM rule_baselines WHERE candidate_key = ?), NULL, '', 0)`).run(firstKey),
    /FOREIGN KEY constraint failed/);
  } finally {
    database.close();
  }
  assert.equal(f.store.getConversation("candidate-sources", firstKey), null);
  assert.equal(f.store.getConversation("rule-issues", "example-overlap"), null);
});

test("integer chat identities are not reused after New Chat and reject callbacks for the cleared conversation", t => {
  const f = fixture(t);
  const original = f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "Explain this proposal."
  });
  const requestId = randomUUID();
  const pending = f.store.beginChatRequest(original.id, original.revision, requestId, "");
  f.store.acceptChatAnswer({
    conversationId: original.id, requestId, message: "Keep its explicit scope.", suggestedWording: null, elapsedMilliseconds: 10,
    model: pending.model, reasoningEffort: pending.reasoningEffort
  });
  const saved = f.store.getConversation("candidate-sources", firstKey);
  const cleared = f.store.clearConversation("candidate-sources", firstKey, saved.revision, saved.id);
  assert.equal(Number.isSafeInteger(cleared.id), true);
  assert.ok(cleared.id > original.id);
  assert.throws(() => f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: original.id,
    expectedRevision: cleared.revision, input: "A late save from the old conversation."
  }), { code: "conflict" });
  assert.throws(() => f.store.acceptChatAnswer({
    conversationId: original.id, requestId, message: "A late answer.", suggestedWording: null, elapsedMilliseconds: 10
  }), { code: "conflict" });
  const next = f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: cleared.id,
    expectedRevision: cleared.revision, input: "A new question."
  });
  const nextPending = f.store.beginChatRequest(next.id, next.revision, randomUUID(), "");
  assert.equal(Number.isSafeInteger(nextPending.messageId), true);
  assert.ok(nextPending.messageId > pending.messageId);
});

test("configuration updates are normalized, atomic, revision guarded and durable", t => {
  const f = fixture(t);
  const initial = f.store.getModelConfiguration();
  const check = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, check.requestId, check.result, currentContext);
  const profiles = structuredClone(initial.profiles);
  profiles.ruleEvaluation.model = "gemini-fixture-next-check";
  const saved = f.store.saveModelConfiguration(initial.revision, profiles);
  assert.equal(saved.revision, initial.revision + 1);
  assert.throws(() => f.store.saveModelConfiguration(initial.revision, initial.profiles), { code: "conflict" });
  const invalid = structuredClone(profiles);
  invalid.default.model = "gpt-fixture-rolled-back";
  invalid.ruleEvaluation.reasoningEffort = "unsupported";
  assert.throws(() => f.store.saveModelConfiguration(saved.revision, invalid), { code: "invalid-input" });
  assert.deepEqual(f.store.getModelConfiguration(), saved);
  f.reopen();
  assert.deepEqual(f.store.getModelConfiguration(), saved);
  assert.ok(f.store.getRelationshipCheck(firstKey).accepted);
  assert.deepEqual(f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: check.comparisons
  }), { valid: true, requestId: check.requestId });
});

test("resolution wording and decisions commit together and reject stale or invalid grouped changes", t => {
  const f = fixture(t);
  const unrelated = f.store.getDecision(secondKey);
  const entry = { ...decisionChanges(f.store, firstKey), proposedText: "Keep the complete condition and exception." };
  const [saved] = f.store.saveResolution([entry]);
  assert.equal(saved.proposedText, entry.proposedText);
  assert.equal(saved.rationale, entry.decision.rationale);
  assert.equal(saved.inPlan, true);
  assert.deepEqual(f.store.getDecision(secondKey), unrelated);
  assert.throws(() => f.store.saveResolution([entry]), { code: "conflict" });
  const valid = { ...decisionChanges(f.store, firstKey), proposedText: "A change that must be rolled back." };
  const invalid = { ...decisionChanges(f.store, secondKey), proposedText: "Another attempted change." };
  invalid.decision.retireHostedRuleIds = [protectedId];
  assert.throws(() => f.store.saveResolution([valid, invalid]), { code: "invalid-input" });
  assert.deepEqual(f.store.getDecision(firstKey), saved);
  assert.deepEqual(f.store.getDecision(secondKey), unrelated);
});

test("a late failure cannot invalidate an already accepted relationship check", t => {
  const f = fixture(t);
  const check = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, check.requestId, check.result, currentContext);
  const saved = f.store.getRelationshipCheck(firstKey);
  assert.throws(() => f.store.failRelationshipCheck(firstKey, check.requestId, "deadline"), { code: "conflict" });
  assert.deepEqual(f.store.getRelationshipCheck(firstKey), saved);
});

test("New Chat rejects a repeated clear against a replaced conversation even when revisions match", t => {
  const f = fixture(t);
  const original = f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "An unsent question."
  });
  const replacement = f.store.clearConversation(original.viewKind, original.targetKey, original.revision, original.id);
  const next = f.store.clearConversation(replacement.viewKind, replacement.targetKey, replacement.revision, replacement.id);
  assert.equal(next.revision, replacement.revision);
  assert.throws(() => f.store.clearConversation(
    replacement.viewKind, replacement.targetKey, replacement.revision, replacement.id
  ), { code: "conflict" });
  assert.deepEqual(f.store.getConversation(next.viewKind, next.targetKey), next);
});

test("restart recovers saved decisions and backend-validated checks without receipts or another request", t => {
  const f = fixture(t);
  f.store.saveDecisions([decisionChanges(f.store, firstKey)]);
  const saved = f.store.getDecision(firstKey);
  const { requestId, result, comparisons } = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, requestId, result, currentContext);
  const accepted = f.store.getRelationshipCheck(firstKey);
  f.reopen();
  assert.deepEqual(f.store.getDecision(firstKey), saved);
  assert.deepEqual(f.store.getRelationshipCheck(firstKey), accepted);
  assert.deepEqual(f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: comparisons
  }), { valid: true, requestId });
});

test("stale saves cannot replace newer work and grouped failures roll back all requested decisions", t => {
  const f = fixture(t);
  const stale = f.store.getDecision(firstKey);
  const peer = new SqliteWorkingStore(f.path);
  try {
    peer.saveWording(firstKey, stale.revision, "Newer explicitly saved wording.");
    assert.throws(() => f.store.saveWording(firstKey, stale.revision, "Older pending wording."), { code: "conflict" });
  } finally {
    peer.close();
  }
  const beforeFirst = f.store.getDecision(firstKey);
  const beforeSecond = f.store.getDecision(secondKey);
  assert.throws(() => f.store.saveDecisions([
    decisionChanges(f.store, firstKey), decisionChanges(f.store, secondKey, "x".repeat(501))
  ]), { code: "invalid-input" });
  assert.deepEqual(f.store.getDecision(firstKey), beforeFirst);
  assert.deepEqual(f.store.getDecision(secondKey), beforeSecond);
  f.store.saveDecisions([decisionChanges(f.store, firstKey, "x".repeat(500))]);
  assert.equal(f.store.getDecision(firstKey).rationale.length, 500);
  assert.deepEqual(f.store.getDecision(secondKey), beforeSecond);
});

test("saved proof rejects changed authority, catalog and uncovered pairs while preserving its evidence", t => {
  const f = fixture(t);
  const { requestId, result, comparisons } = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, requestId, result, currentContext);
  const accepted = f.store.getRelationshipCheck(firstKey);
  for (const context of [
    { ...currentContext, authoritySha256: "f".repeat(64) },
    { ...currentContext, catalogSha256: "f".repeat(64) },
    { ...currentContext, protectedRulesSha256: "f".repeat(64) }
  ]) assert.throws(() => f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...context, requiredRules: comparisons
  }), { code: "stale-check" });
  assert.throws(() => f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext,
    requiredRules: [...comparisons, { id: "EXAMPLE-RULE-999", text: "A newly required comparison." }]
  }), { code: "incomplete-check" });
  assert.throws(() => f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: []
  }), { code: "invalid-input" });
  assert.deepEqual(f.store.getRelationshipCheck(firstKey), accepted);
});

test("selection changes retain usable checks but successful wording changes do not revive old proof", t => {
  const f = fixture(t);
  const { requestId, result, comparisons } = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, requestId, result, currentContext);
  f.store.saveDecisions([decisionChanges(f.store, firstKey)]);
  assert.equal(f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: comparisons
  }).valid, true);
  const original = f.store.getDecision(firstKey);
  const accepted = f.store.getRelationshipCheck(firstKey).accepted;
  f.store.saveWording(firstKey, original.revision, "Different saved wording.");
  f.store.saveWording(firstKey, f.store.getDecision(firstKey).revision, original.proposedText);
  assert.equal(f.store.getRelationshipCheck(firstKey).status, "stale");
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted, accepted);
  assert.throws(() => f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: comparisons
  }), { code: "stale-check" });
});

test("failed, stale and interrupted checks retain prior evidence and cannot establish approval", t => {
  const f = fixture(t);
  const first = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, first.requestId, first.result, currentContext);
  const accepted = f.store.getRelationshipCheck(firstKey).accepted;
  const failed = beginCheck(f.store);
  f.store.failRelationshipCheck(firstKey, failed.requestId, "invalid-response");
  assert.equal(f.store.getRelationshipCheck(firstKey).status, "failed");
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted, accepted);
  const stale = beginCheck(f.store);
  f.store.saveWording(firstKey, f.store.getDecision(firstKey).revision, "Changed during checking.");
  assert.throws(() => f.store.acceptRelationshipResult(firstKey, stale.requestId, stale.result, currentContext), { code: "conflict" });
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted, accepted);
  const interrupted = beginCheck(f.store);
  f.reopen();
  const recovered = f.store.getRelationshipCheck(firstKey);
  assert.equal(recovered.status, "interrupted");
  assert.equal(recovered.requestId, interrupted.requestId);
  assert.deepEqual(recovered.accepted, accepted);
  assert.throws(() => f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: interrupted.comparisons
  }), { code: "stale-check" });
});

test("unbound or falsified checker responses and protected retirements are rejected", t => {
  const f = fixture(t);
  assert.throws(() => f.store.acceptRelationshipResult(firstKey, randomUUID(), {}, currentContext), { code: "conflict" });
  const check = beginCheck(f.store);
  assert.throws(() => f.store.acceptRelationshipResult(firstKey, check.requestId,
    { ...check.result, candidateKey: secondKey }, currentContext), { code: "invalid-response" });
  assert.equal(f.store.getRelationshipCheck(firstKey).accepted, null);
  const protectedRetirement = decisionChanges(f.store, firstKey);
  protectedRetirement.decision.retireHostedRuleIds = [protectedId];
  assert.throws(() => f.store.saveDecisions([protectedRetirement]), { code: "invalid-input" });
  const invalidAction = decisionChanges(f.store, firstKey);
  invalidAction.decision.action = "update";
  assert.throws(() => f.store.saveDecisions([invalidAction]), { code: "invalid-input" });
});

test("chat recovery preserves context ownership, unsent input and confirmed destructive New Chat", t => {
  const f = fixture(t);
  const candidate = f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "  Explain this proposal.  "
  });
  const assessment = f.store.saveComposer({
    viewKind: "assessment-results", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "Explain its assessment."
  });
  const request = f.store.beginChatRequest(candidate.id, candidate.revision, randomUUID(), "Saved wording context.");
  f.reopen();
  let restored = f.store.getConversation("candidate-sources", firstKey);
  assert.equal(restored.input, candidate.input);
  assert.equal(restored.messages[0].status, "interrupted");
  assert.equal(restored.messages[0].requestId, request.requestId);
  assert.deepEqual(f.store.getConversation("assessment-results", firstKey), assessment);
  const nextRequest = f.store.beginChatRequest(restored.id, restored.revision, randomUUID(), "Saved wording context.");
  assert.throws(() => f.store.acceptChatAnswer({
    conversationId: assessment.id, requestId: nextRequest.requestId, message: "Wrong context.", suggestedWording: null, elapsedMilliseconds: 10
  }), { code: "conflict" });
  f.store.acceptChatAnswer({
    conversationId: restored.id, requestId: nextRequest.requestId, message: "Advice for this proposal.", suggestedWording: null, elapsedMilliseconds: 10,
    model: nextRequest.model, reasoningEffort: nextRequest.reasoningEffort
  });
  restored = f.store.getConversation("candidate-sources", firstKey);
  restored = f.store.saveComposer({
    viewKind: restored.viewKind, targetKey: restored.targetKey, conversationId: restored.id,
    expectedRevision: restored.revision, input: "Unsent follow-up."
  });
  const cleared = f.store.clearConversation(restored.viewKind, restored.targetKey, restored.revision, restored.id);
  assert.notEqual(cleared.id, restored.id);
  assert.equal(cleared.input, restored.input);
  assert.deepEqual(cleared.messages, []);
  assert.deepEqual(f.store.getConversation("assessment-results", firstKey), assessment);
  assert.throws(() => f.store.saveComposer({
    viewKind: restored.viewKind, targetKey: restored.targetKey, conversationId: restored.id,
    expectedRevision: cleared.revision, input: "Late write from the deleted conversation."
  }), { code: "conflict" });
});

test("chat failures preserve newer composer input rather than restoring an older submitted question", t => {
  const f = fixture(t);
  const original = f.store.saveComposer({
    viewKind: "rule-issues", targetKey: "example-overlap", conversationId: null, expectedRevision: 0, input: "Explain this issue."
  });
  const request = f.store.beginChatRequest(original.id, original.revision, randomUUID(), "");
  const pending = f.store.getConversation(original.viewKind, original.targetKey);
  const newer = f.store.saveComposer({
    viewKind: pending.viewKind, targetKey: pending.targetKey, conversationId: pending.id,
    expectedRevision: pending.revision, input: "A newer unsent question."
  });
  f.store.failChatRequest(original.id, request.requestId, "service-unavailable");
  const recovered = f.store.getConversation(original.viewKind, original.targetKey);
  assert.equal(recovered.input, newer.input);
  assert.equal(recovered.messages[0].status, "failed");
});

test("chat captures SQL attribution once, rejects mismatched answers and preserves it across configuration changes and reopen", t => {
  const f = fixture(t);
  const composer = f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "Explain this proposal."
  });
  const request = f.store.beginChatRequest(composer.id, composer.revision, randomUUID(), "Saved wording.");
  const initialProfile = workingData().modelProfiles.default;
  assert.equal(request.model, initialProfile.model);
  assert.equal(request.reasoningEffort, initialProfile.reasoningEffort);
  const configuration = f.store.getModelConfiguration();
  configuration.profiles.default = { model: "gpt-fixture-next-chat", reasoningEffort: "medium" };
  f.store.saveModelConfiguration(configuration.revision, configuration.profiles);
  const answer = {
    conversationId: request.conversationId, requestId: request.requestId,
    message: "Keep the supported scope.", suggestedWording: null, elapsedMilliseconds: 125,
    model: request.model, reasoningEffort: request.reasoningEffort
  };
  for (const mismatch of [
    { model: configuration.profiles.default.model },
    { reasoningEffort: configuration.profiles.default.reasoningEffort },
    { model: undefined, reasoningEffort: undefined }
  ]) {
    assert.throws(() => f.store.acceptChatAnswer({ ...answer, ...mismatch }), { code: "invalid-response" });
    const pending = f.store.getConversation(composer.viewKind, composer.targetKey);
    assert.equal(pending.messages.length, 1);
    assert.equal(pending.messages[0].status, "pending");
  }
  f.store.acceptChatAnswer(answer);
  const accepted = f.store.getConversation(composer.viewKind, composer.targetKey);
  f.reopen();
  assert.deepEqual(f.store.getConversation(composer.viewKind, composer.targetKey), accepted);
  for (const message of accepted.messages) {
    assert.equal(message.model, initialProfile.model);
    assert.equal(message.reasoningEffort, initialProfile.reasoningEffort);
  }
  const nextComposer = f.store.saveComposer({
    viewKind: composer.viewKind, targetKey: composer.targetKey, conversationId: accepted.id,
    expectedRevision: accepted.revision, input: "Explain the next question."
  });
  const next = f.store.beginChatRequest(nextComposer.id, nextComposer.revision, randomUUID(), "Saved wording.");
  assert.equal(next.model, configuration.profiles.default.model);
  assert.equal(next.reasoningEffort, configuration.profiles.default.reasoningEffort);
});

function schemaFiveFixture(t) {
  const f = fixture(t);
  f.store.saveWording(firstKey, 0, "Preserve this explicitly saved wording.");
  f.store.saveBulkDecisions(bulkChanges(f.store, [secondKey]), catalogContext);
  const check = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, check.requestId, check.result, currentContext);
  const composer = f.store.saveComposer({
    viewKind: "candidate-sources", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "Explain the saved scope."
  });
  const request = f.store.beginChatRequest(composer.id, composer.revision, randomUUID(), "Saved wording.");
  f.store.acceptChatAnswer({
    conversationId: composer.id, requestId: request.requestId, message: "Retain its supported scope.",
    suggestedWording: "Retain this scope.", elapsedMilliseconds: 25,
    model: request.model, reasoningEffort: request.reasoningEffort
  });
  const saved = f.store.getConversation(composer.viewKind, composer.targetKey);
  f.store.saveComposer({
    viewKind: composer.viewKind, targetKey: composer.targetKey, conversationId: saved.id,
    expectedRevision: saved.revision, input: "An unsent follow-up."
  });
  const pendingComposer = f.store.saveComposer({
    viewKind: "assessment-results", targetKey: firstKey, conversationId: null, expectedRevision: 0, input: "Explain the assessment."
  });
  f.store.beginChatRequest(pendingComposer.id, pendingComposer.revision, randomUUID(), "Saved wording.");
  const configuration = f.store.getModelConfiguration();
  configuration.profiles.default = { model: "gpt-fixture-new-configuration", reasoningEffort: "medium" };
  f.store.saveModelConfiguration(configuration.revision, configuration.profiles);
  const database = new DatabaseSync(f.path);
  try {
    database.exec(`PRAGMA foreign_keys = ON;
      DROP TABLE finding_keep_both;
      ALTER TABLE messages DROP COLUMN model_id;
      ALTER TABLE messages DROP COLUMN reasoning_effort_id;
      ALTER TABLE models DROP COLUMN retirement_status_id;
      DROP TABLE model_retirement_statuses;
      DROP TABLE model_reasoning_efforts;
      ALTER TABLE chat_view_kinds DROP COLUMN model_profile_kind_id;
      DELETE FROM model_profile_kinds WHERE id >= 2;
      DELETE FROM audit_actions WHERE name = 'Upgrade Working Store';
      PRAGMA user_version = 5;`);
  } finally {
    database.close();
  }
  return f;
}

function savedSqlRows(path) {
  const database = new DatabaseSync(path);
  try {
    return Object.fromEntries(database.prepare(
      "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all().map(({ name }) => [name, database.prepare(`SELECT * FROM "${name}" ORDER BY id`).all().map(row => ({ ...row }))]));
  } finally {
    database.close();
  }
}

test("explicit schema upgrade preserves every existing row and records unknown older attribution without replay", t => {
  const f = schemaFiveFixture(t);
  const before = savedSqlRows(f.path);
  const read = invokeBridge(f.path, "model-configuration", {}, {});
  assert.equal(read.error.code, "unsupported-schema");
  assert.deepEqual(savedSqlRows(f.path), before);
  const upgraded = invokeBridge(f.path, "upgrade-schema", {}, {});
  assert.equal(upgraded.ok, true);
  assert.deepEqual(upgraded.value, { upgraded: true, previousVersion: 5, schemaVersion: 9, unattributedResponses: 1 });
  const after = savedSqlRows(f.path);
  assert.deepEqual(after.finding_keep_both, []);
  delete after.finding_keep_both;
  delete after.model_retirement_statuses;
  after.models = after.models.map(({ retirement_status_id, ...row }) => {
    assert.equal(retirement_status_id, 0);
    return row;
  });
  const newAudit = after.audits.pop();
  assert.match(newAudit.comment, /Existing work.*preserved.*attribution remains unknown/);
  assert.equal(after.audit_actions.pop().name, "Upgrade Working Store");
  assert.equal(after.audit_items.pop().item_key, "check_findings");
  assert.equal(newAudit.action_id, savedSqlRows(f.path).audit_actions.at(-1).id);
  assert.deepEqual(after.model_reasoning_efforts, []);
  delete after.model_reasoning_efforts;
  assert.deepEqual(after.model_profile_kinds.splice(2).map(row => row.name), ["chat-details", "assessment-details", "rule-issue"]);
  after.chat_view_kinds = after.chat_view_kinds.map(({ model_profile_kind_id, ...row }) => {
    assert.equal(model_profile_kind_id, row.id + 2);
    return row;
  });
  after.messages = after.messages.map(({ model_id, reasoning_effort_id, ...row }) => {
    assert.equal(model_id, null);
    assert.equal(reasoning_effort_id, null);
    return row;
  });
  assert.deepEqual(after, before);
  const chat = f.store.getConversation("candidate-sources", firstKey);
  assert.equal(chat.input, "An unsent follow-up.");
  assert.equal(chat.messages[1].model, null);
  assert.equal(chat.messages[1].reasoningEffort, null);
  const pending = f.store.getConversation("assessment-results", firstKey);
  assert.equal(pending.messages[0].status, "pending");
  f.reopen();
  assert.deepEqual(f.store.getConversation("candidate-sources", firstKey), chat);
  assert.equal(f.store.getConversation("assessment-results", firstKey).messages[0].status, "interrupted");
  const confirmed = f.store.loadWorkingData();
  assert.deepEqual(invokeBridge(f.path, "upgrade-schema", {}, {}).value,
    { upgraded: false, previousVersion: 9, schemaVersion: 9, unattributedResponses: 1 });
  assert.deepEqual(f.store.loadWorkingData(), confirmed);
});

test("failed schema upgrade rolls back added columns, version and audit together without changing saved rows", t => {
  const f = schemaFiveFixture(t);
  const before = savedSqlRows(f.path);
  const database = new DatabaseSync(f.path);
  try {
    database.exec(`CREATE TRIGGER reject_upgrade_audit BEFORE INSERT ON audits
      BEGIN SELECT RAISE(ABORT, 'synthetic audit failure'); END;`);
    const failed = invokeBridge(f.path, "upgrade-schema", {}, {});
    assert.equal(failed.ok, false);
    assert.equal(failed.error.code, "store-operation-failed");
    assert.equal(database.prepare("PRAGMA user_version").get().user_version, 5);
    assert.equal(database.prepare("PRAGMA table_info(messages)").all().some(column =>
      column.name === "model_id" || column.name === "reasoning_effort_id"), false);
    assert.deepEqual(savedSqlRows(f.path), before);
  } finally {
    database.close();
  }
});

test("schema 7 upgrade preserves every row and reference and is explicit, atomic and idempotent", t => {
  const f = fixture(t);
  cacheModelChoices(f.store, [{ model: "grok-fixture-model", reasoningEffort: "medium" }]);
  f.store.saveModelProfile(0, "chat-details", { model: "grok-fixture-model", reasoningEffort: "medium" });
  const database = new DatabaseSync(f.path);
  try {
    database.exec(`DROP TABLE finding_keep_both;
      ALTER TABLE models DROP COLUMN retirement_status_id;
      DROP TABLE model_retirement_statuses; PRAGMA user_version = 7;`);
    const before = savedSqlRows(f.path);
    assert.equal(invokeBridge(f.path, "model-selections", {}, {}).error.code, "unsupported-schema");
    assert.deepEqual(savedSqlRows(f.path), before);
    database.exec(`CREATE TRIGGER reject_upgrade_audit BEFORE INSERT ON audits
      BEGIN SELECT RAISE(ABORT, 'synthetic audit failure'); END;`);
    assert.equal(invokeBridge(f.path, "upgrade-schema", {}, {}).ok, false);
    assert.equal(database.prepare("PRAGMA user_version").get().user_version, 7);
    assert.deepEqual(savedSqlRows(f.path), before);
    database.exec("DROP TRIGGER reject_upgrade_audit");
    assert.deepEqual(invokeBridge(f.path, "upgrade-schema", {}, {}).value,
      { upgraded: true, previousVersion: 7, schemaVersion: 9, unattributedResponses: 0 });
    const after = savedSqlRows(f.path);
    assert.deepEqual(after.finding_keep_both, []);
    delete after.finding_keep_both;
    assert.deepEqual(after.model_retirement_statuses.map(row => row.name), ["None", "Retiring", "Retired"]);
    delete after.model_retirement_statuses;
    after.models = after.models.map(({ retirement_status_id, ...row }) => {
      assert.equal(retirement_status_id, 0);
      return row;
    });
    after.audits.pop();
    after.audit_items.pop();
    assert.deepEqual(after, before);
    assert.equal(database.prepare("PRAGMA foreign_key_check").all().length, 0);
    const confirmed = savedSqlRows(f.path);
    assert.equal(invokeBridge(f.path, "upgrade-schema", {}, {}).value.upgraded, false);
    assert.deepEqual(savedSqlRows(f.path), confirmed);
    f.reopen();
    assert.equal(f.store.getModelSelections().profiles["chat-details"].model, "grok-fixture-model");
  } finally { database.close(); }
});

test("schema 8 keeps checked overlaps unresolved until explicitly upgraded and individually accepted", t => {
  const f = fixture(t);
  f.store.saveDecisions([decisionChanges(f.store, firstKey)]);
  const { args: [exact], result } = saveCheckedFindings(f.store, [[relatedId]]);
  const database = new DatabaseSync(f.path);
  try {
    database.exec("DROP TABLE finding_keep_both; PRAGMA user_version = 8");
    const before = savedSqlRows(f.path);
    assert.equal(invokeBridge(f.path, "get-check", { candidateKey: firstKey }).error.code, "unsupported-schema");
    assert.deepEqual(savedSqlRows(f.path), before);
    assert.equal(invokeBridge(f.path, "upgrade-schema", {}, {}).value.schemaVersion, 9);
    const after = savedSqlRows(f.path);
    assert.deepEqual(after.finding_keep_both, []);
    delete after.finding_keep_both;
    after.audits.pop();
    after.audit_items.pop();
    assert.deepEqual(after, before);
    f.reopen();
    assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings, result.findings);
    database.exec(`CREATE TRIGGER reject_overlap_save BEFORE INSERT ON audits
      BEGIN SELECT RAISE(ABORT, 'synthetic write failure'); END;`);
    const failed = invokeBridge(f.path, "accept-overlap", exact, overlapContext);
    assert.equal(failed.error.code, "store-operation-failed");
    assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings, result.findings);
    database.exec("DROP TRIGGER reject_overlap_save");
    f.store.acceptOverlap(exact, overlapContext);
    assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
  } finally { database.close(); }
});

test("schema 6 upgrade retains recorded response attribution and saved configuration without reseeding", t => {
  const f = fixture(t);
  const composer = f.store.saveComposer({ viewKind: "candidate-sources", targetKey: firstKey,
    conversationId: null, expectedRevision: 0, input: "Explain the scope." });
  const request = f.store.beginChatRequest(composer.id, composer.revision, randomUUID(), "Saved wording.");
  f.store.acceptChatAnswer({ ...request, message: "Retain this scope.", suggestedWording: null, elapsedMilliseconds: 10 });
  const configuration = f.store.getModelConfiguration();
  const conversation = f.store.getConversation("candidate-sources", firstKey);
  const database = new DatabaseSync(f.path);
  try {
    database.exec(`DROP TABLE finding_keep_both;
      ALTER TABLE models DROP COLUMN retirement_status_id;
      DROP TABLE model_retirement_statuses;
      DROP TABLE model_reasoning_efforts;
      ALTER TABLE chat_view_kinds DROP COLUMN model_profile_kind_id;
      DELETE FROM model_profile_kinds WHERE id >= 2;
      PRAGMA user_version = 6;`);
  } finally { database.close(); }
  assert.equal(invokeBridge(f.path, "model-configuration", {}, {}).error.code, "unsupported-schema");
  assert.deepEqual(invokeBridge(f.path, "upgrade-schema", {}, {}).value,
    { upgraded: true, previousVersion: 6, schemaVersion: 9, unattributedResponses: 0 });
  f.reopen();
  assert.deepEqual(f.store.getModelConfiguration(), configuration);
  assert.deepEqual(f.store.getConversation("candidate-sources", firstKey), conversation);
  assert.equal(f.store.getModelSelections().chatProfiles["candidate-sources"].inherited, true);
});

test("upgrade command requires explicit intent, preserves missing databases and reports confirmed upgrade or no-change", t => {
  const f = schemaFiveFixture(t);
  const before = savedSqlRows(f.path);
  const script = fileURLToPath(new URL("../Update-WorkbenchWorkingStore.ps1", import.meta.url));
  const invoke = (path, args) => spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-File",
    script, "-WorkingDatabasePath", path, ...args
  ], { encoding: "utf8", timeout: 30000 });
  const missing = f.path + "-missing";
  for (const flags of [[], ["-Help"], ["-h"], ["-Detailed"], ["-?"], ["-Upgrade", "-WhatIf"]]) {
    const shown = invoke(missing, flags);
    assert.ifError(shown.error);
    assert.equal(shown.status, 0, shown.stderr);
    assert.equal(existsSync(missing), false);
  }
  const preview = invoke(f.path, ["-Upgrade", "-WhatIf"]);
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /SQL was not opened/);
  assert.deepEqual(savedSqlRows(f.path), before);
  const refused = invoke(missing, ["-Upgrade"]);
  assert.notEqual(refused.status, 0);
  assert.equal(existsSync(missing), false);
  const upgraded = invoke(f.path, ["-Upgrade"]);
  assert.equal(upgraded.status, 0, upgraded.stderr);
  assert.match(upgraded.stdout, /SQL schema upgraded: 5 -> 9/);
  assert.match(upgraded.stdout, /unknown model attribution: 1/);
  const repeated = invoke(f.path, ["-Upgrade"]);
  assert.equal(repeated.status, 0, repeated.stderr);
  assert.match(repeated.stdout, /already current.*No schema update was performed/);
});

test("opening a missing database or initializing over saved work fails without replacing it", t => {
  const f = fixture(t);
  const missing = join(tmpdir(), `hosted-new-missing-${randomUUID()}.sqlite`);
  assert.throws(() => new SqliteWorkingStore(missing), { code: "not-initialized" });
  assert.equal(existsSync(missing), false);
  const saved = f.store.getDecision(firstKey);
  assert.throws(() => new SqliteWorkingStore(f.path, { initialize: true }), { code: "conflict" });
  f.reopen();
  assert.deepEqual(f.store.getDecision(firstKey), saved);
});

test("original assessments round-trip all evidence and source relationships without changing default decisions", t => {
  const data = workingData();
  data.sourceFiles[1].contentSha256 = data.sourceFiles[0].contentSha256;
  data.rules[1].baseline.sourceHash = data.sourceFiles[0].contentSha256;
  data.issueSourceFiles[1].contentSha256 = data.sourceFiles[0].contentSha256;
  data.rules[1].source.contentSha256 = data.sourceFiles[0].contentSha256;
  data.rules[1].members[0].source.contentSha256 = data.sourceFiles[0].contentSha256;
  data.rules[0].assessment.relatedHostedCoverage.push({
    hostedRuleId: secondId, relationship: "partial-overlap", rationale: "A separate proposal shares part of this scope."
  });
  const f = fixture(t, data);
  f.reopen();
  for (const rule of data.rules) {
    assert.deepEqual(f.store.getOriginalAssessment(rule.candidateKey), rule.assessment);
    assert.deepEqual(f.store.getOriginalBaseline(rule.candidateKey), rule.baseline);
    assert.equal(f.store.getDecision(rule.candidateKey).action, "no-change");
    assert.equal(f.store.getDecision(rule.candidateKey).hasSavedEdits, false);
  }
  const database = new DatabaseSync(f.path);
  try {
    const sources = database.prepare(`SELECT b.candidate_key, f.source_id FROM rule_baselines b
      JOIN source_passages p ON p.id = b.source_passage_id
      JOIN source_files f ON f.id = p.source_file_id ORDER BY b.id`).all();
    assert.deepEqual(sources.map(row => row.source_id), ["example-source-a", "example-source-b"]);
    assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    database.close();
  }
});

test("incomplete assessments and mismatched bindings reject initialization atomically and allow a corrected retry", t => {
  const f = fixture(t, null);
  for (const invalidate of [
    data => { delete data.rules[1].assessment.selectionFactors.breadth; },
    data => { data.rules[1].assessment.selectionFactors.severity = 6; },
    data => { data.rules[1].assessment.selectionFactors.frequency = 1.5; },
    data => { data.rules[1].assessment.sourceMeaning = ""; },
    data => { data.rules[1].assessment.confidence.uncertainties = []; },
    data => { data.rules[1].baseline.sourceHash = "f".repeat(64); },
    data => { data.rules[1].sourceId = "missing-source"; },
    data => { data.rules[1].category = "unregistered-category"; },
    data => { data.rules[1].guardedTokenDelta = null; },
    data => { data.rules[1].assessment = null; }
  ]) {
    const data = workingData();
    invalidate(data);
    assert.throws(() => f.store.initializeWorkingData(data), { code: "invalid-input" });
    assert.throws(() => f.store.getDecision(firstKey), { code: "not-initialized" });
  }
  f.store.initializeWorkingData(workingData());
  f.reopen();
  assert.deepEqual(f.store.getOriginalAssessment(secondKey), workingData().rules[1].assessment);
});

test("Restore returns original wording and maintainer defaults without reviving proof or replacing other work", t => {
  const f = fixture(t);
  const original = f.store.getOriginalBaseline(firstKey);
  f.store.saveDecisions([decisionChanges(f.store, firstKey), decisionChanges(f.store, secondKey)]);
  const check = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, check.requestId, check.result, currentContext);
  const peer = f.store.getDecision(secondKey);
  const edited = f.store.saveWording(firstKey, f.store.getDecision(firstKey).revision, "A newer local draft.");
  const changed = decisionChanges(f.store, firstKey);
  changed.decision.retireHostedRuleIds = [relatedId];
  changed.decision.implementationModels = ["typed"];
  f.store.saveDecisions([changed]);
  assert.throws(() => f.store.restoreOriginalBaseline(firstKey, edited.revision), { code: "conflict" });
  const restored = f.store.restoreOriginalBaseline(firstKey, f.store.getDecision(firstKey).revision);
  f.reopen();
  assert.deepEqual(f.store.getDecision(firstKey), restored);
  assert.equal(restored.proposedText, original.proposedText);
  assert.equal(restored.action, "no-change");
  assert.equal(restored.rationale, "");
  assert.equal(restored.inPlan, false);
  assert.equal(restored.hasSavedEdits, true);
  assert.deepEqual(restored.implementationModels, original.implementationModels);
  assert.deepEqual(restored.retireHostedRuleIds, original.retireHostedRuleIds);
  assert.deepEqual(f.store.getDecision(secondKey), peer);
  assert.deepEqual(f.store.getOriginalBaseline(firstKey), original);
  assert.equal(f.store.getRelationshipCheck(firstKey).status, "stale");
  assert.deepEqual(f.store.getRelationshipCheck(firstKey).accepted.findings, check.result.findings);
  assert.throws(() => f.store.verifyRelationshipCheck({
    candidateKey: firstKey, ...currentContext, requiredRules: check.comparisons
  }), { code: "stale-check" });
});

test("No Change cannot describe wording that differs from the original proposal", t => {
  const f = fixture(t);
  const changed = f.store.saveWording(firstKey, 0, "An explicitly changed draft.");
  const entry = decisionChanges(f.store, firstKey);
  entry.decision.action = "no-change";
  assert.throws(() => f.store.saveDecisions([entry]), { code: "invalid-input" });
  assert.deepEqual(f.store.getDecision(firstKey), changed);
});

test("overrides require backend identity, retain original exclusion and recover cleared membership without reselection", t => {
  const data = workingData();
  data.rules[0].assessment.hostedApplicable = false;
  const f = fixture(t, data);
  const original = f.store.getOriginalAssessment(firstKey);
  const peer = f.store.getDecision(secondKey);
  const request = {
    candidateKey: firstKey, expectedDecisionRevision: 0, expectedOverrideRevision: null,
    rationale: "This fixed source is applicable within a narrower review scope."
  };
  assert.throws(() => f.store.saveDecisions([decisionChanges(f.store, firstKey)]), { code: "invalid-input" });
  for (const identity of [null, { ...maintainerIdentity, status: "unavailable" }, { ...maintainerIdentity, isCodeOwner: false }]) {
    assert.throws(() => f.store.saveApplicabilityOverride(request, identity), { code: "unauthorized" });
    assert.equal(f.store.getApplicabilityOverride(firstKey), null);
    assert.equal(f.store.getDecision(firstKey).revision, 0);
  }
  const created = f.store.saveApplicabilityOverride(request, maintainerIdentity);
  assert.throws(() => f.store.saveApplicabilityOverride({
    ...request, candidateKey: secondKey, originalHostedApplicable: false
  }, maintainerIdentity), { code: "invalid-input" });
  assert.equal(created.decision.planMembershipSource, "override");
  assert.equal(created.decision.action, "no-change");
  assert.equal(created.override.originalHostedApplicable, false);
  assert.equal(created.override.effectiveHostedApplicable, true);
  assert.deepEqual(created.override.recordedBy, { type: "github-cli", login: "fixture-maintainer" });
  assert.equal(created.override.sourceContentSha256, data.rules[0].baseline.sourceHash);
  assert.deepEqual(f.store.getOriginalAssessment(firstKey), original);
  f.store.saveWording(firstKey, created.decision.revision, "A saved, narrowly scoped draft.");
  const removedFromPlan = decisionChanges(f.store, firstKey);
  removedFromPlan.decision.inPlan = false;
  removedFromPlan.decision.planMembershipSource = "none";
  removedFromPlan.decision.implementationModels = ["typed"];
  f.store.saveDecisions([removedFromPlan]);
  const before = f.store.getDecision(firstKey);
  assert.throws(() => f.store.saveApplicabilityOverride({
    ...request, expectedDecisionRevision: before.revision,
    expectedOverrideRevision: created.override.revision, rationale: "x".repeat(501)
  }, maintainerIdentity), { code: "invalid-input" });
  const updated = f.store.saveApplicabilityOverride({
    ...request, expectedDecisionRevision: before.revision,
    expectedOverrideRevision: created.override.revision, rationale: "x".repeat(500)
  }, maintainerIdentity);
  assert.equal(updated.override.rationale.length, 500);
  assert.equal(updated.decision.proposedText, before.proposedText);
  assert.equal(updated.decision.action, before.action);
  assert.equal(updated.decision.rationale, before.rationale);
  assert.deepEqual(updated.decision.implementationModels, before.implementationModels);
  assert.equal(updated.decision.inPlan, false);
  f.reopen();
  assert.deepEqual(f.store.getApplicabilityOverride(firstKey), updated.override);
  assert.deepEqual(f.store.getDecision(firstKey), updated.decision);
  assert.equal(f.store.getDecision(firstKey).inPlan, false);
  assert.deepEqual(f.store.getDecision(secondKey), peer);
  assert.deepEqual(f.store.getOriginalAssessment(firstKey), original);
});

test("Restore preserves an override while removal resets it and rejects an earlier override incarnation", t => {
  const data = workingData();
  data.rules[0].assessment.hostedApplicable = false;
  const f = fixture(t, data);
  const created = f.store.saveApplicabilityOverride({
    candidateKey: firstKey, expectedDecisionRevision: 0, expectedOverrideRevision: null, rationale: "A narrowed applicable scope."
  }, maintainerIdentity);
  const edited = f.store.saveWording(firstKey, created.decision.revision, "A local wording edit.");
  const restored = f.store.restoreOriginalBaseline(firstKey, edited.revision);
  f.reopen();
  assert.equal(f.store.getDecision(firstKey).inPlan, false);
  assert.deepEqual(f.store.getApplicabilityOverride(firstKey), created.override);
  const removed = f.store.removeApplicabilityOverride({
    candidateKey: firstKey, expectedDecisionRevision: restored.revision, expectedOverrideRevision: created.override.revision
  });
  assert.equal(f.store.getApplicabilityOverride(firstKey), null);
  assert.equal(removed.hasSavedEdits, false);
  const recreated = f.store.saveApplicabilityOverride({
    candidateKey: firstKey, expectedDecisionRevision: removed.revision, expectedOverrideRevision: null, rationale: "A new explicit override."
  }, maintainerIdentity);
  assert.ok(recreated.override.revision > created.override.revision);
  assert.throws(() => f.store.removeApplicabilityOverride({
    candidateKey: firstKey, expectedDecisionRevision: recreated.decision.revision, expectedOverrideRevision: created.override.revision
  }), { code: "conflict" });
  assert.deepEqual(f.store.getApplicabilityOverride(firstKey), recreated.override);
});

test("changed wording becomes manual-owned and bulk Undo preserves it while resetting untouched members", t => {
  const f = fixture(t);
  const operation = f.store.saveBulkDecisions(bulkChanges(f.store), catalogContext);
  const firstCheck = beginCheck(f.store);
  f.store.acceptRelationshipResult(firstKey, firstCheck.requestId, firstCheck.result, currentContext);
  const secondCheck = beginCheck(f.store, secondKey);
  f.store.acceptRelationshipResult(secondKey, secondCheck.requestId, secondCheck.result, currentContext);
  const secondEvidence = f.store.getRelationshipCheck(secondKey);
  const original = f.store.getDecision(firstKey);
  f.store.saveWording(firstKey, original.revision, original.proposedText);
  assert.deepEqual(f.store.getBulkOperations(), [operation]);
  const saved = f.store.saveWording(firstKey, original.revision, "A newer manual draft must survive bulk Undo.");
  const remaining = f.store.getBulkOperations()[0];
  assert.equal(saved.planMembershipSource, "manual");
  assert.equal(saved.bulkOperationId, null);
  assert.equal(saved.inPlan, true);
  assert.deepEqual(remaining.candidateKeys, [secondKey]);
  assert.throws(() => f.store.undoBulkOperation(operation.id, operation.revision, operation.storeId), { code: "conflict" });
  f.reopen();
  assert.deepEqual(f.store.getDecision(firstKey), saved);
  assert.deepEqual(f.store.getBulkOperations(), [remaining]);
  const [reset] = f.store.undoBulkOperation(remaining.id, remaining.revision, remaining.storeId);
  f.reopen();
  assert.deepEqual(f.store.getDecision(firstKey), saved);
  assert.deepEqual(f.store.getBulkOperations(), []);
  assert.deepEqual(f.store.getDecision(secondKey), reset);
  assert.equal(reset.action, "no-change");
  assert.equal(reset.rationale, "");
  assert.equal(reset.inPlan, false);
  assert.equal(reset.hasSavedEdits, false);
  assert.equal(f.store.getRelationshipCheck(firstKey).status, "stale");
  assert.deepEqual(f.store.getRelationshipCheck(secondKey), secondEvidence);
  assert.throws(() => f.store.verifyRelationshipCheck({
    candidateKey: secondKey, ...currentContext,
    requiredRules: secondCheck.comparisons.map(rule => rule.id === firstId ? { ...rule, text: saved.proposedText } : rule)
  }), { code: "incomplete-check" });
});

test("bulk Undo retains usable approval when only Plan selection changes", t => {
  const f = fixture(t);
  const operation = f.store.saveBulkDecisions(bulkChanges(f.store), catalogContext);
  const check = beginCheck(f.store, secondKey);
  f.store.acceptRelationshipResult(secondKey, check.requestId, check.result, currentContext);
  const evidence = f.store.getRelationshipCheck(secondKey);
  f.store.undoBulkOperation(operation.id, operation.revision, operation.storeId);
  f.reopen();
  assert.deepEqual(f.store.getRelationshipCheck(secondKey), evidence);
  assert.equal(f.store.verifyRelationshipCheck({
    candidateKey: secondKey, ...currentContext, requiredRules: check.comparisons
  }).valid, true);
});

test("bulk validation and stale members roll back the entire operation without claiming untouched defaults were saved", t => {
  const f = fixture(t);
  const originalFirst = f.store.getDecision(firstKey);
  const originalSecond = f.store.getDecision(secondKey);
  const invalid = bulkChanges(f.store);
  invalid.entries[1].decision.rationale = "x".repeat(501);
  assert.throws(() => f.store.saveBulkDecisions(invalid, catalogContext), { code: "invalid-input" });
  assert.deepEqual(f.store.getDecision(firstKey), originalFirst);
  assert.deepEqual(f.store.getDecision(secondKey), originalSecond);
  assert.deepEqual(f.store.getBulkOperations(), []);
  const malformed = bulkChanges(f.store);
  malformed.entries[1].decision = null;
  assert.throws(() => f.store.saveBulkDecisions(malformed, catalogContext), { code: "invalid-input" });
  assert.deepEqual(f.store.getDecision(firstKey), originalFirst);
  assert.deepEqual(f.store.getBulkOperations(), []);
  assert.throws(() => f.store.saveBulkDecisions(bulkChanges(f.store), {
    ...catalogContext, catalogSha256: "f".repeat(64)
  }), { code: "stale-context" });
  const stale = bulkChanges(f.store);
  f.store.saveWording(secondKey, 0, "A newer manual edit.");
  const savedSecond = f.store.getDecision(secondKey);
  assert.throws(() => f.store.saveBulkDecisions(stale, catalogContext), { code: "conflict" });
  assert.deepEqual(f.store.getDecision(firstKey), originalFirst);
  assert.deepEqual(f.store.getDecision(secondKey), savedSecond);
  assert.deepEqual(f.store.getBulkOperations(), []);
});

test("bulk updates require a current catalog text change and do not accept CRLF-only differences", t => {
  const data = workingData();
  data.rules[0].catalogState = "active";
  data.rules[0].ruleId = relatedId;
  data.rules[0].baseline.action = "update";
  data.rules[0].baseline.proposedText = "Keep the supported scope.\nPreserve its exception.";
  data.rules[0].catalogMapping = { state: "active", hostedRuleId: relatedId };
  Object.assign(data.rules[0].recommendation, {
    action: "update", hostedId: relatedId, idState: "existing", targetHostedId: relatedId,
    ruleText: data.rules[0].baseline.proposedText
  });
  data.issueIds = [];
  data.issues = [];
  const f = fixture(t, data);
  const unchanged = {
    ...catalogContext,
    rules: [{ id: relatedId, status: "active", text: "Keep the supported scope.\r\nPreserve its exception." }]
  };
  const original = f.store.getDecision(firstKey);
  assert.throws(() => f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey], "update"), unchanged), { code: "invalid-input" });
  assert.throws(() => f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey], "add"), catalogContext), { code: "invalid-input" });
  assert.deepEqual(f.store.getDecision(firstKey), original);
  const operation = f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey], "actionable"), catalogContext);
  assert.deepEqual(operation.candidateKeys, [firstKey]);
  assert.equal(f.store.getDecision(firstKey).action, "update");
});

test("manual decisions and Restore detach only their candidate, preserving independent bulk operations", t => {
  const f = fixture(t);
  const first = f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey]), catalogContext);
  const second = f.store.saveBulkDecisions(bulkChanges(f.store, [secondKey]), catalogContext);
  f.store.saveDecisions([decisionChanges(f.store, firstKey, "An explicit manual decision.")]);
  const manual = f.store.getDecision(firstKey);
  assert.equal(manual.planMembershipSource, "manual");
  assert.equal(manual.bulkOperationId, null);
  assert.deepEqual(f.store.getBulkOperations(), [second]);
  assert.throws(() => f.store.undoBulkOperation(first.id, first.revision, first.storeId), { code: "conflict" });
  const restored = f.store.restoreOriginalBaseline(firstKey, manual.revision);
  assert.deepEqual(f.store.getBulkOperations(), [second]);
  assert.equal(restored.hasSavedEdits, true);
  assert.throws(() => f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey]), catalogContext), { code: "conflict" });
  f.store.resetCandidate(firstKey, restored.revision);
  assert.equal(f.store.getDecision(firstKey).hasSavedEdits, false);
  const grouped = f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey]), catalogContext);
  f.store.restoreOriginalBaseline(firstKey, f.store.getDecision(firstKey).revision);
  assert.deepEqual(f.store.getBulkOperations(), [second]);
  assert.throws(() => f.store.undoBulkOperation(grouped.id, grouped.revision, grouped.storeId), { code: "conflict" });
});

test("a stale bulk Undo cannot target a new operation that reuses the external correlation key", t => {
  const f = fixture(t);
  const first = f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey]), catalogContext);
  f.store.undoBulkOperation(first.id, first.revision, first.storeId);
  const next = f.store.saveBulkDecisions(bulkChanges(f.store, [firstKey], "add", first.id), catalogContext);
  assert.ok(next.storeId > first.storeId);
  const saved = f.store.getDecision(firstKey);
  assert.throws(() => f.store.undoBulkOperation(first.id, first.revision, first.storeId), { code: "conflict" });
  assert.deepEqual(f.store.getDecision(firstKey), saved);
  assert.deepEqual(f.store.getBulkOperations(), [next]);
});

test("Plan Undo rejects newer override edits atomically and resets only the requested scope", t => {
  const data = workingData();
  data.rules[1].assessment.hostedApplicable = false;
  const f = fixture(t, data);
  f.store.saveDecisions([decisionChanges(f.store, firstKey)]);
  const override = f.store.saveApplicabilityOverride({
    candidateKey: secondKey, expectedDecisionRevision: 0, expectedOverrideRevision: null, rationale: "An explicitly narrowed scope."
  }, maintainerIdentity);
  const entries = [firstKey, secondKey].map(candidateKey => ({
    candidateKey, expectedRevision: f.store.getDecision(candidateKey).revision
  }));
  const first = f.store.getDecision(firstKey);
  const updated = f.store.saveApplicabilityOverride({
    candidateKey: secondKey, expectedDecisionRevision: override.decision.revision,
    expectedOverrideRevision: override.override.revision, rationale: "A newer saved override rationale."
  }, maintainerIdentity);
  assert.throws(() => f.store.undoPlan({ scope: "all", entries }), { code: "conflict" });
  assert.deepEqual(f.store.getDecision(firstKey), first);
  assert.deepEqual(f.store.getDecision(secondKey), updated.decision);
  assert.deepEqual(f.store.getApplicabilityOverride(secondKey), updated.override);
  assert.throws(() => f.store.undoPlan({
    scope: "bulk", entries: [{ candidateKey: firstKey, expectedRevision: first.revision }]
  }), { code: "conflict" });
  f.store.undoPlan({ scope: "manual", entries: [entries[0]] });
  assert.equal(f.store.getDecision(firstKey).inPlan, false);
  assert.deepEqual(f.store.getDecision(secondKey), updated.decision);
  f.store.undoPlan({
    scope: "override", entries: [{ candidateKey: secondKey, expectedRevision: updated.decision.revision }]
  });
  f.reopen();
  assert.equal(f.store.getApplicabilityOverride(secondKey), null);
  assert.equal(f.store.getDecision(secondKey).hasSavedEdits, false);
  assert.deepEqual(f.store.getOriginalAssessment(secondKey), data.rules[1].assessment);
});
