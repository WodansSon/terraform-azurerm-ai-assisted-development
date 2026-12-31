# Code Review Compliance Contract

This file is the single source of truth for code review compliance in this repository.

## Consumers

Two independent review workflows MUST follow this contract:

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Auditor
  - Requires EOF Load: yes
  - Goal: review local workspace changes deterministically.
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Auditor
  - Requires EOF Load: yes
  - Goal: review committed branch changes deterministically.
- Consumer: `.github/skills/review-coordinator/SKILL.md`
  - Role: Coverage coordinator
  - Requires EOF Load: yes
- Consumer: `.github/skills/review-reviewer/SKILL.md`
  - Role: Primary reviewer
  - Requires EOF Load: yes

The entry-point skills define the execution flow and output template.
This core contract defines the shared review rules, evidence hierarchy, finding classification, handoff model, coverage routing, and output semantics.
`azproviderlint` execution and reporting are defined by `.github/contracts/review-linter.md`.

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- Workspace contributor guidance
  - Repo-level contributor documentation in common workspace locations such as `CONTRIBUTING.md` and `contributing/README.md`
  - .github/pull_request_template.md
  - README or subsystem documentation when directly relevant to touched files
- Workspace file-scoped instructions, applicable contracts, rules, selected companions and skills
  - .github/instructions/**/*.instructions.md
  - .github/contracts/*.md
  - .github/rules/**/*.md
  - .github/companions/**/*.md
  - .github/skills/**/SKILL.md
- Target-provider contributor guidance, when present in the workspace or explicitly fetched as evidence
  - contributing/topics/**/*.md
  - Especially acceptance testing, documentation, naming, schema, and PR guidance in hashicorp/terraform-provider-azurerm
- This contract
  - Authoritative for review methodology in this repository
  - Defines evidence rules, classification rules, and linter reporting requirements

Conflict resolution:

- This contract is authoritative for review process, finding classification, verification requirements, and linter section behavior.
- Current workspace contributor documentation is authoritative for repo-specific expectations.
- File-scoped instructions and loaded skills are authoritative for the files they govern.
- If older prompt wording conflicts with current contributor guidance or file-scoped instructions, follow the contributor guidance and this contract.
- If upstream provider guidance is used, it must not override explicit current-workspace guidance unless the workspace is the provider repo under review or the workspace guidance explicitly defers to upstream.

## Rule IDs

Rules are identified by stable IDs so both review entry-point skills can reference the same requirement set without drifting.

ID format:
- REVIEW-<AREA>-<NNN>

Areas:
- EVID = evidence and verification guardrails
- CLASS = finding classification
- COVER = deterministic coverage routing and review order
- FILE = change-set coverage and file handling
- SCOPE = file-type-specific review coverage
- TEST = acceptance test review guidance
- OBS = observation-only design guidance
- OUT = required review output semantics

## Evidence hierarchy

When a review claim affects correctness, severity, or merge readiness, use this evidence order:

1. Changed files and the actual diff under review
2. Current workspace contributor guidance and file-scoped instructions
3. Current workspace implementation details, tests, and surrounding code
4. Tool output, including azproviderlint
5. External references for semantics only, when workspace evidence is insufficient

If evidence is missing for a claim that would change severity or requested action, do not guess.

# Contract Rules

<a name="review-evid-rules"></a>

## Evidence and verification

<a name="review-evid-001"></a>

### REVIEW-EVID-001: Do not guess when evidence is required
- Rule: If a compliance-relevant or correctness-relevant claim cannot be backed by available evidence, do not invent it.
- Rule: Before freezing a review, verify every source citation against explicitly numbered, one-based evidence from the cited file and revision. Match the actual text and both ends of a range using `rg -n` or equivalent numbered output. Never count unnumbered lines or use a hunk header as the location of a finding.
- Rule: Use the reviewed side for current text and the explicitly identified old side for removed text. If a number cannot be verified, retain the supported finding with a precise file and symbol or section and disclose the missing coordinate. Do not invent a line for an absent file.
- Reviewer behavior: report only the finding supported by [REVIEW-CLASS-*][review-class-rules], ask for clarification, or disclose the evidence gap. Missing evidence alone is not a Concern.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Repeated audits of identical text cited adjacent blank lines when the affected matches lacked explicit numbers. See [numbered evidence][docs-citations]. This is a review accuracy check, not an AzureRM coding requirement.

<a name="review-evid-002"></a>

### REVIEW-EVID-002: Verify display artifacts before flagging formatting or encoding issues
- Rule: Terminal wrapping, diff truncation, and chat rendering artifacts must be verified against actual file content before being reported as Issues.
- Reviewer behavior: use file reads to confirm the content before flagging syntax, formatting, encoding, or line-break corruption.

<a name="review-evid-003"></a>

### REVIEW-EVID-003: Attribute policies to real sources
- Rule: Do not claim that a style or implementation rule is mandatory unless it is supported by a current contributor document, instruction file, skill, implementation pattern, or this contract.
- Reviewer behavior: avoid invented policy language such as "must" or "required" when the source only supports a preference.

<a name="review-evid-004"></a>

### REVIEW-EVID-004: Discover contributor-guidance paths before claiming absence
- Rule: Do not assume repo-level contributor guidance always lives at `CONTRIBUTING.md`.
- Rule: Check common workspace locations such as `CONTRIBUTING.md` and `contributing/README.md` before claiming contributor guidance is absent.
- Rule: When reviewing a `terraform-provider-azurerm` style workspace, treat `contributing/README.md` as repo-level contributor guidance when present.

<a name="review-evid-005"></a>

### REVIEW-EVID-005: Perform post-tool verification silently
- Rule: When tool output needs confirmation against current file content, diff context, or surrounding code, perform that verification silently.
- Rule: Do not narrate intermediate verification steps such as reading files, checking lines, confirming linter findings, or comparing tool output against workspace content.
- Rule: Reviews should present only the final evidence-backed conclusions, not the internal process used to reach them.

<a name="review-evid-006"></a>

### REVIEW-EVID-006: Every invocation is a fresh audit run
- Rule: Every invocation of a code review entry-point skill is a new audit run.
- Rule: Do not reuse prior git output, linter output, file classifications, or review conclusions from earlier turns in the conversation.
- Rule: A previous review in the conversation is not evidence for the current run.
- Rule: All review findings must be based on commands and file reads executed during the current invocation.
- Rule: If the required commands for the selected review type were not rerun in the current invocation, do not emit a normal review output.

<a name="review-evid-007"></a>

### REVIEW-EVID-007: Describe only current-run facts
- Rule: Do not compare the current review invocation to earlier invocations in user-visible output.
- Rule: Do not use comparative carry-over wording such as `still`, `again`, `reloaded`, `same as before`, `remains`, or `continues` when describing current-run evidence unless directly quoting user input or tool output.
- Rule: State current-run facts directly from the evidence gathered in the current invocation.

<a name="review-evid-008"></a>

### REVIEW-EVID-008: Do not reuse prior review body text
- Rule: Do not reuse, quote, paraphrase, or summarize a prior review body as the current review output, even when the reviewed change-set and findings are unchanged.
- Rule: Reconstruct the review body from current-run evidence and the current workflow template requirements for every invocation.

<a name="review-evid-009"></a>

### REVIEW-EVID-009: Do not use helper scripts for trivial deterministic checks
- Rule: For trivial deterministic facts that can be derived directly from the diff or file content, do not run ad hoc scripts, helper commands, or terminal calculations merely to prove them.
- Rule: Examples include string length checks, substring presence, obvious regex-shape checks, simple line counts, literal value comparisons, and other facts that can be reasoned from the reviewed content without external execution.
- Rule: Use direct file evidence and reviewer reasoning for those facts unless the user explicitly asks for executable validation.
- Reviewer behavior: do not create or run focused shell snippets, PowerShell expressions, WSL commands, or one-off scripts just to verify a trivial literal property during normal review flow.

<a name="review-evid-010"></a>

### REVIEW-EVID-010: Do not invent prerequisite or validation scripts
- Rule: Do not invent, assume, or execute repo-local prerequisite scripts, validation wrappers, or helper entrypoints unless they are explicitly named by the active entry-point skill, the shared contract, current workspace guidance, or the user.
- Rule: In review flow, a nonexistent or unstated script name such as a made-up `validate-*.ps1` helper is not valid evidence gathering.
- Reviewer behavior: if a needed validation path is not explicitly provided by the entry-point skill or workspace guidance, use the approved direct evidence paths instead of creating or invoking a guessed script.

<a name="review-evid-011"></a>

### REVIEW-EVID-011: Verify required guidance before use
- Rule: Marker checks apply only to toolkit files. Follow the provider checkout's own instructions, including applicable `AGENTS.md` files, without requiring toolkit markers on them.
- Rule: Keep the minimum guidance required by [REVIEW-SCOPE-*][review-scope-rules] and select additional guides only as needed. A link alone does not require following every reference.
- Rule: Read each required toolkit contract, rule file, skill and selected companion to EOF in the current run. Verify the expected HTML comment on the last non-empty line. For rule files and non-documentation companions, uppercase the filename without `.md` and append `-EOF`. For on-demand documentation examples, use the marker convention in the shared documentation contract. A search result or marker alone does not establish a complete read.
- Rule: Stop before using incomplete guidance or claiming preflight success if any required read or marker cannot be verified. Reuse complete, verified reads within this run.

<a name="review-class-rules"></a>

## Finding classification

<a name="review-class-001"></a>

### REVIEW-CLASS-001: Issues are for actual problems only
- Rule: An Issue must be a real defect, regression, policy violation, missing requirement, or correctness risk with evidence.
- Rule: Do not place stylistic preferences or speculative concerns in Issues.

<a name="review-class-001a"></a>

### REVIEW-CLASS-001A: Blocking classification requires concrete current-run harm
- Rule: Keep a concern in `ISSUES` only when current-run evidence proves a present defect, destructive behavior, policy violation, concrete state corruption risk, or another clearly blocking correctness failure.
- Rule: Unless another rule makes the finding blocking by definition, apply [REVIEW-CLASS-002] and [REVIEW-CLASS-002C] to non-blocking findings.

<a name="review-class-001b"></a>

### REVIEW-CLASS-001B: Certain variant-ownership and lifecycle defects are blocking by definition
- Rule: For a variant-constrained managed surface, if current-run evidence shows that a generic identifier, generic ID validator, generic importer, or generic lookup path can admit or hydrate a foreign variant before a later discriminator check rejects it, that ownership-boundary concern is blocking by definition and must remain in `ISSUES`.
- Rule: For that same variant-constrained surface, if current-run evidence shows that a later lifecycle window such as delete can still mutate or destroy the foreign variant after read or update already applies a discriminator guard, that lifecycle-symmetry concern is blocking by definition and must remain in `ISSUES`.
- Rule: Do not downgrade either path merely because the current run did not execute a live foreign-variant fixture.

<a name="review-class-001c"></a>

### REVIEW-CLASS-001C: Provider-induced optional-state drift is blocking
- Rule: For `optional-state-drift`, establish [field ownership][impl-read-ownership] under [IMPL-SCHEMA-001]. Trace the remote result through Read or import to final state and the next plan. Report a blocking Issue when the change demonstrably hides a managed addition, edit or deletion, loses recoverable managed values, or exposes internal metadata as user-managed input. Show the affected key or property and the incorrect state or plan.
- Rule: Do not flag accurate refresh of external changes. With a fully managed map, planning removal of an externally added key absent from configuration is expected unless ignored. Distinguish this from repeatedly planning removal of a service-owned key that the service recreates. A computed value absent from configuration is not by itself a defect.
- Rule: An import exclusion triggers inspection, not a finding by itself. Check what the ignored paths cover, what a fresh import can recover and what an ordinary refresh must retain. Apply [REVIEW-TEST-007] to justified exclusions. Missing ownership evidence alone is not a finding.

<a name="review-class-002"></a>

### REVIEW-CLASS-002: Observations are non-blocking
- Rule: An Observation is an evidence-backed suggestion, design preference or follow-up the contributor can consider without investigating a specific risk. Use `classification=observation` and `severity=observation`.
- Rule: If the current implementation is acceptable under the available evidence, keep it out of Issues even if another design might be preferable.

<a name="review-class-002a"></a>

### REVIEW-CLASS-002A: Evidence-backed non-blocking concerns must remain visible
- Rule: Preserve every evidence-backed non-blocking finding from mandatory checks and routed passes in `OBSERVATIONS` or `CONCERNS` according to its final classification.
- Rule: Do not omit such a concern solely because another issue already blocks merge, because the concern does not change the overall verdict, or because a shorter review would be more convenient.

<a name="review-class-002b"></a>

### REVIEW-CLASS-002B: Distinguish update policy violations from residual-state risks
- Rule: A proven violation under [REVIEW-SCOPE-005I] or a concrete update defect is an `ISSUE` under [REVIEW-CLASS-001A]. Do not require observed data loss to report a mandatory policy violation.
- Rule: A specific request-shape or residual-state risk meeting [REVIEW-CLASS-002C] is a Concern when neither a violation nor a defect is proven. An SDK exposing both PUT and PATCH is not itself a finding.
- Rule: Do not drop that concern merely because stronger ownership, lifecycle, or import-drift issues already exist in the same review.

<a name="review-class-002c"></a>

### REVIEW-CLASS-002C: Concerns require a specific investigation
- Rule: In local and committed reviews, use `classification=concern` and `severity=concern` for a non-blocking risk only when current evidence identifies a concrete condition in scope, a credible way it could fail and a specific potential consequence. State what is unproven. A proven Issue takes precedence.
- Rule: Record `presentation.recommendedInvestigation` with the specific check and evidence that would resolve the uncertainty. Ask the contributor to investigate and either address the risk or explain why the behavior is appropriate. Do not prescribe a fix, claim the failure occurred or require a response for merge readiness.
- Rule: Independently implemented transformations of the same input for the same purpose can diverge if only one implementation changes. Cite both paths and identify the affected outcome; investigate whether their semantics must match. Similar names, different file placement or intentionally different requirements alone do not establish a risk.
- Rule: Do not promote preferences, speculation, hypothetical requirements or missing information alone to Concerns. Keep a supported suggestion as an Observation; omit unsupported findings. A coverage category (`issueClasses`) or review type (`thought-or-concern`) does not determine classification.
- **Provenance**: Local safeguard
- **Evidence**:
  - An unverified cleanup path ([REVIEW-TEST-005]) or changed request shape ([REVIEW-CLASS-002B]) can warrant investigation without establishing a defect. This distinction is toolkit policy, not an upstream merge requirement.

<a name="review-class-003"></a>

### REVIEW-CLASS-003: Strengths must be factual
- Rule: Strengths should call out concrete, evidenced positives.
- Rule: Do not use Strengths to pad the review with generic praise.

<a name="review-class-004"></a>

### REVIEW-CLASS-004: One finding, one classification
- Rule: Each distinct finding appears in exactly one of Observations, Concerns or Issues. Strengths are separate positive feedback.
- Rule: If severity is uncertain, choose the lower justified classification and explain why.

<a name="review-class-005"></a>

### REVIEW-CLASS-005: Fixes must be deterministic
- Rule: Each Issue should point to a single, concrete correction path.
- Rule: Do not present multiple alternative fixes unless the user explicitly asked for options.

<a name="review-class-006"></a>

### REVIEW-CLASS-006: Final moderation owner integration boundary
- Rule: The final moderation owner is the [`review-moderator`](../skills/review-moderator/SKILL.md) skill and its dedicated contract (`.github/contracts/review-moderator.md`).
- Rule: The advocate pass is the [`review-advocate`](../skills/review-advocate/SKILL.md) skill and its dedicated contract (`.github/contracts/review-advocate.md`); it adds commentary to the full findings set but does not own final visibility or final classification.
- Rule: When a review entry-point skill runs the final moderation owner, the routed owner's rules govern how the full workflow findings set is merged, normalized, classified, retained, or omitted as duplicate for final visible output.
- Rule: The final moderation owner must not violate [REVIEW-CLASS-004]; every surviving concern still resolves to exactly one classification.
- Rule: This shared contract does not define the routed moderation owner's method or merge rules; review flows that do not run a final moderation owner are unaffected.

<a name="review-handoff-rules"></a>

## Workflow handoff structure

<a name="review-handoff-001"></a>

### REVIEW-HANDOFF-001: Intermediate findings use one shared semantic shape
- Rule: Before output is frozen, the review workflow must treat routed-role findings as internal intermediate records rather than free-form unlabeled prose.
- Rule: Each intermediate record must conform to `.github/instructions/review-workflow-handoff.schema.json`.
- Rule: Each intermediate record must be able to express `id`, `roles`, `title`, `scope`, `severity`, `evidence`, `reasoning`, `confidence`, `classification`, and `visible`.
- Rule: `ruleReferences` is optional, but should be populated when a contract rule, instruction, or contributor-guidance source is part of the evidence chain.

<a name="review-handoff-002"></a>

### REVIEW-HANDOFF-002: Classification and visibility are workflow-owned fields
- Rule: The reviewer, architect and skeptic may emit `issue`, `concern` or `observation` records. Include the investigation at first emission for `concern` under [REVIEW-CLASS-002C]. Lowercase “concern” in general coverage instructions means a potential finding, not a predetermined classification.
- Rule: The advocate pass consumes the full finding set and communicates through `roleNotes`; it must not delete findings or replace them with a candidate-only state machine.
- Rule: The moderator pass consumes the full finding set, may merge genuine duplicates, and owns the final `classification` and `visible` values on surviving records.
- Rule: Derive `OBSERVATIONS`, `CONCERNS` and `ISSUES` mechanically from moderated records where `visible=true`, grouped by their moderated `classification` values.

<a name="review-handoff-003"></a>

### REVIEW-HANDOFF-003: Routed passes may add or refine records, but must preserve shape
- Rule: The primary review pass, architect pass, and skeptic pass may add records or enrich existing records with evidence and reasoning, and later routed passes may annotate or normalize those records, but all passes must preserve the shared field set.
- Rule: Routed passes must not replace a structured intermediate record with an unlabeled prose note that loses `scope`, `evidence`, `classification`, or `visible`.
- Rule: When multiple passes touch the same concern, enrich one record rather than cloning duplicate records.
- Rule: When a record carries originating mandatory `issueClasses` lineage, routed passes must preserve that lineage unless a later moderator-owned genuine duplicate merge consolidates it under one survivor.

