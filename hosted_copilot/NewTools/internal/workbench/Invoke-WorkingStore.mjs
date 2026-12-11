import { SqliteWorkingStore, WorkingStoreError } from "./SqliteWorkingStore.mjs";
import { pathToFileURL } from "node:url";

async function main() {
  let store;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of process.stdin) {
      size += chunk.length;
      if (size > 16777216) throw new WorkingStoreError("invalid-input", "The working-data request exceeds its limit");
      chunks.push(chunk);
    }
    const request = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!request || typeof request.operation !== "string" || !request.args || !request.context
      || typeof request.args !== "object" || Array.isArray(request.args)
      || typeof request.context !== "object" || Array.isArray(request.context)) {
      throw new WorkingStoreError("invalid-input", "A named working-data operation and backend context are required");
    }
    let runtime;
    if (["load-runtime", "runtime-summary", "runtime-metadata"].includes(request.operation)) {
      const { WorkbenchRuntime } = await import("./WorkbenchRuntime.mjs");
      runtime = new WorkbenchRuntime(request.args.repositoryRoot, process.argv[2]);
    }
    const startupInputs = request.operation === "startup-model-inputs";
    const previewSeeds = startupInputs && process.argv[2] === ":memory:";
    store = runtime?.store ?? new SqliteWorkingStore(process.argv[2], {
      initialize: request.operation === "initialize-schema" || previewSeeds, allowUpgrade: request.operation === "upgrade-schema",
      readOnly: startupInputs && !previewSeeds
    });
    if (previewSeeds) store.initializeModelConfiguration(request.args.profiles);
    const value = runWorkingOperation(store, request, runtime);
    process.stdout.write(JSON.stringify({ ok: true, value: value ?? null }));
  } catch (error) {
    process.stdout.write(JSON.stringify({ ok: false, error: storeFailure(error) }));
    process.exitCode = 1;
  } finally {
    store?.close();
  }
}

export function storeFailure(error) {
  return error instanceof WorkingStoreError ? { code: error.code, message: error.message }
    : { code: "store-operation-failed", message: "The SQL operation could not be completed; inspect saved state before retrying" };
}

