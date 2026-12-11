import { createHash } from "node:crypto";
import { readFileSync, lstatSync, existsSync } from "node:fs";
import { resolve, dirname, relative, isAbsolute, sep } from "node:path";
import { createRequire } from "node:module";
import { SqliteWorkingStore, WorkingStoreError } from "./SqliteWorkingStore.mjs";

const require = createRequire(new URL("../../../tools/npm/package.json", import.meta.url));
const Ajv = require("ajv/dist/2020");
const addFormats = require("ajv-formats");
const hash = value => createHash("sha256").update(value).digest("hex");
const snapshotHash = value => hash(JSON.stringify(value, null, 2) + "\n");
const loadedModules = new Map(["WorkbenchRuntime.mjs", "Invoke-WorkingStore.mjs", "SqliteWorkingStore.mjs"].map(name =>
  [`NewTools/internal/workbench/${name}`, hash(readFileSync(new URL(name, import.meta.url)))]));

const assistanceFiles = [
  "NewTools/prompts/chat/RuleAssistance.md",
  "NewTools/prompts/chat/AssessmentAssistance.md",
  "NewTools/prompts/chat/RuleIssueAssistance.md",
  "NewContracts/workbench/rule-assistance-result.schema.json",
  "NewContracts/workbench/workbench-display-v4.schema.json",
  "NewContracts/workbench/workbench-rule-issues-v4.schema.json",
  "NewTools/modules/workbench/RuleAssistance.psm1",
  "NewTools/internal/workbench/Invoke-RuleAssistance.ps1",
  "NewTools/modules/shared/HostedCli.psm1",
  "NewTools/modules/shared/HostedToolkit.Helpers.psm1",
  "NewTools/modules/workbench/WorkingStore.psm1",
  "NewTools/modules/workbench/Workbench.Catalog.psm1",
  "NewTools/modules/shared/HostedAdoption.psm1",
  "NewTools/internal/workbench/Invoke-WorkingStore.mjs",
  "NewTools/internal/workbench/SqliteWorkingStore.mjs",
  "NewTools/internal/workbench/WorkbenchRuntime.mjs"
];
const relationshipFiles = [
  "NewTools/modules/workbench/RelationshipReview.psm1",
  "NewTools/modules/workbench/RuleAssistance.psm1",
  "NewTools/modules/workbench/SavedRuleEvaluation.psm1",
  "NewTools/modules/workbench/WorkingStore.psm1",
  "NewTools/modules/workbench/Workbench.Catalog.psm1",
  "NewTools/modules/shared/HostedAdoption.psm1",
  "NewTools/internal/workbench/Invoke-WorkingStore.mjs",
  "NewTools/internal/workbench/SqliteWorkingStore.mjs",
  "NewTools/modules/shared/HostedToolkit.Helpers.psm1",
  "NewTools/modules/shared/HostedCli.psm1",
  "NewContracts/workbench/workbench-display-v4.schema.json",
  "NewTools/internal/workbench/Invoke-RelationshipReview.ps1",
  "NewTools/prompts/reconciliation/RelationshipReview-v1.md",
  "NewTools/internal/workbench/WorkbenchRuntime.mjs"
];

export function containedPath(root, value) {
  const path = resolve(root, value);
  const offset = relative(root, path);
  if (!offset || offset === ".." || offset.startsWith(`..${sep}`) || isAbsolute(offset)) {
    throw new WorkingStoreError("invalid-input", "The requested path must remain inside its owning directory");
  }
  for (let current = path; current !== root; current = dirname(current)) {
    if (existsSync(current) && lstatSync(current).isSymbolicLink()) {
      throw new WorkingStoreError("invalid-input", "Runtime paths cannot traverse links or junctions");
    }
  }
  if (lstatSync(root).isSymbolicLink()) {
    throw new WorkingStoreError("invalid-input", "Runtime paths cannot traverse links or junctions");
  }
  return path;
}

export function createWorkbenchValidator() {
  const ajv = new Ajv({ strict: false, allErrors: false, validateFormats: true });
  addFormats(ajv);
  return ajv;
}