<a name="review-handoff-005"></a>

### REVIEW-HANDOFF-005: Roles communicate through schema updates, not free-form debate
- Rule: Routed roles communicate by adding evidence, reasoning, `roles`, `ruleReferences`, or `roleNotes` to the shared schema record, not by inventing a separate unstructured dialogue channel.
- Rule: If a role challenges an earlier finding, that challenge must be recorded inside the shared schema record rather than as disconnected prose.

<a name="review-handoff-006"></a>

### REVIEW-HANDOFF-006: Reviewer-to-handoff serialization is mandatory before routed roles
- Rule: If the primary review pass discovers an evidence-backed concern, that concern must exist as a schema-conformant [REVIEW-HANDOFF-*][review-handoff-rules] record before [`review-architect`](../skills/review-architect/SKILL.md), [`review-skeptic`](../skills/review-skeptic/SKILL.md), [`review-advocate`](../skills/review-advocate/SKILL.md), or [`review-moderator`](../skills/review-moderator/SKILL.md) begin.
- Rule: The workflow must fail closed if the reviewer analysis says a concern exists but no corresponding structured handoff record was emitted for it.
- Rule: Routed roles and the presentation layer are not responsible for recovering findings that the reviewer failed to serialize into the handoff record set.

<a name="review-handoff-006a"></a>

### REVIEW-HANDOFF-006A: Mandatory issue-class concerns emit records immediately
- Rule: When a mandatory issue-class check yields an evidence-backed concern, the primary review pass must emit the corresponding schema-conformant [REVIEW-HANDOFF-*][review-handoff-rules] record immediately rather than deferring serialization to a later bulk step.
- Rule: The primary review pass must update the applicable row-level and matrix-level linkage state for that emitted record before moving to the next mandatory issue-class check or control window.
- Rule: A mandatory issue-class concern must not exist only in reviewer memory or transient prose notes while the workflow continues auditing other checks.
- Rule: When a record is emitted for a mandatory issue-class concern, preserve the originating `issueClasses` value on that record so later workflow stages can validate concern-family survival mechanically.

<a name="review-handoff-004"></a>

### REVIEW-HANDOFF-004: The handoff shape is semantic, not transport-specific
- Rule: The workflow may represent the intermediate record as structured markdown, table-like text, or JSON-like state, but the semantic fields and statuses must remain stable.
- Rule: The intermediate record is workflow-internal and must not force a new reader-visible section in the final review body.

<a name="review-coord-rules"></a>

## Deterministic coverage routing

<a name="review-coord-001"></a>

### REVIEW-COORD-001: Build a deterministic coverage matrix before findings
- Rule: After the selected review scope is resolved and changed files are classified, the workflow must build a deterministic coverage matrix before findings are drafted or frozen.
- Rule: The workflow must load `.github/instructions/review-coverage-matrix.schema.json` to EOF before building the matrix.
- Rule: The coverage matrix must enumerate the applicable implementation file families, required lifecycle/control windows, required overlap surfaces, and mandatory issue-class checks for the current run.
- Rule: The coverage matrix must have a structured internal representation that conforms to `.github/instructions/review-coverage-matrix.schema.json`; prose intent alone is insufficient.
- Rule: The coverage matrix is part of review methodology, not an optional reviewer aid.

<a name="review-coord-001a"></a>

### REVIEW-COORD-001A: Matrix build and matrix completion are separate phases
- Rule: The workflow must build the structured coverage matrix before findings are drafted, but it must not require final matrix completion before the applicable workspace standards and scoped guidance needed for standards-dependent issue-class checks have been loaded.
- Rule: Matrix construction happens before standards-dependent finding analysis; matrix completion validation happens after the relevant contributor guidance, file-scoped instructions, and contracts needed for the required issue-class checks are available.
- Rule: Findings and routed roles remain blocked until the later completion-validation phase succeeds.

<a name="review-coord-002"></a>

### REVIEW-COORD-002: Changed implementation files use a fixed review order
- Rule: For changed implementation files under `internal/**/*.go`, the workflow must sort the applicable implementation files lexically before choosing a first review anchor.
- Rule: Inspect the operations for the actual surface first. For managed resources and data sources use `Importer`, `Create`, `Read`, `Update`, `Delete`, `CustomizeDiff` in that order where present. For a List, ephemeral resource, Action or provider function use its own `list`, `open`, `invoke` or `run` window respectively, not managed CRUD. Include configuration and any associated lifecycle hooks in that window. Then inspect explicit validation, mode and ownership helpers, registration, tests, docs and associations in order where applicable.
- Rule: If a given window does not exist for that surface, record it as not applicable and continue with the next required window rather than changing the order.
- Rule: Freeform surrounding reads may happen only after the required control-window reads for the current matrix row are complete.

<a name="review-coord-003"></a>

### REVIEW-COORD-003: New resources require overlap and ownership scans
- Rule: When review scope adds a brand-new resource under `internal/**/*.go`, the workflow must inspect overlapping pre-existing sibling surfaces that can manage the same remote object even when those sibling surfaces are unchanged in the diff.
- Rule: The required overlap set includes, when applicable, the new resource itself, existing resources that can overlap ownership, existing data sources or list resources that expose the same remote object shape, route or association or referencing surfaces, and explicit mode or ownership validation helpers.
- Rule: Overlap surfaces for new resources must be materialized as explicit file-path rows in the structured coverage matrix, not merely as inferred categories.
- Rule: Overlap surfaces must be added to the deterministic coverage matrix and inspected with the same fixed control-window order when those windows exist.

<a name="review-coord-003a"></a>

### REVIEW-COORD-003A: Variant-constrained ownership surfaces prioritize ownership and lifecycle first
- Rule: For a new or materially changed managed surface whose ownership is constrained to a discriminator, mode, subtype, or other remote-object variant, the first cold-review priority is ownership boundary and lifecycle symmetry, not secondary polish findings.
- Rule: Before treating metadata filtering, test-shape completeness, or similar secondary concerns as the lead finding, the workflow must first answer whether the surface can adopt foreign variants, mutate foreign variants, destroy foreign variants, and keep import or read or update or delete behavior symmetric for variant ownership.
- Rule: For a variant-constrained managed surface, the primary review pass must explicitly complete and record the outcome of the ownership-boundary and lifecycle-symmetry checks before freezing any later issue class on that same surface.
- Rule: If current-run evidence does not support an ownership-boundary or lifecycle-symmetry concern, the workflow must still justify that completion from the inspected importer, identifier validation, lookup, read, update, and delete paths rather than skipping straight to secondary findings.
- Rule: If the importer, ID validator, lookup helper, or read path accepts a generic identifier that can resolve to foreign variants outside the surface's intended ownership slice, treat that as an immediate trigger for ownership-boundary inspection rather than a downstream follow-up check.
- Rule: When current-run evidence on the managed surface itself shows that a generic identifier, importer, ID validator, lookup helper, or read path can resolve or hydrate an out-of-scope object into state, the workflow must materialize an ownership-boundary concern immediately at the justified classification; do not wait for an unchanged sibling overlap surface before emitting that record.
- Rule: A variant-constrained surface that uses a generic ID type, generic ID validator, or generic lookup helper and only checks the discriminator after the lookup or read has already resolved the remote object has already shown enough evidence for an ownership-boundary concern unless the earlier identifier or lookup path itself enforces the discriminator.
- Rule: When read or update contains a discriminator or subtype guard only after a generic ID or generic lookup path has already resolved the remote object, treat that as affirmative evidence that foreign variants can be admitted into the lifecycle and emit the ownership-boundary concern immediately.
- Rule: When the same variant-constrained surface can admit an out-of-scope object through import or read, but later lifecycle windows reject it, mutate it inconsistently, or still delete it, the workflow must materialize a distinct lifecycle-symmetry concern immediately before moving on to other issue classes on that surface such as update-shape-and-residual-state, optional-state-drift, minimum acceptance-matrix coverage, or docs-example correctness.
- Rule: When the same surface shows a read-time or update-time discriminator guard after generic resolution, inspect delete against that same path immediately. If delete still proceeds on the generic ID without the same guard, materialize the lifecycle-symmetry concern even when no explicit foreign-variant fixture exists in the current test suite.

<a name="review-coord-004"></a>

### REVIEW-COORD-004: Provider reviews have mandatory issue-class checks
- Rule: Route affected provider registrations, service generation and client dependencies under `companion-completeness` and List query behavior under `identity-list-docs-tests` per [REVIEW-SCOPE-005J]. Include new surfaces and SDK or layout migrations even without a provider registration or List diff, and changes confined to a registration, client, helper, generation directive or output. Record each applicable outcome in row and matrix evidence separately from migration documentation and identity generation.
- Rule: For AzureRM provider reviews, route `changelog-entry` once per change-set under [REVIEW-SCOPE-007], including when the only change is a changelog entry. This check is not restricted to Go resources.
- Rule: Route `companion-completeness` under [REVIEW-SCOPE-004B] on changed resource and data source implementation paths (including helpers and registration), affected reference pages, and versioned upgrade guide changes. Do not wait for a documentation diff. Record the transition decision for each affected object and the separate reference and guide outcomes in row and matrix evidence. A changelog check does not cover either outcome.
- Rule: For new or changed provider resources, data sources, or list resources under `internal/**/*.go`, the workflow must perform mandatory issue-class checks rather than relying on ad hoc reviewer heuristics alone.
- Rule: The mandatory issue-class families are ownership overlap, import or read or update or delete mode-gating symmetry, destructive-path gating, poller terminal-failure handling, raw configuration and plan safety, validator-to-doc parity for blocking conditions, companion artifact completeness, list-resource exception handling, identity/list/docs/test companion coverage, update-shape-and-residual-state behavior, optional-state-drift behavior, and applicable acceptance-test matrix coverage for new managed resources and materially new managed modes under [REVIEW-TEST-002A].
- Rule: Schedule `ownership-overlap` under [REVIEW-SCOPE-005] when a change can affect a separately managed property or membership, including changes confined to a parent, association or shared helper. Require evidence from both sides even for existing resources. Keep the additional overlap rows for new resources under [REVIEW-COORD-003].
- Rule: Require `raw-config-safety` and `default-mapping` independently on every changed AzureRM Go implementation row under `internal/**` and on the matrix when any such row exists. Include helper-only changes. After standards load, apply [REVIEW-SCOPE-005] to the affected paths.
- Rule: For `raw-config-safety`, include changes to a caller, guard, or helper even if the getter itself is unchanged. Do not gate this check on a `CustomizeDiff` method, a literal getter in the diff, or a lint result. It is inapplicable only when no raw configuration or plan read is affected.
- Rule: For `default-mapping`, check for missing as well as incorrect conversions. Include schema-only, validator-only, and Read-only changes. It is inapplicable only when no affected input or output has default or omission semantics to check.
- Rule: Record each check's affected path and outcome in row and matrix `evidenceNotes`. A compliant path completes the check without a finding. Close each matrix-level check after all required rows are accounted for; it is not applicable only if all those rows are. Missing evidence is not proof of inapplicability.
- Rule: For `poller-terminal-failure`, apply [IMPL-WF-007] to the caller and the poller together. Trace the operation deadline and terminal errors through the actual SDK helper. Include removed waits, helper-only changes and every affected typed Update or Delete write even when no wait is visible ([REVIEW-SCOPE-005G]). Review how service-specific waits are implemented, not whether the developer should have chosen them. Do not raise a finding about their presence or absence without evidence of a defect.
- Rule: Route new or changed managed Create operations and Resource Identity declarations, generation inputs, tests and persistence paths through `identity-list-docs-tests` under [REVIEW-SCOPE-005G]. Include helper-only changes and Create paths with no import check, callback or Resource Identity declaration. Record timeout, target scope, import protection, persistence, Read handoff and generation outcomes separately; one cannot prove another.
- Rule: For new ordinary typed implementations and explicit Typed SDK conversions, check decoding under [REVIEW-SCOPE-005] independently in managed Create and each supported Update or in data source Read, even without a model or decoder in the diff. Include affected data source arguments and outputs for schema-only and helper-only changes.
- Rule: Route affected typed and untyped managed targets through `identity-list-docs-tests` under [REVIEW-SCOPE-005G]. Include import, Read, Update and Delete paths affected solely by helper, client or SDK dependency changes, even without a resource diff. Record target consistency, Resource Identity, Create and typed Update handoffs, Read removal, typed Update lookup failures, and typed Delete inputs and completion separately where applicable. Include handoffs and Delete inputs affected only by import or Read mapping changes. Check each affected managed Create deadline (both SDKs) and each typed Read, Delete and supported Update deadline independently, even without a poller.
- Rule: Route affected typed data source lookups through `identity-list-docs-tests` under [REVIEW-SCOPE-005G], including changes confined to factories, helpers, clients or SDK dependencies. Record the Read default, supplied context, requested target, lookup outcome (including selection among matches) and final Terraform ID separately from each other and from managed Read removal, even when callers share a helper.
- Rule: Under `identity-list-docs-tests`, check data source coverage separately under [REVIEW-TEST-001] for new data sources, materially changed lookup behavior even without a test diff, and changes to lookup tests or their helpers.
- Rule: Route affected typed Delete protections through `destructive-path-gating` under [REVIEW-SCOPE-005G], including changes confined to feature defaults, configuration expansion, helpers or request options. Check permission separately from completion.
- Rule: Require `docs-example-correctness` for changed reference pages and affected function examples under [REVIEW-SCOPE-004A], including example-only changes. Account for removed example content as well as additions. Check affected function page completeness under `companion-completeness`.
- Rule: For docs example correctness in generic review, acceptance-test-backed or implementation-backed Terraform HCL is sufficient local evidence for user-facing field-key, map-key, and casing parity when the docs Example is demonstrating that same user-facing configuration shape; do not require a separate API-layer proof before surfacing that mismatch.
- Rule: When changed docs and local acceptance-test-backed or implementation-backed HCL both show the same Terraform argument as a map or object literal, the review must compare those keys directly for spelling/casing parity and surface the mismatch as docs-example correctness when they differ.
- Rule: For variant-constrained managed surfaces, ownership-boundary and lifecycle-symmetry checks remain mandatory first-pass issue classes under [REVIEW-COORD-003A], and later issue classes do not satisfy them.
- Rule: Route `optional-state-drift` under [REVIEW-CLASS-001C] for affected managed map or object mappings and import exclusions on user-managed fields. Include schema-only and helper-only changes, filtering by prior keys and full-response fallbacks when prior state is empty.
- Rule: Route new or materially changed managed-resource Update paths through [REVIEW-SCOPE-005F] and [REVIEW-SCOPE-005I] under `patch-residual-state`, including schema, plan, callback wiring and shared helper changes even when the client call is unchanged. Include evidence-backed risks from broader request shapes or omitted values. Apply [REVIEW-CLASS-002B] to each concern.
- Rule: For new or materially changed promised `Optional` + `Computed` resets, route `acceptance-test-matrix` independently under [REVIEW-TEST-001] even without a test diff. Include maintenance of existing resources.
- Rule: Treat the primary review pass as a broad serializer: when an applicable issue class yields an evidence-backed concern, emit that concern immediately as its own shared handoff record and keep it separate unless it is genuinely the same underlying concern as another emitted record.
- Rule: The primary review pass must not suppress, merge, downgrade, dismiss, or otherwise filter an evidence-backed concern merely because another concern appears stronger or more likely to determine the final verdict; downstream routed stages own that filtering work.
- Rule: If an applicable mandatory issue class does not yield a concern, the current run must still complete it with evidence-backed justification through the structured matrix state rather than leaving it implicit.

<a name="review-coord-005"></a>

### REVIEW-COORD-005: Active-file bias is forbidden for initial routing
- Rule: The active editor file, search result ordering, or PR wording must not decide the initial review route for committed or local review.
- Rule: The active editor file may be used only as a convenience after the deterministic coverage matrix is built.
- Rule: If the active file belongs to a required matrix row, review it when that row's fixed order is reached rather than jumping to it early.

<a name="review-coord-005a"></a>

### REVIEW-COORD-005A: Family grouping prefers explicit code anchors over filename intuition
- Rule: When the workflow groups files into a resource family, it should prefer explicit code anchors over filename intuition alone.
- Rule: Trace the service registration to the declaring package and receiver, then locate its methods across the package. An added operation file for an existing registered Terraform type is not by itself a brand-new resource; identical receiver names in different packages do not establish shared ownership.
- Rule: Relevant anchors include shared ID parsers, shared validation helpers, shared registration entries, shared route or association references, shared ownership or mode helpers, shared ARM ID types, and shared SDK client methods or resource paths that manage the same remote object.
- Rule: For a variant-constrained managed surface, an unchanged sibling resource, data source, or list resource is an overlap surface when it shares the same ARM ID type or the same SDK `Get`/`Create`/`Update`/`Delete` remote-object method family, even if the sibling surface is more generic than the changed resource.
- Rule: When those shared-ID or shared-method anchors exist, the overlap surface must be materialized as its own explicit file-path row in the matrix rather than left implicit in prose.
- Rule: If family boundaries remain ambiguous after checking those anchors, prefer broader inclusion in the coverage matrix over omission.

<a name="review-coord-006"></a>

### REVIEW-COORD-006: Findings cannot freeze before coverage completion
- Rule: Findings, routed review-role passes, and final output must not freeze until the deterministic coverage matrix is complete.
- Rule: A coverage-matrix row is complete only when every required window is present in `completedWindows` or `notApplicableWindows`, and every required issue class is present in `completedIssueClasses` or `notApplicableIssueClasses`.
- Rule: A coverage matrix is complete only when every required row is complete, every top-level required issue class is present in `completedIssueClasses` or `notApplicableIssueClasses`, and all not-applicable states are justified by current-run evidence.
- Rule: A required issue class must not be marked `completed` until every evidence-backed finding is serialized into the shared [REVIEW-HANDOFF-*][review-handoff-rules] record set, including both non-blocking classifications.
- Rule: A required issue class that found an evidence-backed concern must link that concern to at least one handoff record ID through `issueClassToRecordIds` before the issue class can be marked `completed`.
- Rule: Every handoff record ID referenced by a row-level `issueClassToRecordIds` entry must also appear in that row's `emittedRecordIds` and in the matrix-level `emittedRecordIds`.
- Rule: Before any routed role begins, the workflow must assert that every evidence-backed concern discovered in the primary review pass is represented by at least one emitted handoff record ID; if that assertion fails, the review must hard-stop.
- Rule: The primary review pass must keep `emittedRecordIds` and `issueClassToRecordIds` current as concerns are discovered so the later linkage-validation phase is validating already-emitted workflow state rather than reconstructing reviewer memory after the fact.
- Rule: Standards-dependent issue-class checks may be marked complete only after the relevant workspace standards and scoped guidance needed to evaluate them have been loaded in the current run.
- Rule: When a mandatory overlap surface or issue-class check has not been completed, the workflow must continue auditing rather than drafting or freezing findings.