export function runWorkingOperation(store, request, runtime) {
  const args = request.args;
  const context = request.context;
  if (!["initialize-schema", "upgrade-schema", "initialize", "initialize-configuration", "model-configuration",
    "model-selections", "cached-model-options", "model-families", "save-supported-model-efforts", "refresh-startup-models", "save-configuration", "save-model-profile", "recover-requests", "settle-request",
    "startup-model-inputs", "load-runtime", "runtime-summary", "runtime-metadata"].includes(request.operation)) {
    store.validateContext(context);
  }
  let value;
  switch (request.operation) {
    case "load-runtime": value = runtime.load(args.evaluatorCommand); break;
    case "runtime-summary": {
      const { display, ruleIssues } = runtime.load();
      value = { candidateCount: display.candidates.length, issueCount: ruleIssues.issues.length,
        protectedIssueCount: ruleIssues.issues.filter(issue => issue.protectedRuleIds.length).length,
        blockingIssueCount: ruleIssues.issues.filter(issue => issue.blocking).length,
        reconciliationStatus: display.reconciliation.status, capacityReportCount: display.guidanceCapacity.reports.length };
      break;
    }
    case "runtime-metadata": value = runtime.metadata(args.working, args.evaluatorCommand, args.modelConfiguration); break;
    case "initialize-schema": value = { initialized: false }; break;
    case "upgrade-schema": value = store.upgradeSchema(); break;
    case "initialize":
      if (context.display?.catalog?.contentSha256 !== context.catalogSha256
        || context.display?.catalog?.protectedRulesContentSha256 !== context.protectedRulesSha256) {
        throw new WorkingStoreError("stale-context", "The intake catalog does not match the current backend context");
      }
      store.initializeFromDisplay({
        display: context.display, ruleIssues: context.ruleIssues, modelProfiles: context.modelProfiles,
        browserWork: args.browserWork, identity: context.identity
      });
      value = store.loadWorkingData();
      break;
    case "load": value = store.loadWorkingData(); break;
    case "load-workbench": {
      if (context.display?.catalog?.contentSha256 !== context.catalogSha256
        || context.display?.catalog?.protectedRulesContentSha256 !== context.protectedRulesSha256) {
        throw new WorkingStoreError("stale-context", "The current backend display and catalog are required");
      }
      const working = store.loadWorkingData();
      value = { ...working, display: { ...context.display, ...working.displayEvidence } };
      delete value.displayEvidence;
      break;
    }
    case "model-configuration": value = store.getModelConfiguration(); break;
    case "model-selections": value = store.getModelSelections(); break;
    case "cached-model-options": value = store.getModelOptions(); break;
    case "model-families": value = store.getSupportedModelFamilies(); break;
    case "startup-model-inputs": value = { configuration: store.getModelSelections(), families: store.getSupportedModelFamilies() }; break;
    case "save-supported-model-efforts": value = store.saveSupportedModelEfforts(args.models, args.retirementStatuses); break;
    case "refresh-startup-models": value = store.refreshStartupModels(args.expectedRevision, args.models, args.retirementStatuses); break;
    case "initialize-configuration": value = store.initializeModelConfiguration(args.profiles); break;
    case "save-configuration": value = store.saveModelConfiguration(args.expectedRevision, args.profiles); break;
    case "save-model-profile": value = store.saveModelProfile(args.expectedRevision, args.profile, args.settings); break;
    case "save-wording": value = store.saveWording(args.candidateKey, args.expectedRevision, args.proposedText); break;
    case "save-decisions": value = store.saveDecisions(args.entries); break;
    case "save-resolution": value = store.saveResolution(args.entries); break;
    case "accept-overlap": value = store.acceptOverlap(args, context); break;
    case "restore": value = store.restoreOriginalBaseline(args.candidateKey, args.expectedRevision); break;
    case "reset": value = store.resetCandidate(args.candidateKey, args.expectedRevision); break;
    case "save-override": value = store.saveApplicabilityOverride(args, context.identity); break;
    case "remove-override": value = store.removeApplicabilityOverride(args); break;
    case "save-bulk": value = store.saveBulkDecisions(args, context); break;
    case "undo-bulk": value = store.undoBulkOperation(args.operationId, args.expectedRevision, args.storeId); break;
    case "undo-plan": value = store.undoPlan(args); break;
    case "save-composer": value = store.saveComposer(args); break;
    case "new-chat": value = store.clearConversation(args.viewKind, args.targetKey, args.expectedRevision, args.conversationId, args.input); break;
    case "get-chat": value = store.getConversation(args.viewKind, args.targetKey); break;
    case "get-check": value = store.getRelationshipCheck(args.candidateKey); break;
    case "prepare-chat": {
      if (args.schemaVersion !== 1 || args.authoritySha256 !== context.chatAuthoritySha256
        || typeof context.chatAuthoritySha256 !== "string"
        || (args.viewKind === "rule-issues" && args.ruleIssuesSha256 !== context.ruleIssuesSha256)) {
        throw new WorkingStoreError("context-changed", "The chat runtime changed; no request was submitted");
      }
      const targetKey = args.viewKind === "rule-issues" ? args.ruleIssueId : args.candidateKey;
      value = store.prepareChatRequest({ ...args, targetKey });
      break;
    }
    case "cancel-chat": {
      const conversation = store.getConversation(args.viewKind, args.targetKey);
      if (conversation?.id !== args.conversationId) {
        throw new WorkingStoreError("conflict", "The originating conversation is unavailable");
      }
      store.failChatRequest(args.conversationId, args.requestId, "interrupted", "interrupted");
      value = store.getConversation(args.viewKind, args.targetKey);
      break;
    }
    case "cancel-check":
      store.failRelationshipCheck(args.candidateKey, args.requestId, "interrupted", "interrupted");
      value = store.getRelationshipCheck(args.candidateKey);
      break;
    case "settle-request": value = store.settleRequest(args); break;
    case "begin-check":
      if (!Array.isArray(args.proposals)) throw new WorkingStoreError("invalid-input", "Saved proposals are required");
      value = store.beginRelationshipCheck(args);
      break;
    case "validate-proposals": value = store.validateRelationshipProposals(args.proposals); break;
    case "approval-checks": value = store.getApprovalChecks(args.proposals, args.receipts, context); break;
    case "accept-check": value = store.acceptRelationshipResult(args.candidateKey, args.requestId, args.result, context); break;
    case "fail-check": value = store.failRelationshipCheck(args.candidateKey, args.requestId, args.failureCode, args.status); break;
    case "verify-check": value = store.verifyRelationshipCheck({ ...args, ...context }); break;
    case "begin-chat": value = store.beginChatRequest(args.conversationId, args.expectedRevision, args.requestId, args.proposedText); break;
    case "accept-chat": value = store.acceptChatAnswer(args); break;
    case "fail-chat": value = store.failChatRequest(args.conversationId, args.requestId, args.failureCode, args.status); break;
    case "recover-requests": value = store.recoverInterruptedRequests(); break;
    default: throw new WorkingStoreError("invalid-input", "The working-data operation is not supported");
  }
  return value;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