export class WorkbenchRuntime {
  constructor(repositoryRoot, databasePath) {
    this.repositoryRoot = resolve(repositoryRoot);
    this.hostedRoot = containedPath(this.repositoryRoot, "hosted_copilot");
    this.databasePath = resolve(databasePath);
    this.validators = new Map();
    this.ajv = createWorkbenchValidator();
    this.store = new SqliteWorkingStore(this.databasePath);
  }

  close() {
    this.store.close();
  }

  validate(value, schemaPath) {
    const source = readFileSync(containedPath(this.hostedRoot, `NewContracts/${schemaPath}`), "utf8");
    let cached = this.validators.get(schemaPath);
    if (cached?.source !== source) {
      if (cached) this.ajv.removeSchema(cached.schema);
      const schema = JSON.parse(source);
      cached = { source, schema, validate: this.ajv.compile(schema) };
      this.validators.set(schemaPath, cached);
    }
    if (!cached.validate(value)) {
      const error = cached.validate.errors[0];
      throw new WorkingStoreError("invalid-input", `Workbench data does not satisfy ${schemaPath} at ${error.instancePath || "/"} (${error.keyword})`);
    }
    return value;
  }

  readJson(path, schemaPath) {
    const bytes = readFileSync(path);
    const value = this.validate(JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/, "")), schemaPath);
    return { value, sha256: hash(bytes) };
  }

  catalog() {
    const config = JSON.parse(readFileSync(containedPath(this.hostedRoot, "NewTools/config/workbench.json"), "utf8"));
    const descriptor = this.validate(config.adoption, "adoption/repository-adoption.schema.json");
    for (const path of [descriptor.catalog, descriptor.protectedRules, descriptor.sourceDefinitionSet]) {
      if (isAbsolute(path) || path.includes("\\") || path.split("/").some(part => ["", ".", ".."].includes(part))) {
        throw new WorkingStoreError("invalid-input", "Adoption paths must remain Hosted-root-relative");
      }
      containedPath(this.hostedRoot, path);
    }
    const catalog = this.readJson(containedPath(this.hostedRoot, descriptor.catalog), "catalog/instruction-catalog.schema.json");
    const protectedRules = this.readJson(containedPath(this.hostedRoot, descriptor.protectedRules), "catalog/protected-rules.schema.json");
    return { descriptor, catalog: catalog.value, protectedRules: protectedRules.value,
      catalogSha256: catalog.sha256, protectedRulesSha256: protectedRules.sha256 };
  }

  tokenPolicy(input) {
    const policy = input.descriptor.tokenPolicy;
    const names = new Set();
    const paths = new Set();
    const areas = policy.areas.map(area => {
      const surfaces = Object.hasOwn(area, "surfaceId")
        ? input.catalog.surfaces.filter(surface => surface.id === area.surfaceId) : [];
      if (Object.hasOwn(area, "surfaceId") && surfaces.length !== 1) {
        throw new WorkingStoreError("invalid-input", "Token policy must identify exactly one catalog surface");
      }
      const path = Object.hasOwn(area, "surfaceId") ? surfaces[0].outputPath : area.path;
      containedPath(this.hostedRoot, path);
      if (names.has(area.name) || paths.has(path.toLowerCase()) || area.budgetTokens > policy.maximumGuidanceTokens) {
        throw new WorkingStoreError("invalid-input", "Token policy contains duplicate or invalid areas");
      }
      names.add(area.name);
      paths.add(path.toLowerCase());
      return { name: area.name, path, budgetTokens: area.budgetTokens };
    });
    if (input.catalog.surfaces.some(surface => !paths.has(surface.outputPath.toLowerCase()))) {
      throw new WorkingStoreError("invalid-input", "Token policy must account for every catalog surface");
    }
    for (const combination of policy.combinations) {
      if (names.has(combination.name) || combination.members.some(name => !areas.some(area => area.name === name))
        || combination.budgetTokens > policy.maximumGuidanceTokens) {
        throw new WorkingStoreError("invalid-input", "Token policy contains duplicate or invalid combinations");
      }
      names.add(combination.name);
    }
    return { estimator: policy.estimator, safetyMarginPercent: policy.safetyMarginPercent,
      maximumGuidanceTokens: policy.maximumGuidanceTokens, areas, combinations: policy.combinations };
  }

  capacity(policy) {
    const byName = new Map();
    const reports = [...policy.areas, ...policy.combinations].map(spec => {
      let characterCount, estimatedTokens, guardedTokens, paths;
      if (Object.hasOwn(spec, "path")) {
        characterCount = readFileSync(containedPath(this.hostedRoot, spec.path), "utf8").replace(/^\uFEFF/, "").length;
        estimatedTokens = Math.ceil(characterCount / 4);
        guardedTokens = Math.ceil(estimatedTokens * (1 + policy.safetyMarginPercent / 100));
        paths = [spec.path];
      } else {
        const members = spec.members.map(name => byName.get(name));
        characterCount = members.reduce((sum, member) => sum + member.characterCount, 0);
        estimatedTokens = members.reduce((sum, member) => sum + member.estimatedTokens, 0);
        guardedTokens = members.reduce((sum, member) => sum + member.guardedTokens, 0);
        paths = members.flatMap(member => member.paths);
      }
      const percentage = guardedTokens / spec.budgetTokens * 100;
      const scaled = percentage * 100;
      const rounded = Math.abs(scaled % 1 - 0.5) < Number.EPSILON * Math.abs(scaled)
        ? 2 * Math.round(scaled / 2) : Math.round(scaled);
      const report = { name: spec.name, kind: Object.hasOwn(spec, "path") ? "file" : "combined",
        paths, characterCount, estimatedTokens, guardedTokens, budgetTokens: spec.budgetTokens,
        budgetHeadroomTokens: spec.budgetTokens - guardedTokens,
        utilizationPercent: rounded / 100, withinBudget: guardedTokens <= spec.budgetTokens };
      byName.set(spec.name, report);
      return report;
    });
    const totalGuardedTokens = reports.filter(report => report.kind === "file")
      .reduce((sum, report) => sum + report.guardedTokens, 0);
    return { status: totalGuardedTokens <= policy.maximumGuidanceTokens && reports.every(report => report.withinBudget)
      ? "passed" : "failed", tokenPolicySha256: snapshotHash(policy), maximumGuidanceTokens: policy.maximumGuidanceTokens,
    totalGuardedTokens, estimator: policy.estimator, safetyMarginPercent: policy.safetyMarginPercent,
    reportCount: reports.length, reports };
  }

  projection(input, policy) {
    const rules = new Map();
    for (const rule of input.catalog.rules) {
      if (rules.has(rule.id)) throw new WorkingStoreError("invalid-input", "Duplicate Hosted rule ID");
      rules.set(rule.id, rule);
    }
    const locations = new Map();
    for (const surface of input.catalog.surfaces) {
      for (const section of surface.sections) {
        for (const id of section.ruleIds) {
          if (!rules.has(id) || rules.get(id).status !== "active" || locations.has(id)) {
            throw new WorkingStoreError("invalid-input", "Catalog placements require distinct active rules");
          }
          locations.set(id, { surfaceId: surface.id, sectionHeading: section.heading });
        }
      }
    }
    const projected = input.catalog.rules.map(rule => {
      if (rule.status === "active" && !locations.has(rule.id)) {
        throw new WorkingStoreError("invalid-input", "An active Hosted rule is not placed");
      }
      const value = { id: rule.id, origin: rule.origin, status: rule.status, text: rule.text,
        provenance: rule.provenance, evidenceIds: rule.evidenceIds,
        canonicalCandidate: input.catalog.canonicalCandidateMappings[rule.id],
        placements: locations.has(rule.id) ? [locations.get(rule.id)] : [] };
      for (const field of ["implementationModels", "documentationGap", "selectionFactors", "selectionRationale"]) {
        if (Object.hasOwn(rule, field)) value[field] = rule[field];
      }
      if (rule.status === "retired") {
        value.retirementReason = rule.retirementReason;
        value.lastPlacement = rule.lastPlacement;
      }
      return value;
    });
    const protectedIds = new Set();
    const protectedFiles = new Map();
    const protectedRules = input.protectedRules.rules.map(rule => {
      if (protectedIds.has(rule.id) || rules.has(rule.id)
        || input.catalog.surfaces.filter(surface => surface.id === rule.surfaceId).length !== 1) {
        throw new WorkingStoreError("invalid-input", "Protected rule ownership is invalid");
      }
      protectedIds.add(rule.id);
      const group = protectedFiles.get(rule.sourcePath) ?? [];
      group.push(rule);
      protectedFiles.set(rule.sourcePath, group);
      return { id: rule.id, status: "protected", surfaceId: rule.surfaceId, title: rule.title,
        text: rule.text, provenance: rule.provenance, protectionReason: rule.protectionReason, impact: 100,
        guardedTokens: Math.ceil(Math.ceil(rule.text.length / 4) * (1 + policy.safetyMarginPercent / 100)),
        sourcePath: rule.sourcePath, contentSha256: rule.contentSha256 };
    });
    const protectedRuleFiles = [...protectedFiles].sort(([left], [right]) => left.localeCompare(right, "en"))
      .map(([path, entries]) => {
        if (new Set(entries.map(rule => rule.surfaceId)).size !== 1) {
          throw new WorkingStoreError("invalid-input", "A protected source must belong to exactly one surface");
        }
        const bytes = readFileSync(containedPath(this.repositoryRoot, path));
        return { path: path.replaceAll("\\", "/"), surfaceId: entries[0].surfaceId,
          content: bytes.toString("utf8").replace(/^\uFEFF/, ""), contentSha256: hash(bytes),
          ruleIds: entries.map(rule => rule.id).sort() };
      });
    return { rules: projected, protectedRules, protectedRuleFiles };
  }

  metadata(working, evaluatorCommand, configuration = working.modelConfiguration) {
    const displaySha256 = snapshotHash(working.display);
    const ruleIssuesSha256 = snapshotHash(working.ruleIssues);
    const files = paths => paths.map(path => {
      const sha256 = hash(readFileSync(containedPath(this.hostedRoot, path)));
      if (loadedModules.has(path) && loadedModules.get(path) !== sha256) {
        throw new WorkingStoreError("context-changed", "The running Workbench implementation changed on disk; restart before continuing");
      }
      return { path: `hosted_copilot/${path}`, sha256 };
    });
    return {
      ruleAssistance: {
        model: configuration.effectiveProfiles.default.model,
        reasoningEffort: configuration.effectiveProfiles.default.reasoningEffort,
        profiles: configuration.chatProfiles, maximumPromptBytes: 393216,
        displaySha256, catalogSha256: working.display.catalog.contentSha256,
        protectedRulesSha256: working.display.catalog.protectedRulesContentSha256, ruleIssuesSha256,
        authoritySha256: snapshotHash({ files: files(assistanceFiles), display: displaySha256,
          ruleIssues: ruleIssuesSha256, evaluator: evaluatorCommand })
      },
      relationshipReview: { schemaVersion: 1,
        authoritySha256: snapshotHash({ display: displaySha256, files: files(relationshipFiles) }),
        model: configuration.effectiveProfiles.ruleEvaluation.model,
        reasoningEffort: configuration.effectiveProfiles.ruleEvaluation.reasoningEffort,
        deadlineMilliseconds: 300000 }
    };
  }

  load(evaluatorCommand) {
    const input = this.catalog();
    this.store.validateContext(input);
    const working = this.store.loadWorkingData();
    const policy = this.tokenPolicy(input);
    const projection = this.projection(input, policy);
    const display = {
      $schema: "workbench-display-v4.schema.json", schemaVersion: 4, kind: "hosted-rule-workbench-display",
      generatedAt: working.displayEvidence.generatedAt, readOnly: true,
      sourceFiles: working.displayEvidence.sourceFiles, reconciliation: { status: "ready" },
      candidates: working.displayEvidence.candidates,
      catalog: { contentSha256: input.catalogSha256, protectedRulesContentSha256: input.protectedRulesSha256,
        ...projection }, guidanceCapacity: this.capacity(policy)
    };
    this.validate(display, "workbench/workbench-display-v4.schema.json");
    this.validate(working.ruleIssues, "workbench/workbench-rule-issues-v4.schema.json");
    delete working.displayEvidence;
    working.display = display;
    if (evaluatorCommand !== undefined) working.runtime = this.metadata(working, evaluatorCommand);
    return working;
  }
}