<a name="review-coord-006a"></a>

### REVIEW-COORD-006A: Router validation sub-phase is the canonical completion gate
- Rule: The router's validation sub-phase is the canonical mechanism that confirms coverage-matrix completion before findings or routed roles can proceed.
- Rule: Entry-point skills may orchestrate when that validation sub-phase runs, but they must not substitute looser prose-only completion checks for the router-owned validation step.
- Rule: If the router validation sub-phase cannot confirm the required row, window, issue-class, overlap-row, and evidence-backed completion invariants from current-run evidence, the workflow must hard-stop rather than continue to findings or routed roles.

<a name="review-coord-006b"></a>

### REVIEW-COORD-006B: Router owns post-review handoff-linkage validation before routed roles
- Rule: After the primary review pass has drafted its frozen current-run findings set and before any routed role begins, the workflow must invoke a router-owned post-review linkage-validation sub-phase.
- Rule: That router-owned linkage-validation sub-phase is the canonical mechanism that confirms reviewer-to-handoff synchronization, including `emittedRecordIds` and `issueClassToRecordIds`, before routed roles can proceed.
- Rule: Entry-point skills may orchestrate when that linkage-validation sub-phase runs, but they must not replace it with a bookkeeping assertion by the entry-point skill alone.
- Rule: If the router-owned linkage-validation sub-phase cannot confirm that every evidence-backed concern discovered in the primary review pass is represented by at least one emitted handoff record ID, the workflow must hard-stop rather than continue to architect, skeptic, advocate, or moderator.
- Rule: For variant-constrained ownership reviews whose current-run evidence supports separate ownership-boundary, lifecycle-symmetry, update-shape-and-residual-state, and optional-state-drift concerns, linkage validation must confirm those concerns remain separate records at the justified classifications rather than a collapsed prose summary.
- Rule: For variant-constrained managed-surface reviews whose current-run evidence makes ownership-boundary, lifecycle-symmetry, update-shape-and-residual-state, optional-state-drift, minimum acceptance-matrix coverage, or docs-example correctness applicable, linkage validation must confirm each applicable issue class ended as a separate emitted record or an evidence-backed completed/non-applicable state rather than disappearing into a partial subset of findings.
- Rule: Validate `patch-residual-state` independently of ownership, lifecycle, optional-state-drift and acceptance-matrix checks. Require links for each distinct policy violation, defect or supported risk; a compliant request completes the check without a finding.
- Rule: Validate `raw-config-safety` independently of lint and other classes. For each distinct finding, require its `issueClasses` lineage and matching row and matrix links under [REVIEW-HANDOFF-006A]. Reuse an existing record for the same lint finding, not a second Issue. One linked read cannot account for a different unsafe read.
- Rule: Validate `default-mapping` independently of raw reads, update clearing, and optional-state drift. Require row and matrix links for each distinct finding under [REVIEW-HANDOFF-006A]. When a single defect spans classes, retain all applicable links on one record.
- Rule: For [REVIEW-SCOPE-004B], verify `companion-completeness` against the changed paths, including Go-only transitions. Require links for each distinct reference or guide defect, even when another companion or changelog check passed.
- Rule: For [REVIEW-SCOPE-005J], verify separate evidence and finding links for each affected registration, client and query path. A local factory or a passing companion check cannot establish provider exposure or correct results.
- Rule: Require one matrix-level `changelogReport` under [REVIEW-SCOPE-007] after primary inspection, even with no findings. Validate it against the loaded presentation schema's report definition. Check the evidence and links for each distinct `changelog-entry` finding, not just the first block. An unperformed check is not an unverified result.
- Rule: Verify `optional-state-drift` independently of metadata, docs and acceptance coverage. Require row and matrix evidence for a completed check without a finding, justified inapplicability or a linked finding under [REVIEW-CLASS-001C]. Link a shared cause once across applicable checks.

<a name="review-coord-007"></a>

### REVIEW-COORD-007: Routed roles start only after coverage completion
- Rule: The routed review roles [`review-architect`](../skills/review-architect/SKILL.md), [`review-skeptic`](../skills/review-skeptic/SKILL.md), [`review-advocate`](../skills/review-advocate/SKILL.md), and [`review-moderator`](../skills/review-moderator/SKILL.md) must not start until the deterministic coverage matrix is complete.
- Rule: Partial primary-pass findings or partially populated intermediate records must not be handed to routed roles before matrix completion.
- Rule: If the coverage matrix cannot be completed from current-run evidence, the entry-point skill must hard-stop instead of starting routed roles on a partial audit.

## Change-set coverage and file handling

<a name="review-file-001"></a>

### REVIEW-FILE-001: Review the full change-set in scope
- Rule: Every changed file reported by the selected diff scope must be considered.
- Rule: Apply [IMPL-CODE-003] to each file in the selected snapshot, independently of Go scope or a visible header change. This check alone does not expand implementation or lint scope.
- Rule: Do not silently skip files.

<a name="review-file-002"></a>

### REVIEW-FILE-002: Classify changed files accurately
- Rule: Added, modified, deleted, staged, and untracked files must be counted and described accurately.
- Rule: Do not misclassify deleted files as modified files, or untracked files as tracked additions.

<a name="review-file-003"></a>

### REVIEW-FILE-003: Self-review recursion prevention is explicit
- Rule: If the invoked review entry-point skill file itself is part of the reviewed change-set, skip only that specific file.
- Rule: The skip must be disclosed explicitly in the review output.

<a name="review-file-003a"></a>

### REVIEW-FILE-003A: Local review scope should prefer the active local diff
- Rule: Local review should use the unstaged tracked diff as the primary review scope when it is non-empty.
- Rule: If the unstaged tracked diff is empty, local review should fall back to the staged tracked diff.
- Rule: If `git status --porcelain=v1` shows untracked files, inspect each reviewed untracked file directly from the workspace rather than treating untracked presence as a reason to skip review.
- Rule: If there are no tracked, staged, or untracked changes, local review must hard-stop instead of emitting an empty review body.

Local review scope decision table:

| Condition | Required action |
| --- | --- |
| Unstaged tracked diff is non-empty | Use the unstaged diff as the primary scope |
| Unstaged tracked diff is empty and staged tracked diff is non-empty | Fall back to the staged diff |
| Untracked files are present | Inspect each reviewed untracked file directly from the workspace |
| No tracked, staged, or untracked changes exist | Hard-stop rather than emitting a normal review |

<a name="review-file-004"></a>

### REVIEW-FILE-004: Committed review scope must prefer authoritative PR context
- Rule: When authoritative pull request metadata exists, committed review must use that pull request changed-file set and diff as the authoritative review scope and must not drift into unrelated branch-only commits.
- Rule: Deterministic pull request identifiers from user input or environment context are valid PR-scoped inputs. When an explicit PR number is available, the first choice is a direct shell-native HTTPS request for that same PR number to `https://api.github.com/repos/<owner>/<repo>/pulls/<number>/files`, using pagination when needed and without relying on the local `gh` binary. Otherwise use active or viewed PR context first, then any remaining allowed non-CLI GitHub-backed PR-files path.
- Rule: The preferred direct shell-native HTTPS request should use a JSON-returning request shape, for example a shell-native REST request that yields JSON directly rather than formatted web-response text. When the authoritative response is larger than the inline tool transport can carry comfortably, reduce it in-process to the fields needed for scope resolution or write a current-run transient JSON artifact from that already-authoritative response instead of trying to parse terminal wrapper text.
- Rule: PR summaries, issue-style or status metadata, browser links such as `Open on GitHub.com`, forbidden spill-file transports, and local cache or user-profile paths are never authoritative initial PR file scope. This includes tool-produced saved-output artifacts under paths such as `AppData`, `workspaceStorage`, `chat-session-resources`, `content.json`, or `content.txt` when they are being offered as the starting source of truth for PR file scope. Ignore them, continue with the next allowed GitHub-backed PR-files path, and never use `read_file` or shell commands against pre-existing or tool-spilled local artifacts to reconstruct authoritative PR scope.
- Rule: After authoritative PR scope has already been established from an allowed source, the current run may generate a transient local transport artifact from that already-authoritative dataset when needed for size or tool-shape reasons, as long as the workflow does not treat that artifact itself as a new authoritative source and the artifact is used only as a transport buffer for the current run.
- Rule: Tool-generated wrapper text such as "output too large" notices, saved-output banners, or other transport metadata is never part of the authoritative PR-files payload and must not be parsed as if it were the JSON response body.
- Rule: Do not use local `gh api` as an automatic fallback for PR file retrieval. Use `gh` only when the user explicitly asks to use `gh`. If the direct shell-native HTTPS request and the remaining allowed non-CLI GitHub-backed PR-files paths do not yield authoritative PR scope, fail closed for lack of authoritative PR scope. Fall back to `origin/main...HEAD` only when no authoritative pull request metadata exists or when the user explicitly requests a branch-wide committed review.
- Rule: If explicit user-supplied PR context and environment PR context conflict, committed review must fail closed unless the user explicitly says the supplied PR should override the active or viewed PR context.
- Rule: Retain the authoritative PR file statuses, counts, and patch hunks needed for review. Use complete PR hunks for changed lines, including lint scope; use local committed blobs at the reviewed head (for example `git show HEAD:<path>` when `HEAD` matches) for file contents and surrounding context. Do not fetch, resolve a local merge base, or run `git diff <PR-base>...HEAD` to recreate a complete PR patch. The PR base need not exist locally.
- Rule: A file list or line count alone does not locate changed lines. For a modified text file, use the hunk ranges and check the added and removed hunk lines against the PR file's `additions` and `deletions`. If a required patch is missing or truncated and the needed lines cannot be established from allowed evidence for that same PR, disclose the gap; do not treat it as an empty diff or substitute a branch diff. Existing file-availability and coverage gates still apply.
- Rule: After authoritative PR scope is resolved, committed review must verify that every non-deleted scoped file needed for deterministic review coverage is inspectable from repo-local committed evidence before coverage-matrix build or standards loading continues.
- Rule: If authoritative PR scope includes a non-deleted changed file that is missing from the local committed checkout or otherwise not inspectable from repo-local committed evidence, fail closed with a file-availability error; do not silently skip that file and do not degrade the condition into a generic coverage-matrix-incomplete result.

Committed review scope decision table:

| Condition | Required action |
| --- | --- |
| Explicit PR number is supplied | Try the preferred direct shell-native HTTPS PR-files request for that PR number first |
| A GitHub-backed result is only summary metadata, a browser link, or a forbidden spill-file path such as a `workspaceStorage`/`chat-session-resources` saved artifact being offered as initial PR scope | Ignore it and continue to the next allowed GitHub-backed PR-files path |
| The direct shell-native HTTPS request and remaining non-CLI GitHub-backed PR-files paths are exhausted | Fail closed for lack of authoritative PR scope; do not auto-fallback to `gh` |
| No authoritative PR context exists, or the user explicitly requests branch-wide committed review | Fall back to `origin/main...HEAD` branch diff scope |
| Explicit user-supplied PR context conflicts with environment PR context and there is no explicit override | Fail closed |

<a name="review-file-005"></a>

### REVIEW-FILE-005: Vendored third-party files are non-actionable review scope
- Rule: Files under `vendor/**` are non-actionable for normal code review because contributors are not expected to hand-edit or directly remediate vendored third-party content in this workflow.
- Rule: Vendor files must still be identified when they appear in the selected diff scope, but they should be excluded from actionable findings unless a current workspace instruction explicitly says otherwise.
- Rule: Do not raise Issues that tell contributors to edit vendored files directly.
- Rule: When a correctness concern appears to originate from vendored content, review the first actionable non-vendored source that controls or introduces that vendored change instead, such as dependency/version updates, generation inputs, or service client wiring.
- Reviewer behavior: disclose the count of vendored files skipped as non-actionable scope rather than silently omitting them or enumerating each vendored path in the review body.
- Reviewer behavior: when the selected diff scope is entirely vendored files, say so explicitly in the review output so the reader understands the actionable review surface is limited.
- Reviewer behavior: when vendored files make up the majority of the selected diff scope, say so explicitly in the review output so sparse actionable findings are not ambiguous.

<a name="review-scope-rules"></a>

## File-type-specific review coverage

<a name="review-scope-001"></a>

### REVIEW-SCOPE-001: Always review user-visible content quality
- Rule: For any changed user-visible text, review spelling, grammar, command accuracy, naming consistency, and professional but community-friendly tone.
- Rule: Do not treat visible text quality as out of scope just because the file is not code.

<a name="review-scope-002"></a>

### REVIEW-SCOPE-002: Review command examples and snippets for plausibility
- Rule: When changed content includes commands, flags, paths, or usage examples, review them for internal consistency with the repository's current behavior and terminology.
- Rule: If full execution is not possible, assess the examples against workspace evidence and note any unverified assumptions.

<a name="review-scope-003"></a>

### REVIEW-SCOPE-003: Installer and script changes must consider cross-platform drift
- Rule: When PowerShell, Bash, installer entrypoints, or shared installer manifests change, review for cross-platform behavior drift.
- Rule: If a user-visible behavior or message changes in one installer path, check whether the corresponding PowerShell and Bash paths remain aligned when the workspace guidance expects parity.
- Rule: Pay particular attention to bootstrap versus release-bundle messaging, shared manifest usage, and command-line help examples.

<a name="review-scope-004"></a>

### REVIEW-SCOPE-004: Prompt, instruction, and skill changes must review determinism and alignment
- Rule: When `.github/prompts/**`, `.github/instructions/**`, `.github/contracts/**`, `.github/rules/**`, `.github/companions/**`, `.github/skills/**`, or related customization files change, review for determinism, source precedence, and rule alignment.
- Rule: Check for duplicated normative rules when a shared contract exists, stale embedded policy that can drift, broken recursion-prevention logic, and unstable or contradictory output-shape requirements.
- Rule: Exact hard-stop text, verification markers, and other deliberately stable user-facing strings must be preserved unless there is an intentional reason to change them.

<a name="review-scope-004a"></a>

### REVIEW-SCOPE-004A: Reference docs under website/docs defer to the documentation contracts
- Rule: For affected reference pages, examples, and migration checks in [REVIEW-SCOPE-004B], load `.github/contracts/documentation-shared.md`. Follow its contract selection and on-demand example policy. Return to Step 3 for newly relevant guidance before completing coverage. Apply page structure only to the documented object.
  - Schema-backed objects ([DOCS-STRUCT-006]) and migrations: `.github/contracts/documentation.md`.
  - Functions ([DOCS-FUNC-001]): `.github/contracts/function-documentation.md`.
- Rule: The `DOCS-*` rules govern these checks. Companion pages and examples in the provider snapshot are evidence, not optional toolkit guides. Inspect the relevant files even when no clarification is needed. For managed imports verify the accepted CLI input under [DOCS-IMP-001].
- Rule: Load the same guidance for changes to a function's public call, documented behavior, descriptions, or `internal/provider/function/*/documentation/examples/*.tf` even without a page diff. Resolve the registered function in the selected snapshot ([DOCS-FUNC-001]). Check [page structure][docs-functions] ([DOCS-FUNC-006]), frontmatter and introduction ([DOCS-FUNC-002], [DOCS-FUNC-003]), and signature and results ([DOCS-FUNC-005]). Check calls in both page and standalone examples under [DOCS-FUNC-004]. Report proven missing or inaccurate documentation introduced by the change as Issues against the triggering path, citing the exact `DOCS-*` rule. Request a manual correction, not regeneration. Do not flag a missing `.tf` counterpart or a difference between valid examples. Do not expand the diff or lint scope.
- Rule: Check changed prose, including enum lists, under [DOCS-WORD-005] even without a Go change. Use the page evidence specified by [DOCS-EVID-001] for punctuation. Keep separate schema or value claims subject to implementation evidence.
- Rule: For affected examples, inspect the complete example in the reviewed snapshot. Apply [DOCS-EX-003] to [resource setup][docs-resource-example] and [DOCS-EX-022] to [data source results][docs-lookup-example]. Report proven omissions as Issues even when inputs are valid. Distinguish an absent output from an unverified field under [DOCS-EVID-001]. Do not extend the lookup requirement to supporting blocks on other page types.
- Rule: Verify changed claims and examples against the reviewed revision even on a docs-only diff, without widening the diff. Apply [DOCS-FUNC-001] to function calls and [DOCS-EVID-002] to schema-backed objects, including supporting blocks. For those objects, check public keys, defaults and removal, accepted inputs, and write-only behavior under [DOCS-ARG-001], [DOCS-ARG-004], [DOCS-ARG-005], and [DOCS-SEC-001]. Distinguish example naming style ([DOCS-EX-007]) from invalid values ([DOCS-EX-016]).
- Rule: The generic code review contract continues to govern overall review flow, evidence handling, classification, and output shape.
- Rule: Neither documentation writer's footer nor the standalone documentation audit format applies to [`/aztf-code-review-local-changes`](../skills/aztf-code-review-local-changes/SKILL.md) or [`/aztf-code-review-committed-changes`](../skills/aztf-code-review-committed-changes/SKILL.md).
- Rule: Check affected lists under [DOCS-ARG-002] and [DOCS-ARG-010] against the actual ID path. Check block placement and nested order under [DOCS-SHAPE-004], [DOCS-SHAPE-006], and [DOCS-ATTR-005]. Do not apply reference-page rules to upgrade guides, tutorials, or other Markdown.
- Rule: For reference docs in committed or local review scope, [DOCS-DEPR-*][docs-depr-rules] remains authoritative for next-major deprecations even when implementation evidence shows a legacy non-vNext field still exists on a transitional code path.
- Rule: Do not raise a docs-parity Issue solely because a legacy field is still accepted on a non-vNext path when the docs contract and docs guidance require that field to stay out of current reference docs and place migration guidance in an upgrade guide.
- Rule: Any docs Issue raised for files under `website/docs/**/*.html.markdown` must cite at least one exact supporting `DOCS-*` rule ID.
- Rule: If no exact `DOCS-*` rule supports a proposed docs claim, do not raise it as an Issue in generic review; demote it to an Observation or omit it.

<a name="review-scope-004b"></a>

### REVIEW-SCOPE-004B: Verify migration documentation even without a docs diff
- Rule: Screen changed public resource and data source behavior and affected reference content for deprecations or major-version transitions, including indirect changes through helpers, validation, defaults, and registration. For a possible transition or a changed upgrade guide entry, load the documentation guidance under [REVIEW-SCOPE-004A] before completing coverage. If discovered later, return to the scoped guidance and coverage gates. With no affected transition or entry, record why and skip the migration audit.
- Rule: Apply [DOCS-DEPR-003] to each change. Compare the affected current page under [DOCS-DEPR-001] and [DOCS-DEPR-002] and the target guide under [DOCS-DEPR-004] independently, including when either is unchanged. For a guide-only diff, verify affected entries, including deletions, against the relevant release. Do not audit unrelated objects or judge older guides against current schemas.
- Rule: Use the PR or branch head for committed reviews, the working snapshot for unstaged reviews, or the index for staged fallback, including reviewed untracked files in local mode. Inspect the actual companion content. Neither absence from an incremental diff nor a changed guide filename proves whether the transition is documented. Supporting reads do not widen changed-file or lint scope.
- Rule: Report each proven omission, incorrect transition, or misplaced entry as an Issue anchored to the responsible changed path with the exact `DOCS-*` rule, affected object, and specific correction. Distinguish a confirmed missing file or entry from an unavailable snapshot, uncertain version, or incomplete evidence ([REVIEW-EVID-001]). Do not require a redundant edit to already correct documentation.

<a name="review-scope-005"></a>

### REVIEW-SCOPE-005: Go implementation and acceptance-test files defer to scoped guidance
- Rule: When the review scope includes `internal/**/*.go` or `internal/**/*_test.go`, load and apply the applicable file-scoped instructions and skills.
- Rule: For SDK conversions and package moves, load the [migration guide][migration-registration] and check registration preservation under [REVIEW-SCOPE-005J].
- Rule: For SDK updates, client replacements and refactors affecting managed targets under [REVIEW-SCOPE-005G], load the implementation contract, [operation client][impl-clients], [managed target][impl-read-scope] and [migration guide][migration-target] even without a Go diff. Use the SDK selected on each side of the reviewed change. Supporting callers and request builders do not expand the diff or lint scope.
- Rule: For changed error handling, load the [error guide][errors-operation]. Apply [IMPL-ERR-001] and [IMPL-ERR-002] from the failing call to the final diagnostic. Check request versus wait, internal expectations, parser context and any identity checks on the error. Report proven lost failures or violations, not a preference for another wrapper. Apply [IMPL-EVID-003] to runtime claims without requiring live execution.
- Rule: For changes to provider concurrency or batching, load the [performance guide][perf-parallelism] and apply [IMPL-WF-011] in the affected operation. Trace overlapping work, cancellation while waiting, worker failure and the last batch. Report the demonstrated consequence, not the choice of scheduling primitive or an assumed Azure limit. Check competing acceptance tests separately under [REVIEW-TEST-008].
- Rule: For `internal/**/*.go` review scope, load `.github/contracts/implementation.md`. For both implementation and testing, read each applicable rule, retain the specific guide reads in this rule and otherwise select examples only for clarification under the owning contract. Apply [REVIEW-EVID-011] to later selections too. This does not narrow the checks or supporting evidence.
- Rule: For provider generation changes under [REVIEW-SCOPE-005J] without a Go diff, load the implementation contract and [generation guide][impl-generation] for the affected inputs and outputs. This includes changes confined to `.github/labeler-pull-request-triage.yml`, `.github/labeler-issue-triage-generated.yml`, `.teamcity/components/generated/services.kt` or `website/allowed-subcategories`. Supporting Go files do not enter lint scope.
- Rule: Load `.github/contracts/testing.md` for `internal/**/*_test.go` and whenever assessing the following coverage, even without a test diff:
  - List queries (including retrofits), ephemeral results, Action invocations and provider-defined functions ([REVIEW-SCOPE-005A], [REVIEW-SCOPE-005B], [REVIEW-TEST-004]).
  - New or materially changed data source lookups and promised resets ([REVIEW-TEST-001]), managed scenarios ([REVIEW-TEST-002A]), Resource Identity changes ([REVIEW-SCOPE-005G]), provider feature changes ([REVIEW-SCOPE-005H]) and changed validation ([REVIEW-TEST-004]).
  - Changes to acceptance setup or teardown helpers ([REVIEW-TEST-005]), write-only behavior ([REVIEW-TEST-007]), sequential generation or scheduling ([REVIEW-TEST-008]), state migrations or regression runners ([REVIEW-TEST-009]) and next-major property renames or resource and data source removals ([TEST-PATTERN-014]).
- Rule: For changed ARM ID handling, apply [IMPL-SCHEMA-006] even without Resource Identity support. Trace each value from its source through helpers to the final state, identity or request. Inspect how the parser handles a static-segment case variation and a malformed ID. Report proven strict parsing of Azure responses, ignored errors, raw Azure ID writes, altered resource names or weakened input validation as Issues. Do not flag strict parsing of canonical state in Read or confuse reconstruction from validated identity fields with accepting an arbitrary import string.
- Rule: For a next-major transition, apply [IMPL-SCHEMA-019] and [TEST-PATTERN-014] in both modes. For a property rename, check whether either accepted input is ignored or stale state overrides an explicit value. For [whole-surface removal][migration-removal], trace the effective warning, registration and remaining test coverage even on a registration-only diff. A change only to an SDK property name is neither transition.
- Rule: Apply [IMPL-SCHEMA-014] to each affected public Terraform key, including nested fields and computed attributes. Compare the registered surface and schema path with the prior schema, following moves and shared helpers. Report a proven abbreviation or missing word separator in a new key as an Issue under [REVIEW-CLASS-001A]; cite the key and give the corrected spelling. For cross-resource IDs use [REVIEW-SCOPE-005E] without duplicating the finding.
- Rule: Do not flag retained legacy spellings or infer a new field from added lines alone. If a migration silently replaces a shipped key, report the compatibility break and request restoration of that key. Assess intentional renames under [IMPL-SCHEMA-019]. If the key's history or the meaning of a short term is unclear, disclose the evidence gap under [REVIEW-EVID-001] rather than guessing.
- Rule: Check new resource and data source [schema declarations][schema-order] and field additions under [IMPL-SCHEMA-002]. Show the corrected position and the field role or verified ID mapping that determines it. Do not infer ID inputs from spelling, flag unchanged ordering or request unrelated cleanup.
- Rule: Apply [IMPL-SCHEMA-007] to [new Azure field exposure][schema-preview] even without an SDK change. Compare the previous and proposed schema roles. Report a confirmed preview-only field exposed without applicable approval as an Issue, citing the field, role and evidence. Disclose unresolved status under [REVIEW-EVID-001] rather than treating uncertainty or unchanged exposure as a violation.
- Rule: Check new unit-bearing names under [IMPL-SCHEMA-014] and changed numeric constraints under [IMPL-SCHEMA-003]. Compare accepted values with the target operation in the same units, including any write and Read conversions. Distinguish a proven mismatch from an unverified bound.
- Rule: Apply [IMPL-SCHEMA-004] to changed [enum validation][schema-enums] even without a default. Compare the helper or explicit list and any conditional checks with the inputs supported by this field and operation. Report a proven unsupported choice admitted or supported choice lost as an Issue, naming the value and operation. An equivalent explicit list is not a defect.
- Rule: If the only difference is that the SDK lists more values, at most note the verified difference as a factual Observation. Do not infer missing support, raise a Concern or Issue, or request a change, investigation or justification on that basis.
- Rule: Apply [IMPL-SCHEMA-020] to affected managed arguments, including schema-only changes and changes confined to Update or diff helpers. Trace the [plan decision][impl-replacement] through the registered callback and Update. Report a proven invalid combination accepted, valid transition rejected, required replacement missed, unintended replacement or unapplied change as an Issue. Cite the triggering configuration and expected action. Do not infer replacement from an unavailable Update method alone or require a specific shim.
- Rule: When a change adds or removes an in-place transition or changes the registered receiver or its methods, verify [effective Update support][impl-update-support] under [IMPL-WF-001A] and [IMPL-SCHEMA-020]. Report a missing required Update or an Update rejected as superfluous by the checkout's SDK as an Issue. Check the registered type even if an interface assertion or schema validation passes. Do not flag a working existing receiver for lacking an assertion or duplicate a registration finding under [REVIEW-SCOPE-005J].
- Rule: For changed handling of sensitive values, trace inputs and computed results under [IMPL-SCHEMA-017] and diagnostic output under [IMPL-ERR-001]. Check what reaches each field, message, or log without quoting secrets. Normal persistence of a sensitive field is not itself a defect. Neither a field name nor a formatting verb alone proves disclosure.
- Rule: For write-only changes, compare neither, either and both sources in each supported mode under [IMPL-SCHEMA-017]. Check trigger pairing and validation separately. For repeated blocks, check a later element independently rather than demanding unsupported schema paths. Trace each supported switch and Read. Report an accepted invalid combination, a rejected valid omission, an incorrect write or a state leak as an Issue. Do not demand `ConflictsWith` on a valid required choice or treat the absence of `PreferWriteOnlyAttribute` as a defect. The upstream warning recommendation alone supports at most an Observation.
- Rule: Trace [write-only updates][schema-write-only] from the effective version change through helpers to the serialized request under [IMPL-SCHEMA-017]. Compare rotation in either direction with an unrelated edit at a fixed version. Distinguish removing a containing block from switching sources inside it. Report a proven missed or unintended rotation, lookup of a removed child that breaks removal, or ignored getter failure as a blocking Issue under [REVIEW-CLASS-001A]. Credit validation-only reads and verified required resubmission without rotation. If the API effect is unknown, identify the missing evidence rather than inferring a defect or an exception from GET.
- Rule: Use those sources as the primary checklist for provider implementation and acceptance-test concerns rather than relying on stale workflow summaries.
- Rule: Apply [IMPL-EVID-002] to the changed behavior. Check any exception against the owning rule and the target operation, not just a sibling implementation. Accept justified differences. Disclose missing evidence under [REVIEW-EVID-001]; classify specific risks and proven defects or violations under [REVIEW-CLASS-*][review-class-rules], not by resemblance to an example.
- Rule: For changes to a cache or its callers, apply [IMPL-WF-008]. Trace a hit through the affected operation, including any intervening write, external change, or change of scope. Identify the stale or misattributed result and its consequence. Reusing a client or mapping one response more than once is not itself a finding.
- Rule: For changed resource relationships or operation ordering, apply [IMPL-WF-009]. Trace references and `depends_on` through creation and destruction. Check whether a failed prerequisite allows dependent work to start. A shared endpoint, absence of `depends_on`, or different inline design alone is not a finding.
- Rule: For a new or materially redesigned inline relationship, assess the [resource boundary][schema-boundary] under [IMPL-WF-009] even when no association exists. If a viable standalone association would give a concrete lifecycle, permissions or ownership benefit and the submitted design works, give one non-blocking Observation. Name the field or block, explain what could be managed separately and why, and leave the choice to the contributor. Do not request a migration, infer a benefit from an ID or suggest a split for unchanged designs.
- Rule: For the same finding, use a Concern only for a specific unresolved engineering risk under [REVIEW-CLASS-002C], or an Issue for a proven defect or mandatory violation. Do not repeat it as a design preference ([REVIEW-CLASS-004]). Missing design evidence alone is neither a risk nor a reason to recommend an association.
- Rule: For [shared ownership][impl-associations], trace both registered schemas and operations under [IMPL-WF-009], including unchanged counterparts. Report a competing parent argument or block for an exclusively association-owned relationship as a blocking Issue, even before a conflicting write occurs. Identify both configuration paths and the evidence of exclusivity. Do not mistake computed-only visibility, preservation of Azure values, supported alternative management modes or coordinated responsibilities for competing configuration.
- Rule: For an in-scope lifecycle violation, identify the exact property or member, its owner for that operation and the resulting request or state. Report lost or resurrected memberships, skipped required detach or reset, or deletion of an endpoint instead of the binding as blocking Issues. Do not infer a defect from the type name or an unrelated pre-existing problem.
- Rule: For changed pagination, readers, or result streams, apply [IMPL-WF-010]. Trace the last result, later failures, and early termination through the actual client and caller. Check the context at the time of any deferred request. A method name or a buffered result alone is not a finding.
- Rule: Trace changed path handling under [IMPL-SCHEMA-001] to the actual file or service operation. Check for rejection of supported inputs. Require directory containment only where the contract calls for it, and verify it at the operation rather than crediting a string filter.
- Rule: For changed network validation or mappings, apply [IMPL-SCHEMA-001] to the specific field. Check for rejection of supported forms or a change to the configured rule's meaning on write or Read. Distinguish those defects from a deployment policy preference.
- Rule: For changed location constraints or placement mappings, apply [IMPL-SCHEMA-001] to the affected inputs and outputs. Check for rejected supported regions or lost replica or backup settings even when the deployment location is unchanged. Do not infer a residency violation or guarantee from a region name.
- Rule: For changed compliance controls or assessment results, apply [IMPL-SCHEMA-001]. Check for newly rejected valid omissions, missed prerequisites, or misreported status. Cite the affected operation and behavior, not a presumed regulatory obligation.
- Rule: For changed encryption or TLS mappings, apply [IMPL-SCHEMA-001] under `default-mapping`. Compare the plan for existing resources with omitted inputs and explicit choices. Check whether a key change overwrites an independent setting under [REVIEW-SCOPE-005I]. Do not report a policy preference as a provider defect.
- Rule: Apply [IMPL-SCHEMA-010] separately to each new or changed configurable list block. Compare omission, an empty block, and an explicitly configured zero value. Trace [IMPL-SCHEMA-001] through parent-only and tier-only transitions. Flag a proven missing non-empty check or silently discarded request, not a justified preservation of child settings.
- Rule: Apply [IMPL-SCHEMA-011] to [new singleton wrappers][azure-flatten-example]. Compare the prior Terraform path and the independent settings. Report a proven redundant wrapper, missing required expansion comment or loss of an independent setting as an Issue under [REVIEW-CLASS-001A]. For confirmed expansion with no comment, request the comment, not flattening. Do not infer a violation from the SDK shape alone or demand changes to shipped paths or repeated blocks.
- Rule: For [portal-required inputs][schema-portal] under [IMPL-SCHEMA-012], compare the affected configurations, serialized request and functional result. Report as an Issue a change that allows a proven invalid omission, makes a conditional requirement unconditional or breaks supported omission. Identify the affected path and consequence. Disclose unresolved evidence under [REVIEW-EVID-001]; neither a portal marker nor an SDK pointer alone proves a defect.
- Rule: For [SKU configuration][schema-sku], compare the prior schema, independent inputs and request mapping under [IMPL-SCHEMA-015]. Report a proven shape violation or compatibility break once as an Issue, with the compliant shape. Respect verified exceptions. A `sku_` prefix, SDK member count or lint result alone cannot decide this check. Disclose missing evidence under [REVIEW-EVID-001].
- Rule: For `default-mapping`, inspect the affected schema, validators (including the values behind SDK helpers), defaults, and API model even if the diff contains no conversion or literal `None`. Apply [IMPL-SCHEMA-001], [IMPL-SCHEMA-004], and [IMPL-SCHEMA-008] to the target operation. Compare omission with explicit choices through Create, Read/import, and removal where supported. For `Optional` + `Computed`, check the plan with prior state before crediting an Update reset or flagging intentional retention. Check sibling settings and computed-only outputs. Trace updates under [REVIEW-SCOPE-005I].
- Rule: For [Create scalar mappings][impl-create-presence] under [IMPL-SCHEMA-001], trace omission and accepted zero values through any presence check, decoded value and SDK serialization. Verify the key, nesting and knownness at the actual read. Report a proven unintended override or discarded setting as an Issue under [REVIEW-CLASS-001A]. Do not infer harm from a helper spelling, intentional default, equivalent omission or a guard excluding an invalid zero.
- Rule: Report a proven redundant default exposed by a new argument, state drift from a missing conversion, or loss of a computed-only value as an Issue under [REVIEW-CLASS-001A]. Cite the field and evidence and identify the specific validation or mapping correction. This is distinct from the boolean design preference in [REVIEW-OBS-001]. Do not flag a distinct choice or preserved legacy input merely for its spelling. With uncertain equivalence, use [REVIEW-CLASS-002C] only for a concrete risk; otherwise disclose the evidence gap under [REVIEW-EVID-001].
- Rule: For each ordinary managed resource and data source identified under [REVIEW-COORD-005A], compare the previous and proposed registrations by kind and Terraform name under [IMPL-WF-001A]. Report a new untyped implementation as an Issue under [IMPL-WF-001] and a proven package violation as a separate Issue under [IMPL-WF-001B]. Cite the actual registration and package, not a filename from an example.
- Rule: In both review modes, report a verified flat layout violation under [IMPL-WF-001B] as a blocking toolkit policy Issue under [REVIEW-CLASS-001A]. A converted receiver left flat is not a new Terraform type. Do not blame pre-existing layout, infer a violation from missing evidence or exempt an old PR. Continue supported work, trace affected callers and disclose excluded coverage or missing registration evidence under [REVIEW-EVID-001].
- Rule: For a verified flat managed resource in scope, recommend `/aztf-migrate {{RESOURCE_NAME}} layout only` conditionally for contributions predating the service move. Substitute the Terraform name. Do not recommend it for a data source, determine eligibility, run migration or require its report.
- Rule: For new and migrated typed managed resources in per-resource packages, check destination declarations under [IMPL-WF-001E]. Trace `ModelObject()` to the actual root and nested types. Report proven placement or ordering violations as a toolkit policy Issue under [REVIEW-CLASS-001A], not a HashiCorp mandate or a state regression. Cite the declarations and required correction together. Do not infer a violation from a file count, duplicate a package finding or flag unrelated maintenance.
- Rule: Do not infer a new Terraform type from a new file or a changed receiver. Do not require conversion during packaged maintenance, an SDK change for a layout-only move or a managed counterpart for a standalone data source.
- Rule: For a new ordinary typed managed resource or data source, or an explicit conversion to `sdk.Resource` or `sdk.DataSource`, follow [Create inputs][impl-create-inputs] and [Update inputs][impl-update-inputs] or [lookup inputs][impl-data-source-inputs] through any shared helpers under [IMPL-WF-001C]. Report a proven missing tagged model, absent or discarded decoding of ordinary inputs, or failure to stop on a decode error as a blocking Issue under [REVIEW-CLASS-001A]. Cite the toolkit safeguard and the affected path, not an upstream ban on direct reads. Credit effective delegation, operation-specific models and field-specific direct access. Do not require a retrofit for maintenance or a layout-only move.
- Rule: Judge affected typed data source mappings against the lookup's own schema under [IMPL-WF-001C]. Report a proven ignored or misrouted input or an applicable declared output lost despite available data as a blocking Issue. Cite the field and resulting request, selection or state. Do not request parity with a managed resource or Azure model. Credit independent enumeration before decoding, argument-free lookups and outputs supplied by another writer. Report a shared cause once, including overlap with [REVIEW-SCOPE-005G].
- Rule: For new, changed, or migrated transformations and plan checks, apply [IMPL-WF-001C] to the actual callers, including inline copies. Trace mappings through the SDK request and [final state write][impl-state-writes]. Flag a proven type mismatch, lost value, or overwritten field, not direct `ResourceData` access or the spelling `interface{}` alone.
- Rule: For affected [typed managed Read mappings][impl-read-state], apply [IMPL-WF-002H] through helpers and active model tags. Compare refresh with a saved value and, where supported, import without it. Include omission semantics in `default-mapping`. Report proven loss, fabrication or stale retention of a value, or a swallowed decode or encode failure, as a blocking Issue under [REVIEW-CLASS-001A]. Show the triggering result and final state or error. Report a shared cause once, including a lost Create or Update output under [REVIEW-SCOPE-005G]. Do not flag an equivalent initializer, direct read or delegation. Unresolved API semantics alone are not a finding.
- Rule: Check changed [collection bounds][schema-cardinality] under [IMPL-SCHEMA-009], including newly declared fields with no bounds. Report a proven missing or incorrect bound or an invalid computed-only bound as an Issue. Cite the field and show the accepted or rejected count or SDK schema error. Do not infer a missing check from an unknown limit, a historical state schema or Terraform Core's optional block minimum alone.
- Rule: Apply [IMPL-SCHEMA-009A] to [new list or set choices][schema-collections]. When the submitted `TypeList` and a `TypeSet` could both satisfy the field's requirements, give one non-blocking Observation under [REVIEW-CLASS-002] explaining the viable alternative and the concrete benefit of keeping the list. Do not suggest a switch or infer author intent. Omit that comparison for unchanged choices, when a set would alter required behavior or when equivalence is unproven. For a new set, verify the need for membership semantics and the effective key. Do not infer a defect from the type or a missing explanation alone.
- Rule: For affected [expansion][impl-collections] and [flattening][impl-flatten] under [IMPL-WF-001C], including schema-only and helper-only changes, trace every affected caller. Compare absent and present singletons and, where repeatable, distinct elements through serialization and final Terraform state. Check nested associations, map keys, meaningful order, duplicates and effective set membership. Report proven loss, duplication, incorrect association, cardinality or ordering as a blocking Issue under [REVIEW-CLASS-001A]. Show the triggering input or response and resulting request or state. Report a shared defect once. Credit equivalent empty representations, safe singleton access, valid set deduplication or reordering, and required filtering or canonical ordering.
- Rule: In a new split implementation or explicit layout migration, nonpreferred helper placement under [IMPL-WF-001C] alone merits at most an Observation. Do not flag unchanged placement during maintenance or intentionally different behavior. Apply [REVIEW-CLASS-002C] to a concrete divergence risk and [REVIEW-CLASS-001A] to a proven defect. Do not report the same behavior again as a placement finding.
- Rule: Apply [IMPL-SCHEMA-013] to changed raw configuration and plan reads, including diff suppression and helpers, regardless of `AZR013` output. Trace diagnostics and guards to the actual read on each reachable path. Report a proven panic, incorrect plan decision or applicable contributor restriction violation under [REVIEW-CLASS-001A]. Verify the receiver, revision and contributor eligibility before claiming a violation. Unknown eligibility alone is an evidence gap, not a finding. Do not flag unchanged wrapper use or require a particular safe lookup spelling.

<a name="review-scope-005a"></a>

### REVIEW-SCOPE-005A: New resources must include required companion artifacts
- Rule: When the review scope adds a brand-new resource under `internal/**/*.go`, review whether the required companion artifacts are present or explicitly justified.
- Rule: For new managed resources ([IMPL-WF-002]) and List retrofits ([IMPL-WF-002A]), check Resource Identity under [IMPL-WF-002D] independently of listing. Require a verified limitation and PR explanation for unsupported identity. Do not use a List exception to excuse missing identity or demand unrelated legacy retrofits.
- Rule: For a supplied List, check query coverage under [TEST-WF-003] and the corresponding page under `website/docs/list-resources/`. For a missing List, classify the omission and its dependent companions together under [REVIEW-SCOPE-005C].

<a name="review-scope-005b"></a>

### REVIEW-SCOPE-005B: Ephemeral resources, Actions and provider-defined functions must include their companions
- Rule: Identify new ephemeral resources from the available interface, factory or `Open` evidence under [IMPL-WF-001A], not a filename suffix. Check `EphemeralResources()` registration and docs under [IMPL-WF-004] even if the service entry is missing. Verify Terraform 1.10-gated coverage under [TEST-WF-004]. Report proven missing docs or tests as Issues.
- Rule: In both modes compare the declaring packages across revisions under [IMPL-WF-004] and [TEST-WF-004], including test-only additions. Respect shared suite ownership under [TEST-WF-008]. Report newly introduced flat implementations or misplaced tests as blocking toolkit policy Issues under [REVIEW-CLASS-001A]. A misplaced test is not also missing. Do not flag unchanged historical placement, service-root registration or a different filename alone. If ownership is unclear, report the evidence gap, not a layout violation.
- Rule: Identify a new Action from its interface, factory or `Invoke` evidence even without a registration diff. Check [IMPL-WF-004A] under `companion-completeness`. Verify the invocation tests, their feature-specific Terraform gate and the Action page against the intended public type in the reviewed snapshot, not a filename match. Report proven missing invocation coverage or documentation as Issues.
- Rule: For a new Action, compare the directory and Go package with the intended type under [IMPL-WF-004A]. If either differs from the [toolkit naming convention][impl-actions], give one non-blocking Observation. In `RECOMMENDATIONS`, suggest the matching package name, not a public type change. Do not flag existing package names during maintenance or infer a wrong public type from a package mismatch.
- Rule: For a new provider-defined function, check [IMPL-WF-005] under `companion-completeness` even if the factory was not registered. Verify the function page and Terraform 1.8-gated unit tests under [TEST-WF-005] against the intended public call in the reviewed snapshot. Report proven missing documentation or unit coverage as Issues.
- Rule: If only the new implementation filename differs from the [function naming convention][impl-functions], give a non-blocking Observation and recommend the matching filename in `RECOMMENDATIONS`. Never infer a public rename from a filename. Do not flag an existing filename during maintenance.

<a name="review-scope-005c"></a>

### REVIEW-SCOPE-005C: Classify a missing List by the managed resource's API
- Rule: In both review modes, verify the omission in the reviewed snapshot, not just the diff or filenames. For each new managed resource missing its List, record `list-resource-exception` under [IMPL-WF-002]. A supplied but unreachable or miswired List is a separate registration check under [REVIEW-SCOPE-005J], not an exception request.
- Rule: If available evidence confirms a HashiCorp maintainer granted an exception covering this resource, report no omission. A PR-wide label alone cannot identify which of several resources it covers. Do not require a PR, label lookup or PR explanation to classify the change. Missing metadata proves neither approval nor a violation.
- Rule: Otherwise apply the following outcomes to the List and its dependent registration, query tests and docs together. Do not turn a non-blocking outcome into separate blocking companion findings. Check Resource Identity independently under [REVIEW-SCOPE-005A].

| [Enumeration evidence][impl-list-support] | Review outcome |
| --- | --- |
| The API lists these objects, including under a parent only. | **Issue** (blocking). Cite the applicable operation and require implementation, registration, query tests and List documentation. |
| No applicable enumeration exists, including a verified get-only singleton. | **Observation** (non-blocking). State the technical reason. In `RECOMMENDATIONS`, summarize the follow-up from [IMPL-WF-002]: explain that reason in the PR and request a HashiCorp maintainer exception. Do not claim it was granted. |
| The omission is verified but applicability is unresolved. | **Concern** (non-blocking) under [REVIEW-CLASS-002C]. Identify which objects might be undiscoverable and ask the contributor to verify the operation's scope and returned IDs against the managed type. Do not prescribe a List or an exception yet. |

If the omission itself cannot be verified, disclose the evidence gap under [REVIEW-EVID-001] instead of inferring a finding.

<a name="review-scope-005d"></a>

### REVIEW-SCOPE-005D: Generic lifecycle/provider logging is reviewable when it adds no unique value
- Rule: Apply [IMPL-CODE-002] to added lifecycle logs. Report a proven duplicate as an Issue on the added line, identifying the existing diagnostic. Trace helper output before judging a [not-found diagnostic][errors-typed]; do not flag the sole useful removal message.

<a name="review-scope-005e"></a>

### REVIEW-SCOPE-005E: New cross-resource ID fields must follow provider naming rules
- Rule: For each new public cross-resource ID field, verify the referenced Terraform resource from the ID validation and use. Apply [IMPL-SCHEMA-014] to the complete target name. Report one Issue for a proven mismatch, including a dropped qualifier, unless an evidence-backed exception applies. Do not infer a violation from the registered spelling alone.

<a name="review-scope-005f"></a>

### REVIEW-SCOPE-005F: Update must not skip or undo changes in the same plan
- Rule: Under [IMPL-PATCH-002], establish which changes can reach Update together, including removals and switches between conflicting inputs. Trace [combined changes][impl-update-sequence] through guards, helpers, successful exits and the serialized requests in execution order. Check what remains after the last write, not just whether each field was assigned.
- Rule: Report a proven skipped change, later overwrite or ordering violation that prevents a supported transition as a blocking Issue. Show the triggering plan, the responsible branch or request and the lost effect. Apply [IMPL-WF-009] to prerequisites. A propagated failure is not a successful early exit.
- Rule: Credit a branch that already satisfies all affected changes, including through child recreation, and an exit with no remaining work. Do not flag `else if`, a special-case PUT or PATCH, multiple calls, or reuse of a sufficient payload by itself. Require evidence for service-specific ordering, not another resource's sequence.

<a name="review-scope-005g"></a>

### REVIEW-SCOPE-005G: Check lifecycle scope, import guards, ID persistence, removal and Resource Identity
- Rule: For affected managed operations covered below, trace [IMPL-WF-007] through registration, factories and delegated calls, including synchronous operations. Report a missing or nonpositive default, or a proven bypass of the effective deadline or cancellation, as a blocking Issue. Cite the resulting duration or the affected call. A non-nil timeout pointer alone is insufficient. Do not flag a permitted positive duration alone or a shorter check bounded by the operation context.
- Rule: For [untyped managed Create][impl-untyped-create-timeout] under [IMPL-WF-007B], compare distinct operation overrides and verify cancellation is released on all exits. Block a proven wrong timeout selection even when defaults match. Credit a correct shared selector. Distinguish restarting the deadline during Create from an explicit lifecycle Read using its own Read timeout.
- Rule: For typed managed [Create][impl-create-timeout], [Read][impl-read-timeout], [Delete][impl-delete-timeout] and supported [Update][impl-update-timeout], trace the registered wrapper under [IMPL-WF-007A]. For Delete, check the registered default separately from the timeout supplied for destroy or replacement. A saved duration or override can mask a missing default. Follow the remaining deadline and cancellation across all required work, including coordinated detach, purge and cleanup. A difference between a saved timeout and the current default is not a defect.
- Rule: For typed Update, check the default without an override, then follow shorter and longer overrides through all writes, waits and the wrapper's Read. Report a proven truncation of the operation by a reapplied default even if cancellation still propagates. Conversely, copying the deadline does not prove that cancellation propagates. Do not demand an Update timeout when the resource correctly omits Update.
- Rule: Compare the declared managed Read default with the target provider's `TestResourcesSupportCustomTimeouts` and its exceptions for the registered type. A default exceeding the permitted limit is a blocking Issue. Do not apply that test to a user's override or the remaining Create or Update deadline. Trace standalone refresh, custom import and post-write Read separately where affected. Successful post-write Read does not prove that the standalone default works.
- Rule: For [typed data source Read][impl-data-source-timeout] under [IMPL-WF-007] and [IMPL-WF-007C], report a missing or nonpositive default or a proven bypass of the supplied deadline or cancellation as a blocking Issue attributable to the change. Cite the returned duration or affected call. Do not flag a longer positive default alone, a bounded child check or an unchanged SDK limitation. Compare dispatch before and after a dependency change; do not require a per-lookup workaround.
- Rule: For an affected [managed Create][impl-create-scope] or [typed data source Read][impl-data-source-scope], establish the configured target under [IMPL-SCHEMA-006A] independently of the constructed ID. Trace the arguments through helpers and clients to the actual SDK path and state. Check applicable Create identity or the effective lookup scope and selection. Compare distinct provider, parent, override and linked scopes where reachable. Report a proven wrong target as a blocking Issue even if the lookup, request and state agree. Cite the input and resulting path. Report one redirect once, not again for the resulting false miss or wrong state. Do not infer a restriction or flag different subscription sources alone.
- Rule: Apply [IMPL-SCHEMA-006B] to the [persisted target][impl-read-scope] independently of Resource Identity support. Trace a reachable Create or import through the affected requests and final state writes, including unchanged callers. Check whether validation actually prevents a mismatch. A proven wrong object, parent, state mapping or removal caused by the change is a blocking Issue. Cite the triggering change, expected target and actual request or state. Report one root defect once, including any resulting false removal.
- Rule: For [SDK or client changes and refactors][migration-target], compare the previous and proposed paths under [IMPL-WF-006A], including implicit client scope. Attribute regressions to the actionable change under [REVIEW-FILE-005], not to vendored code or unchanged callers. Do not flag a verified correction, supported transition, behavior-preserving move or unrelated prior defect. A specific unresolved risk must meet [REVIEW-CLASS-002C]; missing evidence alone is not a finding ([REVIEW-EVID-001]).
- Rule: For each affected typed or untyped managed Create, apply [IMPL-WF-002B] even when no check is visible or `AZR024` and `AZR012` report nothing. Distinguish a required parent-created link verified without a write from an existing binding the operation could overwrite. Compare the target and scope of the first write with the lookup, including delegated checks. Verify that an existing target or unexpected lookup failure stops the write by default. Trace required reads separately from import-only work with overwrite enabled.
- Rule: Report a proven missing or ineffective required check as an Issue. Identify the unprotected target and path to the write. Credit effective shared protection and verified exceptions. Do not infer a defect from the absence of a direct GET or credit a suppression, test name or error helper alone. Disclose unresolved applicability under [REVIEW-EVID-001].
- Rule: Apply [IMPL-WF-002D] to the registered identity, effective importer and schema. Check the generated test against [TEST-PATTERN-019] in the reviewed snapshot, including when only the declaration changed. Trace the generator's input file and flags without running it. Credit complete explicit mappings. Report proven generation failures, absent required coverage or mismatched keys on the responsible source, not a request to hand-edit generated files.
- Rule: Under [IMPL-WF-002C], trace the typed operation that creates the tracked object through the actual SDK helper. Check what persists if polling fails after acceptance with early persistence enabled. A method name alone does not prove a bypass. Do not require a Create callback on a synchronous request, validation pass or subsequent update.
- Rule: Under [IMPL-WF-007], trace the SDK operation and any [follow-up wait after Create][impl-create-readiness], [readiness check during Update][impl-update-completion] or [consistency check during Delete][impl-delete-completion]. For each affected typed Update or Delete write, establish what the client returns and where completion is checked before dependent work or success. Include parent writes, purge and secondary cleanup. Credit synchronous calls, helpers that wait internally and equivalent explicit polling. Neither HTTP status nor the absence of a literal `ThenPoll` proves a defect.
- Rule: For typed Create, Update and Delete, report a proven defect such as discarding a required poller, resubmitting an accepted write to check status, swallowing a terminal failure or proceeding before a demonstrated prerequisite as a blocking Issue. Cite the failing path and consequence, including any premature wrapper Read or state removal. SDK success or a repeated status check alone does not prove redundancy.
- Rule: Under [IMPL-WF-002C], check successful Create with early persistence disabled as well as enabled. Independently trace [identity reconstruction][impl-read-identity] on affected identity-enabled Reads, including helper-only changes. Compare refresh with and without saved identity and the first Read after each supported import (ID and identity). A previous value or a successful import can mask a missing write.
- Rule: Compare every identity key and value with the managed ID and the declared identity type ([IMPL-WF-002D]). Trace each List item separately under [IMPL-SCHEMA-006]. Credit effective writes in a shared helper or in each caller without requiring both. Report a proven missing, incomplete or incorrect identity write or swallowed setter error as a blocking Issue. Cite the affected path and consequence, not just a missing call. Do not require extra acceptance cases for these traces.
- Rule: Trace the handoff from [Create][impl-create-handoff] or [typed Update][impl-update-handoff] under [IMPL-WF-002F] through the registered handler and helpers. Report a proven duplicate lifecycle Read, missing required refresh, refresh after Create or Update failure, swallowed error or loss of a required output available only from the write as a blocking Issue. Identify the actual call paths or lost field. For a replaced output, compare the previous value, the write response and the final Read mapping. Do not mistake a prerequisite GET, readiness check, necessary state write or untyped explicit handoff for a duplicate refresh.
- Rule: Apply [IMPL-WF-002G] to [typed managed Read][impl-read-absence]. Report proven premature or missing removal, a swallowed lookup failure or continued state mapping after removal as a blocking Issue. Cite the lookup, reachable result and effect on the managed ID or state. Report one root defect once. Credit equivalent delegated or existing ID clearing. Neither a missing helper call nor a different lookup sequence proves a defect. Disclose unresolved service semantics under [REVIEW-EVID-001].
- Rule: For [typed data source Read][impl-data-source-lookup] under [IMPL-WF-002G], report a proven false success, misreported failure or incorrect rejection of a valid result as a blocking Issue. Show the promised result, reachable response and final diagnostic or state. Credit verified alternatives, optional absence and permitted empty results. Neither a 404 nor a zero count alone proves a defect.
- Rule: For [selection among candidates][impl-data-source-selection] under [IMPL-WF-002G], show which distinct objects can match after filtering and how the changed code selects or rejects them. Report a proven arbitrary choice where uniqueness is required, ignored ranking, lost collection matches or premature success before a required page as a blocking Issue. Credit verified unique keys and established ordering. A first-match return, multiple rows or conflicting examples alone do not prove a defect. Report one cause once across pagination, selection and state.
- Rule: For successful typed lookups, apply [IMPL-SCHEMA-006C] to the [final Terraform ID][impl-data-source-id]. Report a proven missing, incorrect or unstable ID or an unintended change of established format as a blocking Issue. Show the promised result and effective `.id`, comparing equivalent reads or revisions as applicable. Credit delegated writes and legitimate shared scope IDs. Report one cause once, not again for lost attributes or a wrong ID caused by the same redirect.
- Rule: For [typed Update lookups][impl-update-absence] under [IMPL-WF-002G], report a proven cleared ID on a failed required lookup or a success return that skips a required mutation as a blocking Issue. Trace the lookup through helpers to the returned error, managed ID and wrapper Read. Report one cause once. Do not infer permanent state loss from an empty ID inside the callback. Credit verified optional absence and alternate lookups; a 404 alone is not a defect.
- Rule: Trace [typed Delete inputs][impl-delete-inputs] under [IMPL-WF-001C] and [IMPL-WF-009] from the instance being destroyed through the actual requests. Compare refresh with saved values and supported import without them. Check for missing or partial collections even after successful decoding. Report a blocking Issue when the change makes required cleanup impossible by dropping a value or relying on an unavailable one, uses replacement values for the old instance or proceeds after a required decode fails. Cite the reachable path and affected operation. Credit ID-only paths, equivalent state access and legitimately empty collections. Neither a missing `Decode` call nor an import exclusion alone proves a defect.
- Rule: For [typed Delete protections][impl-delete-protections] under [IMPL-WF-009], trace the effective default and overrides through service checks, helpers and serialized requests. Report a blocking Issue for a proven bypass, including destructive work before a required check, or a refusal that prevents a required permitted removal. Cite the triggering configuration, affected operation and consequence. Credit equivalent safeguards and supported retention. Do not require a new feature flag or infer a prohibition from a sibling resource.
- Rule: For [typed managed Delete][impl-delete], establish the obligations under [IMPL-WF-009] and trace each return under [IMPL-WF-002G] through the wrapper to the Plugin SDK. Report a proven premature ID clear, swallowed failure or success with required work outstanding as a blocking Issue. Identify the triggering result and unfinished work. Report the same defect once, including overlap with `destructive-path-gating` or [REVIEW-SCOPE-005]. Credit verified absence, intentional release and equivalent existing ID handling. Do not require a preliminary GET, explicit 404 branch, HTTP DELETE or manual ID clearing by default.
- Rule: Report a proven bypass of supported early ID persistence, violation of the overwrite setting, lost import restriction or missing or incorrect Terraform ID write as an Issue. Distinguish independent failure paths under [REVIEW-HANDOFF-006A]. A generator limitation does not waive a supported runtime obligation; verify any documented exception under [REVIEW-SCOPE-005A].

<a name="review-scope-005h"></a>

### REVIEW-SCOPE-005H: Verify coverage of the changed provider feature
- Rule: Apply [IMPL-TEST-003] and [TEST-PATTERN-011] even on implementation-only changes. For new settings, check provider configuration tests and resource behavior separately. For changed behavior, identify the non-default outcome, what existing coverage proves and how the harness could safely distinguish it before reporting a gap.
- Rule: Trace the setup, effective setting, operation and assertion. Credit equivalent lifecycle, retry or client setup and shared coverage that reaches the changed path. Do not infer a remote object from an error alone or credit a test that would pass unchanged on the default path.
- Rule: Do not request a feature-specific test solely for standard guard or callback use, or infer feasibility from a sibling test. Verify the implementation under [REVIEW-SCOPE-005G] regardless of whether a separate acceptance test is warranted.

<a name="review-scope-005i"></a>

### REVIEW-SCOPE-005I: Check lifecycle separation, selective updates and clearing
- Rule: Under [IMPL-PATCH-002], trace Create and Update from the registered callbacks through shared helpers. Report a new or newly combined ordinary lifecycle implementation as an Issue when it uses one callback for both operations or replays Create on Update. Sharing an SDK operation or equivalent transformation is not a violation. Credit verified operation-only delegation and do not demand an unrelated legacy migration.
- Rule: Trace [each independent change][impl-update-changes] through the effective plan, current remote values and serialized request. Check one field changing while a sibling is unchanged or covered by `ignore_changes`, including when the GET returns a newer value than the decoded model. Report a proven overwrite as an Issue, naming the triggering change and affected property. Credit equivalent guards and a proven sole trigger. A grouped check or missing literal `HasChange` alone is not a finding. Check skipped simultaneous changes separately under [REVIEW-SCOPE-005F].
- Rule: Apply [IMPL-PATCH-002] and [IMPL-PATCH-001] to new or materially changed update requests, including a separate property update after Create. Trace the actual HTTP verb, endpoint and API version through helpers and the generated client. Do not infer support from a method name, a sibling, or another version.
- Rule: Trace [zero values and removals][impl-update-values] from non-default prior state. Under [IMPL-SCHEMA-001], compare removal alone with an unrelated edit while omitted. Report a proven discarded change, promised reset that never plans or unintended reset of a retained setting as an Issue. Identify the failing phase. Do not flag `GetOk`, raw access or a nonzero guard by spelling alone.
- Rule: Judge the [completed payload][impl-update-payload], not the initial allocation. Check which existing values the write needs, how missing required data stops the write and what omitted, empty and populated objects mean to this endpoint. Report a proven loss of required state or unintended reset as an Issue. Credit required request stubs, optional object initialization and equivalent writable PUT models. A nullable SDK field or missing literal nil check alone does not prove an incomplete response or an unsafe write.
- Rule: Inspect the PUT read-modify-write path or, for PATCH, check the applicable exception, the explanation above the request and the serialized removal behavior independently. Report a missing required explanation, a PATCH for a property proven writable by PUT, or a proven inability to clear a removable value as an `ISSUE`. Cite the specific rule and request evidence. A comment does not override contradictory implementation evidence.
- Rule: Do not flag a conforming PUT merely because PATCH exists, a justified PATCH with adequate clearing behavior, or an untouched legacy request merely encountered during review. Apply the reviewed revision's guidance when it predates this policy. If evidence is incomplete, disclose the gap rather than assuming an available PUT works or a removal fails.

<a name="review-scope-005j"></a>

### REVIEW-SCOPE-005J: Verify provider exposure, operation clients and List results
- Rule: Apply [IMPL-WF-001D] to new surfaces and changed [provider registrations][impl-registration], including removals and generated inputs. Compare effective names and kinds in each affected mode. Follow factories through the actual provider, including [IMPL-WF-004], [IMPL-WF-004A] and [IMPL-WF-005]. Report a proven missing, misdirected or duplicate registration as an Issue on the responsible change. Do not demand every service collection or an optional label.
- Rule: For SDK and layout migrations, compare the original and reviewed registrations under [IMPL-WF-001D]. Report a proven unintended change to public availability, operations, import or identity as an Issue. Apply [IMPL-WF-002E] to existing List bindings even when the List file did not change. A List still using the superseded parent is an Issue. Do not impose new-resource requirements merely because an implementation moved.
- Rule: If the change converts the last untyped resource or data source and leaves the service in `SupportedUntypedServices()` with both effective maps empty in every supported mode, report a blocking Issue on the conversion and require removal of that provider entry. If an untyped type was accidentally dropped, report the missing registration instead and require its restoration. Do not flag one empty map, unused methods alone, explicit CI-only registration or unrelated pre-existing empty membership.
- Rule: In both review modes, compare [generation inputs and outputs][impl-generation] in the selected snapshot under [IMPL-WF-001D], even when only one side changed. Never run `make generate`, `make gencheck` or individual generators during review. Report a proven loss of a required directive or a missing, stale or contradictory required output as an Issue against the responsible change. Identify the input to correct or the output to regenerate, not a hand edit. Do not infer a defect from an unchanged file, a missing literal name covered by a valid matcher or an unavailable generator. Disclose unresolved ownership under [REVIEW-EVID-001]. Keep Resource Identity under [REVIEW-SCOPE-005G] and function documentation under [REVIEW-SCOPE-004A].
- Rule: For Actions, check the factory's `Metadata` against the intended public type and other effective Action names. An empty, demonstrably incorrect or duplicate public name is a blocking Issue, not a package naming suggestion under [REVIEW-SCOPE-005B].
- Rule: For a new or changed provider-defined function, trace `Functions()` to `Metadata`, `Definition` and `Run` under [IMPL-WF-005]. Report an empty, incorrect or duplicate public name, a proven signature mismatch, lost function errors or impure evaluation as Issues. Check helpers for actual dependencies on provider configuration, Azure calls or other external state. A local parser is not client wiring.
- Rule: For a proven new function with inputs, report a violation of the [IMPL-WF-005] description opening as one toolkit policy Issue on `Definition` under [REVIEW-CLASS-001A]. Include the matching page update in the fix, not a second finding for faithfully repeated wording. A new file or page alone does not prove a new function. Check independent page discrepancies under [REVIEW-SCOPE-004A].
- Rule: Apply [IMPL-WF-006A] to API onboarding, new resources or Azure calls, field additions and changed client, configuration or dependency paths. Trace the [configured client][impl-clients] from the selected accessor through the getter to the builder and verify the operation's endpoint and authorizer. Report proven missing initialization, wrong client selection or configuration, discarded construction errors or missing or stale required accessors as Issues. A generated getter alone does not prove initialization. Do not flag a valid cross-service client, generated registration, constructor signature or accessor spelling. Do not require an aggregate change when the existing registration already supplies the extended client.
- Rule: Check SDK eligibility and the actual import chain under [IMPL-WF-006A] against the applicable guidance and lint configuration. Report proven ineligible SDK use or prohibited dependencies as Issues, even without lint output. Do not infer a violation from an auth library, a permitted provider import, a test harness dependency or unchanged legacy maintenance. Keep these checks distinct from `azproviderlint` diagnostics.
- Rule: For a new or changed List, apply [IMPL-WF-002E] to the [managed parent][impl-list-binding], [query scope][impl-list-scope] and result path. Compare supported scopes with the effective schema and requests, including any immediate parent. Check identity, requested state, errors and cancellation through the iterator. Report a proven wrong type name, parent schema, identity schema, scope, lost result or incorrect state as an Issue. Do not infer parent-only listing from an ID shape or require a detail read when the enumerated object suffices.
- Rule: Cite the failing path and the specific correction. Distinguish an absent entry from unavailable evidence under [REVIEW-EVID-001]. Use the reviewed snapshot for supporting reads without widening changed-file or lint scope.

<a name="review-scope-006"></a>

### REVIEW-SCOPE-006: Manifest and bundle changes must match shipped content expectations
- Rule: When file manifests, release-bundle lists, or installer packaging inputs change, review whether the changed entries remain consistent with the repository structure and the expected shipped assets.
- Rule: Treat missing or mismatched prompt, instruction, skill, or installer entries as reviewable issues when the manifest is intended to distribute them.

<a name="review-scope-007"></a>

### REVIEW-SCOPE-007: Check the AzureRM source-branch changelog entry
- **Eligibility:** Apply [CHANGELOG-FILE-001] from the [provider changelog contract](./provider-changelog.md) to the entire selected change set against the reviewed provider revision's contributor guidance, even when no entry file changed. Only a required entry proven absent warrants a missing-file Issue.
- **Committed review:** Use the complete authoritative PR file list and its PR number, or the selected complete branch diff in branch mode. Count a rename at its destination, not a deletion, an unrelated existing entry, or a file present only in the working tree.
- **Local review:** An incremental diff cannot prove branch-wide absence. For the presence check only, compare `.changelog/` against a verified branch base, accounting for branch commits, staged changes, the selected working snapshot and reviewed untracked entries. Do not broaden the review or its lint scope. Distinguish a local-only entry awaiting commit from an absent entry. If the inventory is incomplete or an entry cannot be attributed to this change, disclose the limit rather than asserting absence.
- **Entry contents:** Apply [CHANGELOG-ENTRY-001] to every block of every in-scope added or changed entry, even for an exempt change or pre-PR placeholder. Read the entry and catalog from the PR/branch head, the index for staged fallback (working tree for reviewed untracked entries), or the selected working tree. If the catalog is unavailable, disclose that type/body validation was not possible; a filename is not a pass.
- **Findings:** In either mode report a proven filename mismatch as a rename Issue, not an omission. An unknown PR number prevents claiming a number mismatch, not reporting a proven omission. Report malformed or empty entries, unknown `change` labels, missing bodies, and proven pattern or wording violations as Issues even for optional entries. Recommend a more specific approved type only when the diff and catalog identify it; do not call a valid label unknown. Emit independent filename and content defects separately with `changelog-entry` lineage under [REVIEW-HANDOFF-006A]. Changelog findings are review findings, not `azproviderlint` output.
- **Report:** Record one `changelogReport` for both review modes, separate from findings. Set `required` to `Yes`, `No` or `Unknown` with a short `reason`. For non-provider reviews or revisions verified not to use file-based entries, use `No` and explain why. Do not infer a legacy process from missing evidence.
- **Details:** Omit `details` only for an exemption with no submitted entry. Otherwise supply the confirmed `pullRequest` number, `Pre-PR` only with affirmative evidence, or `Unknown`. Give the actual `entry` paths and file status (including local-only, absent or unresolved), `changeTypes` in block order, and `validation` summarizing checked blocks, counts and any limits. An entry outside the local diff proves presence only; never claim its contents passed. Do not infer PR identity from review mode, branch name or filename.
- **Status:** Use the first matching outcome below. Before freeze, reconcile the report with all moderated records, including any later evidence. `Non-compliant` requires a visible `changelog-entry` Issue and vice versa. Resolve discrepancies before presentation, never by inventing a finding or discarding one. Only [REVIEW-OUT-008] determines merge readiness.

| Evidence | Status |
| --- | --- |
| Proven omission, wrong filename or invalid submitted block, even if another check is unresolved | `Non-compliant` |
| A necessary fact remains unknown after inspection, such as numbering for an existing entry, attribution, inventory or block validity | `Unverified` |
| Confirmed pre-PR with a verified valid `0.hcl` | `Valid placeholder` |
| Exempt change with no entry or a verified valid numbered optional entry | `Not required` |
| Required entry verified for the confirmed PR, including every block | `Compliant` |

## Test review guidance

<a name="review-test-000"></a>

### REVIEW-TEST-000: Code review is not a test-execution workflow
- Rule: Normal code review is audit-only and does not execute unit tests, acceptance tests, `go test`, `runTests`, `TF_ACC` runs, or other test commands unless the user explicitly asks for test execution as part of the review.
- Rule: Review may inspect changed test files, test structure, test naming, and embedded Terraform, but should not run tests merely to improve confidence, reduce residual risk language, or validate a suspected issue during ordinary review flow.
- Rule: If a reviewer believes running tests would help, that belongs in a follow-up suggestion or a separate user-approved validation step, not the default review procedure.

<a name="review-test-001"></a>

### REVIEW-TEST-001: Check assertions against the tested surface and step
- Rule: Identify generated identity tests under [REVIEW-SCOPE-005G] and release comparisons or migration tests under [REVIEW-TEST-009] before applying ordinary lifecycle or lookup check requirements.
- Rule: Trace the test address, helpers and steps. For managed resources, apply [TEST-PATTERN-002] and flag unjustified omissions of existence or import verification. Check what import actually compares before crediting coverage or calling a focused value or reset assertion redundant.
- Rule: For an association, trace the Azure lookup behind the assertion under [TEST-PATTERN-002]. Identify the untested link if the check would pass with only the endpoints present or a stale parent state value. Do not request a parent schema field or infer a provider defect, an import exemption or a missing association Update from a parent-only change.
- Rule: For a claimed independent detach or configuration reset under [TEST-PATTERN-002], trace the initial condition and removal step before teardown or reapplication. Identify which outcome the test or runner fails to prove: removal from state, Azure detachment or the intended default or inheritance, or preservation of the same parent, underlying object and unrelated settings or memberships where applicable. Report a demonstrated test gap once, not as a presumed Delete defect. Do not require an extra scenario solely because of the resource type.
- Rule: For a claimed in-place Update, trace the effective change and surviving plan checks under [TEST-PATTERN-002]. Identify what actually changed when the intended transition is suppressed or only setup changes. Do not credit an overwritten action check, but do not reject a demonstrated ordinary update for lacking a positive action assertion. Distinguish an uncovered field from a missing Update scenario under [REVIEW-TEST-002A]. Report the same gap once, not as an inferred implementation defect.
- Rule: For a claimed standalone refresh result, trace the runner under [TEST-PATTERN-002] from the apply assertions through refresh to the state used for import comparison. Flag a demonstrated gap when the test would pass with the wrong refreshed value. Identify the unchecked outcome, not a presumed Read defect. Credit equivalent assertions on refreshed state. Neither an import exclusion nor the absence of a `RefreshState` step alone is a finding.
- Rule: For a claimed reset under [TEST-PATTERN-002], compare the generated configurations. Check whether removing the argument alone exercises the intended behavior or another change hides a missing transition. Do not infer a reset requirement from `Optional` + `Computed` alone.
- Rule: For a new or materially changed promised in-place `Optional` + `Computed` reset, inspect the reviewed suite under [TEST-PATTERN-002] even without a test diff. Check the exact value assertions and isolated removal. Report proven missing or ineffective coverage as an Issue on the triggering change, separately from any proven implementation defect. Credit equivalent steps without requiring a specific name or duplicate test.
- Rule: For a claimed replacement, compare the configurations and trace the effective plan checks through the runner under [TEST-PATTERN-002]. Flag a check the runner overwrites, a check on the wrong address or phase, or a test that would also pass on an in-place update. Do not require replacement coverage merely because a field is `ForceNew`.
- Rule: For a new data source, verify the minimum lookup under [TEST-WF-002] independently of setup under [TEST-PATTERN-009]. An optional filter alone cannot cover the unfiltered lookup. For maintenance check only affected scenarios. Apply [IMPL-TEST-002] and [TEST-PATTERN-015] to registered steps, including shared suites. Trace the actual address and expected result or diagnostic. Report proven missing or ineffective coverage as a blocking Issue on the triggering change. Cite the uncovered outcome or a wrong result the checks would accept. Credit equivalent coverage. Do not infer a Read defect, require managed lifecycle checks or flag unrelated historical gaps.

<a name="review-test-002"></a>

### REVIEW-TEST-002: Verify the duplicate target and expected import conflict
- Rule: Apply [TEST-PATTERN-004] to the generated configurations. Trace the initial existence check, retained original address and second Create through the actual import guard, scope and conflict lookup. Compare the expected error with the diagnostic emitted on that path. Neither an import round trip nor the helper name proves duplicate creation.
- Rule: Flag a demonstrated mismatch, identifying which target or error the test exercises instead. Credit equivalent builders, labels and explicit matchers. Do not infer association semantics from a type name. For missing scenarios apply [REVIEW-TEST-002A] without duplicating a finding for the same defect.

<a name="review-test-002a"></a>

### REVIEW-TEST-002A: Verify managed-resource scenarios against their configurations
- Rule: For a new managed resource or materially new managed mode, apply [TEST-WF-002] to each scenario even without a test diff. Trace registered cases, including shared suites, through builders and actual lifecycle steps. For maintenance, assess only the affected behavior and tests under [TEST-WF-001].
- Rule: Check `basic` against [TEST-PATTERN-001]. Before flagging an optional input, verify the minimum is valid without it or the optional feature that requires it. Under [TEST-PATTERN-003], identify which compatible inputs reach Create rather than only Update. Do not require a particular test name or an invalid combination.
- Rule: Credit any demonstrated in-place transition under [REVIEW-TEST-001] toward the minimum `update` scenario. If none remains after checking equivalent coverage, apply the same missing-scenario classification as for the other minimum scenarios.
- Rule: Keep a proven missing applicable minimum scenario visible at least as an `OBSERVATION` for a new resource or materially new mode. Identify the uncovered behavior, including any broader Create missing despite narrower tests. Evaluate implementation defects independently; missing code cannot justify an omission. Do not duplicate a finding for the same gap.
- Rule: Credit equivalent coverage and respect concrete explanations of inapplicability or genuine impracticality. If applicability remains undetermined, disclose the missing fact under [REVIEW-EVID-001] without raising a finding on uncertainty alone. Check optional prerequisites separately under [REVIEW-TEST-005].

<a name="review-test-003"></a>

### REVIEW-TEST-003: Check acceptance-test configuration, helpers and embedded Terraform formatting
- Rule: Inspect embedded acceptance configurations in `internal/**/*_test.go`, including raw strings, under [TEST-PATTERN-010] even when `azproviderlint` is silent. Flag incorrect Terraform indentation, not tabs in ordinary Go code.
- Rule: Check changed fixtures and helpers under [TEST-EVID-001], [TEST-WF-001] and [TEST-PATTERN-007] through [TEST-PATTERN-009]. Account for the actual suite host, generated uses and justified exceptions. A preference alone is not a blocking requirement.

<a name="review-test-004"></a>

### REVIEW-TEST-004: Check unit-test purpose and validator coverage
- Rule: For changed validation, trace the constraint, implementation and existing coverage before requesting tests. Apply [IMPL-SCHEMA-005] and [TEST-PATTERN-005]. Flag unnecessary wrappers and missing coverage for genuinely complex provider logic, not the absence of a test for inline SDK composition or a simple local check. Check distinct plan behavior under [TEST-PATTERN-006] and function coverage under [TEST-WF-005].
- Rule: For each added unit test, inspect what its assertions exercise and apply [TEST-WF-006]. Flag a prohibited test for removal, not for a better comment. For a justified test, flag a missing explanation in the test file and preserve a substantive one under [IMPL-CODE-001]. Do not demand retroactive comments on untouched tests or choose findings by assertion library.
- Rule: Summarize applicable unit coverage in `STANDARDS CHECK` without implying execution. Keep findings in the existing moderated sections, not a separate test report.

<a name="review-test-005"></a>

### REVIEW-TEST-005: Check acceptance-test prerequisites and cleanup
- Rule: Apply [TEST-PATTERN-012] to setup callbacks that start and poll Azure operations, including helper-only changes.
- Rule: For new or changed acceptance tests and setup helpers, trace the external inputs each case consumes under [TEST-WF-002A] and [TEST-RUN-001]. Check the receiver and its callers before dependent setup. Flag missing or late checks, checks against the wrong input, or skips that exclude independent cases. Inspect the code without reading environment values or running tests.
- Rule: Apply the receiver pattern to new prerequisite checks, including newly duplicated inline checks. Do not request an unrelated rewrite of equivalent existing checks. Flag duplicated global checks, unsupported credential restrictions or skips that mask global requirements or operational failures.
- Rule: For changed acceptance tests or their setup or teardown helpers, apply [TEST-PATTERN-016] to the runner, tracked prerequisites and objects created by callbacks. Trace any explicit destroy, verification opt-out or feature override to its purpose and the actual Delete behavior. Inspect failure paths without running the tests ([REVIEW-TEST-000]).
- Rule: For verified routine teardown or a justified exception, acknowledge the mechanism briefly in `STANDARDS CHECK`, once per applicable pattern. Do not claim a successful run. Missing manual cleanup for a framework-managed object is not a finding.
- Rule: Report a Concern under [REVIEW-CLASS-002C] when a concrete cleanup risk is unresolved, such as an untracked child whose cascade deletion is unclear or an unexplained verification skip that could mask a surviving object. Identify the object, the uncertain behavior and what would resolve it. Do not infer a leak from the skip, a warning or an omitted feature alone.
- Rule: Report an `ISSUE` only when evidence establishes a concrete cleanup defect, such as a test-created object that survives every applicable teardown path. Cite the failing path and a targeted correction. Do not repeat a finding in `STANDARDS CHECK` or downgrade a proven defect merely because the framework attempts destruction.

<a name="review-test-006"></a>

### REVIEW-TEST-006: Check who starts the local provider
- Rule: For new acceptance tests and changes to runners or provider setup, trace the call through helpers to the harness in the reviewed snapshot. Apply [TEST-WF-007] even when the test calls `BuildTestData` or uses an aliased import.
- Rule: Report a proven bypass of the applicable AzureRM wrapper or a local factory assignment it overwrites as an Issue under [REVIEW-CLASS-001A]. For the same migration, give one correction naming the scheduling-equivalent runner and preserving version gates, checks and required additional providers. Do not flag a case merely for using `resource.TestCase`.
- Rule: Exclude unchanged legacy setup, startup of a released provider instead of the local build and the harness's own calls to the underlying library. Distinguish a verified older harness from unavailable evidence ([REVIEW-EVID-001]). Do not assume a custom factory can be removed.

<a name="review-test-007"></a>

### REVIEW-TEST-007: Verify write-only transitions against the generated configurations
- Rule: Apply [TEST-PATTERN-017] to new or changed write-only behavior and its tests. Inspect existing scenarios in the reviewed snapshot even without a test diff. Trace helpers, gates and plan checks under [REVIEW-TEST-001] and [REVIEW-TEST-006]. Do not credit a replacement, two independent creates or a version left unchanged as rotation.
- Rule: Report confirmed missing applicable coverage as an Issue under [REVIEW-CLASS-001A], naming the missing transitions and the responsible changed path. Credit equivalent coverage across the suite. Do not require a particular helper, test count or a switch to an unavailable source. Disclose unavailable evidence under [REVIEW-EVID-001].
- Rule: Under [TEST-PATTERN-002], a fresh import may lack a configuration-only trigger or a non-returned ordinary secret. A justified exclusion for that difference alone is not `optional-state-drift`. Check ignored prefixes, loss of the trigger on refresh and unintended disclosure independently.

<a name="review-test-008"></a>

### REVIEW-TEST-008: Verify sequential suite registration and execution
- Rule: Apply [TEST-WF-008] to new or changed sequential tests even without a documented constraint. Review how the suite enforces the chosen schedule, not why the developer chose it. Do not request justification or suggest parallel execution because a limit is undocumented or siblings run in parallel.
- Rule: Trace the suite's package, group and case registrations through the effective runner, including generated identity cases. Credit registered unexported scenarios under [REVIEW-TEST-002A]; a declaration alone does not establish execution. Check that moving a case preserves its provider dependencies, plan checks and teardown.
- Rule: Report a proven scheduling bypass or lost case as an Issue. Cite the independent entry point, parallel runner or missing registration and the intended suite. Before requiring another test to join, establish that it belongs to the sequence or competes for the same verified limit. A common service or quota warning alone is insufficient.

<a name="review-test-009"></a>

### REVIEW-TEST-009: Check the release, setup state and local verification
- Rule: For changed regression tests, runners or configurations they consume, apply [TEST-PATTERN-018] to the effective steps. Identify the release selector and failing phase before crediting a skip. Flag a proven masked failure, displaced verification step or ineffective assertion. Do not require ordinary import steps, a frozen copy of a rolling configuration or a rolling test solely because a resource is new.
- Rule: For new or changed state migrations, trace the registered transition under [IMPL-SCHEMA-018] and each supported path under [TEST-PATTERN-013] in the reviewed snapshot, even without a test diff. Check the release rationale, generated old state and local result. Report proven missing or ineffective coverage as an Issue on the responsible changed path. A layout move alone is not a state migration. Disclose unverifiable release behavior under [REVIEW-EVID-001] rather than guessing a version.
- Rule: For a historical import-only path, trace the persisted state into the upgrader and the guard to the final address. An assertion on an isolated import does not prove the local step consumed it. Credit equivalent persistent setup; do not change ordinary import verification or duplicate Create tests to satisfy a migration requirement.

<a name="review-obs-rules"></a>

## Observation-only design guidance

<a name="review-obs-001"></a>

### REVIEW-OBS-001: Boolean toggle schema preference is observation-only by default
- Rule: If a string enum behaves like a boolean toggle, prefer a boolean *_enabled shape for new schema design.
- Rule: This is an Observation unless current workspace guidance makes it a mandatory rule for the reviewed change.

<a name="review-obs-002"></a>

### REVIEW-OBS-002: StringIsNotEmpty alone is not automatically an Issue
- Rule: A TypeString field using only validation.StringIsNotEmpty is not, by itself, sufficient evidence for an Issue.
- Rule: Escalate only when current guidance or clear implementation context shows stronger validation is both feasible and required.

## Output semantics

<a name="review-out-001"></a>

### REVIEW-OUT-001: Reviews must be evidence-forward
- Rule: Findings should cite the affected file(s), behavior, and why the concern matters.
- Rule: Do not rely on generic labels without explanation.

<a name="review-out-002"></a>

### REVIEW-OUT-002: Entry-point skills own hard-stop messages
- Rule: No-changes messages and other humorous hard-stop text belong to the entry-point skill, not the contract.
- Rule: The entry-point skills may keep their pirate-style hard-stop messages without changing this contract.

<a name="review-out-003"></a>

### REVIEW-OUT-003: Missing evidence must be disclosed plainly
- Rule: When a conclusion cannot be proven, say so directly in the review rather than compensating with invented certainty.

<a name="review-out-005"></a>

### REVIEW-OUT-005: Successful fresh runs must emit the full current template
- Rule: If the mandatory procedure succeeds for the selected review type, emit the full current routed review template.
- Rule: When the selected review type routes [`review-presentation`](../skills/review-presentation/SKILL.md), the final successful review body must follow `.github/contracts/review-presentation.md`.
- Rule: When the selected review type does not route [`review-presentation`](../skills/review-presentation/SKILL.md), the final successful review body must follow the template defined by that workflow's entry-point skill.
- Rule: For routed committed and local review, a normal successful review body is valid only when both conditions hold: the evidence and findings were gathered in a fresh run under the current contracts, and the final rendered body exactly matches the current [review presentation contract](./review-presentation.md).
- Rule: If either condition fails, the workflow must fail closed and must not emit a normal review body.
- Rule: Do not short-circuit to a previous review, a delta-only summary, or wording such as `same findings as before` or `no change from the last review`.
- Rule: This applies even when the reviewed code, linter findings, or conclusions are unchanged from an earlier invocation.
- Rule: Current routed template/layout requirements are part of the output contract and must be honored on every successful fresh run.

<a name="review-out-006"></a>

### REVIEW-OUT-006: Freeze the review before emitting final output
- Rule: Complete evidence gathering, silent verification, file coverage checks, linter classification, and finding classification before emitting the first character of the normal review output.
- Rule: Treat the findings set as frozen before writing the review body. Do not continue investigating, reopen scope, or append newly discovered findings after the normal review output has started.
- Rule: If additional verification or one more read becomes necessary while drafting, stop drafting silently, finish that verification, refreeze the findings set, and then emit one complete review body.
- Rule: Do not use user-visible self-correction or second-pass wording inside the normal review output, such as `one more thing`, `actually`, `updating this review`, `adding another issue`, or similar mid-review amendments.

<a name="review-out-007"></a>

### REVIEW-OUT-007: Skill verification footer is allowed when skills were actually used
- Rule: For normal successful routed committed and local review, the final review output must append a verification footer after the entry-point skill's last review section.
- Rule: That verification footer is part of the normal successful output contract, not extra narration.
- Rule: For routed committed and local review, the verification footer must contain `Preflight complete: yes` followed by one `Skill used: <name>` line for each actually used skill.
- Rule: A render-only presentation skill may own footer rendering without adding its own `Skill used:` line, as long as it preserves the actual routed review-skill set supplied by the entry-point skill.
- Rule: Do not infer skill use from file type alone or from loading contracts or instruction files; emit `Skill used:` lines only for skills that were actually loaded and used.
- Rule: If the review body states that a skill was loaded or used, the verification footer should include the matching `Skill used:` line.

<a name="review-out-007a"></a>

### REVIEW-OUT-007A: Normal successful routed reviews use one canonical stage sequence
- Rule: For routed committed and local review, the normal successful stage sequence is `review-coordinator`, `review-reviewer`, `review-architect`, `review-skeptic`, `review-advocate`, `review-moderator`, then `review-presentation`, in that exact order.
- Rule: After preflight succeeds, the entry-point skill must invoke those stages in that exact order and must not skip a later stage merely because an earlier stage appears to have no findings or no visible delta.
- Rule: When a routed stage has no findings or no additional work, the entry-point skill must still invoke it with the appropriate explicit empty or no-op payload for that stage rather than skipping the stage.
- Rule: Preflight hard-stops remain allowed before the routed stage sequence begins; once the normal successful routed path starts, missing stages are invalid.

<a name="review-out-007b"></a>

### REVIEW-OUT-007B: Verification footer must be backed by an execution ledger
- Rule: When a routed review emits a verification footer, the workflow must maintain a current-run execution ledger containing `requiredStages` and `executedStages`.
- Rule: For the normal successful routed path, `requiredStages` and `executedStages` must match exactly in content and order before the final review body may be emitted.
- Rule: `verificationFooter.skillsUsed` must be derived mechanically from `executedStages`, preserving order and excluding only the render-only `review-presentation` stage.
- Rule: If `requiredStages` and `executedStages` do not match exactly, the workflow must hard-stop instead of emitting a normal review body.

<a name="review-out-008"></a>

### REVIEW-OUT-008: Overall assessment must align with the final issues state
- Rule: Only frozen visible `ISSUES` determine merge readiness. Do not carry forward stale defects or treat a Concern as a condition of approval.
- Rule: If the final `ISSUES` section contains exactly `- None`, the `OVERALL ASSESSMENT` section must not say `Not ready to merge`, must not describe unresolved defects, and must recommend merge-readiness consistent with the issue-free state.
- Rule: If the final `ISSUES` section contains one or more issues, the `OVERALL ASSESSMENT` section must not say the change is ready to merge and must summarize only the unresolved issues that still appear in the final `ISSUES` section.
- Rule: Do not mix a clean final issue state with contradictory verdict text such as `Not ready to merge` followed by prose that says local validation is clean and only rerun is needed.
- Rule: After moderation, count visible `concern` records once each, excluding absorbed duplicates and the empty sentinel. When positive, start `overallAssessment` with `Ready to merge — 1 concern identified.` or `Not ready to merge — 1 concern identified.` according to Issues alone. For multiple Concerns use `N concerns identified.` with the actual count. Separately ask the contributor to investigate and address or explain each Concern. With zero, omit the count and request.

<!-- Contract Rule References -->

[CHANGELOG-ENTRY-001]: ./provider-changelog.md#changelog-entry-001
[CHANGELOG-FILE-001]: ./provider-changelog.md#changelog-file-001
[DOCS-ARG-001]: ../rules/documentation/DOCS-ARG-001.md#docs-arg-001
[DOCS-ARG-002]: ../rules/documentation/DOCS-ARG-002.md#docs-arg-002
[DOCS-ARG-004]: ../rules/documentation/DOCS-ARG-004.md#docs-arg-004
[DOCS-ARG-005]: ../rules/documentation/DOCS-ARG-005.md#docs-arg-005
[DOCS-ARG-010]: ../rules/documentation/DOCS-ARG-010.md#docs-arg-010
[DOCS-ATTR-005]: ../rules/documentation/DOCS-ATTR.md#docs-attr-005
[DOCS-DEPR-001]: ../rules/documentation/DOCS-DEPR.md#docs-depr-001
[DOCS-DEPR-002]: ../rules/documentation/DOCS-DEPR.md#docs-depr-002
[DOCS-DEPR-003]: ../rules/documentation/DOCS-DEPR.md#docs-depr-003
[DOCS-DEPR-004]: ../rules/documentation/DOCS-DEPR.md#docs-depr-004
[DOCS-EVID-001]: ../rules/documentation/DOCS-EVID-001.md#docs-evid-001
[DOCS-EVID-002]: ../rules/documentation/DOCS-EVID-002.md#docs-evid-002
[DOCS-EX-003]: ../rules/documentation/DOCS-EX-003.md#docs-ex-003
[DOCS-EX-007]: ../rules/documentation/DOCS-EX-007.md#docs-ex-007
[DOCS-EX-016]: ../rules/documentation/DOCS-EX-016.md#docs-ex-016
[DOCS-EX-022]: ../rules/documentation/DOCS-EX-022.md#docs-ex-022
[DOCS-FUNC-001]: ../rules/documentation/DOCS-FUNC.md#docs-func-001
[DOCS-FUNC-002]: ../rules/documentation/DOCS-FUNC.md#docs-func-002
[DOCS-FUNC-003]: ../rules/documentation/DOCS-FUNC.md#docs-func-003
[DOCS-FUNC-004]: ../rules/documentation/DOCS-FUNC.md#docs-func-004
[DOCS-FUNC-005]: ../rules/documentation/DOCS-FUNC.md#docs-func-005
[DOCS-FUNC-006]: ../rules/documentation/DOCS-FUNC.md#docs-func-006
[DOCS-IMP-001]: ../rules/documentation/DOCS-IMP.md#docs-imp-001
[DOCS-SEC-001]: ../rules/documentation/DOCS-SEC-001.md#docs-sec-001
[DOCS-SHAPE-004]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-004
[DOCS-SHAPE-006]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-006
[DOCS-STRUCT-006]: ../rules/documentation/DOCS-STRUCT.md#docs-struct-006
[DOCS-WORD-005]: ../rules/documentation/DOCS-WORD-005.md#docs-word-005
[IMPL-CODE-001]: ../rules/implementation/IMPL-CODE-001.md#impl-code-001
[IMPL-CODE-002]: ../rules/implementation/IMPL-CODE-002.md#impl-code-002
[IMPL-CODE-003]: ../rules/implementation/IMPL-CODE-003.md#impl-code-003
[IMPL-ERR-001]: ../rules/implementation/IMPL-ERR-001.md#impl-err-001
[IMPL-ERR-002]: ../rules/implementation/IMPL-ERR-002.md#impl-err-002
[IMPL-EVID-002]: ../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-EVID-003]: ../rules/implementation/IMPL-EVID-003.md#impl-evid-003
[IMPL-PATCH-001]: ../rules/implementation/IMPL-PATCH-001.md#impl-patch-001
[IMPL-PATCH-002]: ../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-002]: ../rules/implementation/IMPL-SCHEMA-002.md#impl-schema-002
[IMPL-SCHEMA-003]: ../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-004]: ../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-005]: ../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-006]: ../rules/implementation/IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-006A]: ../rules/implementation/IMPL-SCHEMA-006A.md#impl-schema-006a
[IMPL-SCHEMA-006B]: ../rules/implementation/IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-SCHEMA-006C]: ../rules/implementation/IMPL-SCHEMA-006C.md#impl-schema-006c
[IMPL-SCHEMA-007]: ../rules/implementation/IMPL-SCHEMA-007.md#impl-schema-007
[IMPL-SCHEMA-008]: ../rules/implementation/IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-009]: ../rules/implementation/IMPL-SCHEMA-009.md#impl-schema-009
[IMPL-SCHEMA-009A]: ../rules/implementation/IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-SCHEMA-010]: ../rules/implementation/IMPL-SCHEMA-010.md#impl-schema-010
[IMPL-SCHEMA-011]: ../rules/implementation/IMPL-SCHEMA-011.md#impl-schema-011
[IMPL-SCHEMA-012]: ../rules/implementation/IMPL-SCHEMA-012.md#impl-schema-012
[IMPL-SCHEMA-013]: ../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-014]: ../rules/implementation/IMPL-SCHEMA-014.md#impl-schema-014
[IMPL-SCHEMA-015]: ../rules/implementation/IMPL-SCHEMA-015.md#impl-schema-015
[IMPL-SCHEMA-017]: ../rules/implementation/IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-SCHEMA-018]: ../rules/implementation/IMPL-SCHEMA-018.md#impl-schema-018
[IMPL-SCHEMA-019]: ../rules/implementation/IMPL-SCHEMA-019.md#impl-schema-019
[IMPL-SCHEMA-020]: ../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-TEST-002]: ../rules/implementation/IMPL-TEST-002.md#impl-test-002
[IMPL-TEST-003]: ../rules/implementation/IMPL-TEST-003.md#impl-test-003
[IMPL-WF-001]: ../rules/implementation/IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001A]: ../rules/implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ../rules/implementation/IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001C]: ../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001D]: ../rules/implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-001E]: ../rules/implementation/IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002]: ../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../rules/implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-002B]: ../rules/implementation/IMPL-WF-002B.md#impl-wf-002b
[IMPL-WF-002C]: ../rules/implementation/IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002D]: ../rules/implementation/IMPL-WF-002D.md#impl-wf-002d
[IMPL-WF-002E]: ../rules/implementation/IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-002F]: ../rules/implementation/IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-002G]: ../rules/implementation/IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-002H]: ../rules/implementation/IMPL-WF-002H.md#impl-wf-002h
[IMPL-WF-004]: ../rules/implementation/IMPL-WF-004.md#impl-wf-004
[IMPL-WF-004A]: ../rules/implementation/IMPL-WF-004A.md#impl-wf-004a
[IMPL-WF-005]: ../rules/implementation/IMPL-WF-005.md#impl-wf-005
[IMPL-WF-006A]: ../rules/implementation/IMPL-WF-006A.md#impl-wf-006a
[IMPL-WF-007]: ../rules/implementation/IMPL-WF-007.md#impl-wf-007
[IMPL-WF-007A]: ../rules/implementation/IMPL-WF-007A.md#impl-wf-007a
[IMPL-WF-007B]: ../rules/implementation/IMPL-WF-007B.md#impl-wf-007b
[IMPL-WF-007C]: ../rules/implementation/IMPL-WF-007C.md#impl-wf-007c
[IMPL-WF-008]: ../rules/implementation/IMPL-WF-008.md#impl-wf-008
[IMPL-WF-009]: ../rules/implementation/IMPL-WF-009.md#impl-wf-009
[IMPL-WF-010]: ../rules/implementation/IMPL-WF-010.md#impl-wf-010
[IMPL-WF-011]: ../rules/implementation/IMPL-WF-011.md#impl-wf-011
[REVIEW-CLASS-001A]: ./code-review.md#review-class-001a
[REVIEW-CLASS-001C]: ./code-review.md#review-class-001c
[REVIEW-CLASS-002]: ./code-review.md#review-class-002
[REVIEW-CLASS-002B]: ./code-review.md#review-class-002b
[REVIEW-CLASS-002C]: ./code-review.md#review-class-002c
[REVIEW-CLASS-004]: ./code-review.md#review-class-004
[REVIEW-COORD-003]: ./code-review.md#review-coord-003
[REVIEW-COORD-003A]: ./code-review.md#review-coord-003a
[REVIEW-COORD-005A]: ./code-review.md#review-coord-005a
[REVIEW-EVID-001]: ./code-review.md#review-evid-001
[REVIEW-EVID-011]: ./code-review.md#review-evid-011
[REVIEW-FILE-005]: ./code-review.md#review-file-005
[REVIEW-HANDOFF-006A]: ./code-review.md#review-handoff-006a
[REVIEW-OBS-001]: ./code-review.md#review-obs-001
[REVIEW-OUT-008]: ./code-review.md#review-out-008
[REVIEW-SCOPE-004A]: ./code-review.md#review-scope-004a
[REVIEW-SCOPE-004B]: ./code-review.md#review-scope-004b
[REVIEW-SCOPE-005]: ./code-review.md#review-scope-005
[REVIEW-SCOPE-005A]: ./code-review.md#review-scope-005a
[REVIEW-SCOPE-005B]: ./code-review.md#review-scope-005b
[REVIEW-SCOPE-005C]: ./code-review.md#review-scope-005c
[REVIEW-SCOPE-005E]: ./code-review.md#review-scope-005e
[REVIEW-SCOPE-005F]: ./code-review.md#review-scope-005f
[REVIEW-SCOPE-005G]: ./code-review.md#review-scope-005g
[REVIEW-SCOPE-005H]: ./code-review.md#review-scope-005h
[REVIEW-SCOPE-005I]: ./code-review.md#review-scope-005i
[REVIEW-SCOPE-005J]: ./code-review.md#review-scope-005j
[REVIEW-SCOPE-007]: ./code-review.md#review-scope-007
[REVIEW-TEST-000]: ./code-review.md#review-test-000
[REVIEW-TEST-001]: ./code-review.md#review-test-001
[REVIEW-TEST-002A]: ./code-review.md#review-test-002a
[REVIEW-TEST-004]: ./code-review.md#review-test-004
[REVIEW-TEST-005]: ./code-review.md#review-test-005
[REVIEW-TEST-006]: ./code-review.md#review-test-006
[REVIEW-TEST-007]: ./code-review.md#review-test-007
[REVIEW-TEST-008]: ./code-review.md#review-test-008
[REVIEW-TEST-009]: ./code-review.md#review-test-009
[TEST-EVID-001]: ../rules/testing/TEST-EVID-001.md#test-evid-001
[TEST-PATTERN-001]: ../rules/testing/TEST-PATTERN-001.md#test-pattern-001
[TEST-PATTERN-002]: ../rules/testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-003]: ../rules/testing/TEST-PATTERN-003.md#test-pattern-003
[TEST-PATTERN-004]: ../rules/testing/TEST-PATTERN-004.md#test-pattern-004
[TEST-PATTERN-005]: ../rules/testing/TEST-PATTERN-005.md#test-pattern-005
[TEST-PATTERN-006]: ../rules/testing/TEST-PATTERN-006.md#test-pattern-006
[TEST-PATTERN-007]: ../rules/testing/TEST-PATTERN-007.md#test-pattern-007
[TEST-PATTERN-009]: ../rules/testing/TEST-PATTERN-009.md#test-pattern-009
[TEST-PATTERN-010]: ../rules/testing/TEST-PATTERN-010.md#test-pattern-010
[TEST-PATTERN-011]: ../rules/testing/TEST-PATTERN-011.md#test-pattern-011
[TEST-PATTERN-012]: ../rules/testing/TEST-PATTERN-012.md#test-pattern-012
[TEST-PATTERN-013]: ../rules/testing/TEST-PATTERN-013.md#test-pattern-013
[TEST-PATTERN-014]: ../rules/testing/TEST-PATTERN-014.md#test-pattern-014
[TEST-PATTERN-015]: ../rules/testing/TEST-PATTERN-015.md#test-pattern-015
[TEST-PATTERN-016]: ../rules/testing/TEST-PATTERN-016.md#test-pattern-016
[TEST-PATTERN-017]: ../rules/testing/TEST-PATTERN-017.md#test-pattern-017
[TEST-PATTERN-018]: ../rules/testing/TEST-PATTERN-018.md#test-pattern-018
[TEST-PATTERN-019]: ../rules/testing/TEST-PATTERN-019.md#test-pattern-019
[TEST-RUN-001]: ../rules/testing/TEST-RUN-001.md#test-run-001
[TEST-WF-001]: ../rules/testing/TEST-WF-001.md#test-wf-001
[TEST-WF-002]: ../rules/testing/TEST-WF-002.md#test-wf-002
[TEST-WF-002A]: ../rules/testing/TEST-WF-002A.md#test-wf-002a
[TEST-WF-003]: ../rules/testing/TEST-WF-003.md#test-wf-003
[TEST-WF-004]: ../rules/testing/TEST-WF-004.md#test-wf-004
[TEST-WF-005]: ../rules/testing/TEST-WF-005.md#test-wf-005
[TEST-WF-006]: ../rules/testing/TEST-WF-006.md#test-wf-006
[TEST-WF-007]: ../rules/testing/TEST-WF-007.md#test-wf-007
[TEST-WF-008]: ../rules/testing/TEST-WF-008.md#test-wf-008

<!-- Internal Section Anchors -->

[review-class-rules]: #review-class-rules
[review-handoff-rules]: #review-handoff-rules
[review-scope-rules]: #review-scope-rules

<!-- Cross-Document Section Anchors -->

[azure-flatten-example]: ../companions/implementation/azure-flatten.md#azure-flatten-example
[docs-citations]: ../companions/documentation/shared/evidence-review.md#docs-citations
[docs-depr-rules]: ./documentation.md#docs-depr-rules
[docs-functions]: ../companions/documentation/functions.md#docs-functions
[docs-lookup-example]: ../companions/documentation/lookup.md#docs-lookup-example
[docs-resource-example]: ../companions/documentation/resource.md#docs-resource-example
[errors-operation]: ../companions/implementation/error-patterns.md#errors-operation
[errors-typed]: ../companions/implementation/error-patterns.md#errors-typed
[impl-actions]: ../companions/implementation/implementation-actions.md#impl-actions
[impl-associations]: ../companions/implementation/implementation-associations.md#impl-associations
[impl-clients]: ../companions/implementation/implementation-clients.md#impl-clients
[impl-collections]: ../companions/implementation/implementation-mapping.md#impl-collections
[impl-create-handoff]: ../companions/implementation/implementation-handoff.md#impl-create-handoff
[impl-create-inputs]: ../companions/implementation/implementation-create.md#impl-create-inputs
[impl-create-presence]: ../companions/implementation/implementation-create.md#impl-create-presence
[impl-create-readiness]: ../companions/implementation/implementation-handoff.md#impl-create-readiness
[impl-create-scope]: ../companions/implementation/implementation-create.md#impl-create-scope
[impl-create-timeout]: ../companions/implementation/implementation-deadlines.md#impl-create-timeout
[impl-data-source-id]: ../companions/implementation/implementation-lookup-results.md#impl-data-source-id
[impl-data-source-inputs]: ../companions/implementation/implementation-lookup.md#impl-data-source-inputs
[impl-data-source-lookup]: ../companions/implementation/implementation-lookup-results.md#impl-data-source-lookup
[impl-data-source-scope]: ../companions/implementation/implementation-lookup.md#impl-data-source-scope
[impl-data-source-selection]: ../companions/implementation/implementation-lookup-results.md#impl-data-source-selection
[impl-data-source-timeout]: ../companions/implementation/implementation-lookup.md#impl-data-source-timeout
[impl-delete]: ../companions/implementation/implementation-delete.md#impl-delete
[impl-delete-completion]: ../companions/implementation/implementation-delete.md#impl-delete-completion
[impl-delete-inputs]: ../companions/implementation/implementation-delete.md#impl-delete-inputs
[impl-delete-protections]: ../companions/implementation/implementation-delete.md#impl-delete-protections
[impl-delete-timeout]: ../companions/implementation/implementation-deadlines.md#impl-delete-timeout
[impl-flatten]: ../companions/implementation/implementation-mapping.md#impl-flatten
[impl-functions]: ../companions/implementation/implementation-functions.md#impl-functions
[impl-generation]: ../companions/implementation/implementation-generation.md#impl-generation
[impl-list-binding]: ../companions/implementation/implementation-list.md#impl-list-binding
[impl-list-scope]: ../companions/implementation/implementation-list.md#impl-list-scope
[impl-list-support]: ../companions/implementation/implementation-list.md#impl-list-support
[impl-read-absence]: ../companions/implementation/implementation-read.md#impl-read-absence
[impl-read-identity]: ../companions/implementation/implementation-identity.md#impl-read-identity
[impl-read-ownership]: ../companions/implementation/implementation-read.md#impl-read-ownership
[impl-read-scope]: ../companions/implementation/implementation-read.md#impl-read-scope
[impl-read-state]: ../companions/implementation/implementation-read.md#impl-read-state
[impl-read-timeout]: ../companions/implementation/implementation-deadlines.md#impl-read-timeout
[impl-registration]: ../companions/implementation/implementation-guide.md#impl-registration
[impl-replacement]: ../companions/implementation/implementation-diff.md#impl-replacement
[impl-state-writes]: ../companions/implementation/implementation-mapping.md#impl-state-writes
[impl-untyped-create-timeout]: ../companions/implementation/implementation-deadlines.md#impl-untyped-create-timeout
[impl-update-absence]: ../companions/implementation/implementation-update-results.md#impl-update-absence
[impl-update-changes]: ../companions/implementation/implementation-update.md#impl-update-changes
[impl-update-completion]: ../companions/implementation/implementation-update-results.md#impl-update-completion
[impl-update-handoff]: ../companions/implementation/implementation-handoff.md#impl-update-handoff
[impl-update-inputs]: ../companions/implementation/implementation-update.md#impl-update-inputs
[impl-update-payload]: ../companions/implementation/implementation-update-results.md#impl-update-payload
[impl-update-sequence]: ../companions/implementation/implementation-update.md#impl-update-sequence
[impl-update-support]: ../companions/implementation/implementation-update.md#impl-update-support
[impl-update-timeout]: ../companions/implementation/implementation-deadlines.md#impl-update-timeout
[impl-update-values]: ../companions/implementation/implementation-update-results.md#impl-update-values
[migration-registration]: ../companions/implementation/migration-guide.md#migration-registration
[migration-removal]: ../companions/implementation/migration-guide.md#migration-removal
[migration-target]: ../companions/implementation/migration-guide.md#migration-target
[perf-parallelism]: ../companions/implementation/performance-optimization.md#perf-parallelism
[schema-boundary]: ../companions/implementation/schema-blocks.md#schema-boundary
[schema-cardinality]: ../companions/implementation/schema-collections.md#schema-cardinality
[schema-collections]: ../companions/implementation/schema-collections.md#schema-collections
[schema-enums]: ../companions/implementation/schema-validation.md#schema-enums
[schema-order]: ../companions/implementation/schema-naming.md#schema-order
[schema-portal]: ../companions/implementation/schema-validation.md#schema-portal
[schema-preview]: ../companions/implementation/schema-patterns.md#schema-preview
[schema-sku]: ../companions/implementation/schema-sku.md#schema-sku
[schema-write-only]: ../companions/implementation/schema-secrets.md#schema-write-only

<!-- REVIEW-CONTRACT-EOF -->
