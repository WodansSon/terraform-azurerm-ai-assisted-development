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
- HANDOFF = intermediate finding records
- COORD = deterministic coverage routing and review order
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

Read this entire index. Consider every entry for the current phase, including required work not visible in the diff. If unsure, read the rule to decide. Recheck selection as evidence changes. Follow applicable dependencies, not every navigation link. A grouped file is one read; apply each rule under its own conditions.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment) before use. Reuse verified reads within this run. Recover truncated sections or use the calling workflow's preflight stop if verification fails, including for later selections.

Start both Git reviews with the evidence rules, the shared file inventory, recursion prevention, the selected mode's scope rule, the test execution boundary and the output rules governing stops and stage order. Use the local scope rule only for local review and the PR scope rule only for committed review. Standalone documentation review uses only the shared citation rule from this index.

Select by the entire change and its affected callers, not just filenames. Include omissions, generated changes, SDK-only changes and shared helpers. Plan mandatory checks before inspection. Keep the coverage, linkage, handoff and moderation gates even with no findings. For AzureRM always check changelog eligibility. For new managed resources include companion checks and classify any missing List. For new or materially changed managed Update paths select both [REVIEW-SCOPE-005F] and [REVIEW-SCOPE-005I]. Check coverage even without a test diff; apply the runner and state rules together for pinned migrations.

<a name="review-evid-rules"></a>

## Evidence and verification

- [REVIEW-EVID-001] - Verify claims and citations in Git and standalone documentation reviews
- [REVIEW-EVID-002] - Verify display artifacts before flagging formatting or encoding issues
- [REVIEW-EVID-003] - Attribute policies to real sources
- [REVIEW-EVID-004] - Discover contributor-guidance paths before claiming absence
- [REVIEW-EVID-005] - Perform post-tool verification silently
- [REVIEW-EVID-006] - Every invocation is a fresh audit run
- [REVIEW-EVID-007] - Describe only current-run facts
- [REVIEW-EVID-008] - Do not reuse prior review body text
- [REVIEW-EVID-009] - Do not use helper scripts for trivial deterministic checks
- [REVIEW-EVID-010] - Do not invent prerequisite or validation scripts
- [REVIEW-EVID-011] - Verify required guidance before use

<a name="review-class-rules"></a>

## Finding classification

- [REVIEW-CLASS-001] - Issues are for actual problems only
- [REVIEW-CLASS-001A] - Blocking classification requires concrete current-run harm
- [REVIEW-CLASS-001B] - Certain variant-ownership and lifecycle defects are blocking by definition
- [REVIEW-CLASS-001C] - Provider-induced optional-state drift is blocking
- [REVIEW-CLASS-002] - Observations are non-blocking
- [REVIEW-CLASS-002A] - Evidence-backed non-blocking concerns must remain visible
- [REVIEW-CLASS-002B] - Distinguish update policy violations from residual-state risks
- [REVIEW-CLASS-002C] - Concerns require a specific investigation
- [REVIEW-CLASS-003] - Strengths must be factual
- [REVIEW-CLASS-004] - One finding, one classification
- [REVIEW-CLASS-005] - Fixes must be deterministic
- [REVIEW-CLASS-006] - Final moderation owner integration boundary

<a name="review-handoff-rules"></a>

## Workflow handoff structure

- [REVIEW-HANDOFF-001] - Intermediate findings use one shared semantic shape
- [REVIEW-HANDOFF-002] - Classification and visibility are workflow-owned fields
- [REVIEW-HANDOFF-003] - Routed passes may add or refine records, but must preserve shape
- [REVIEW-HANDOFF-005] - Roles communicate through schema updates, not free-form debate
- [REVIEW-HANDOFF-006] - Reviewer-to-handoff serialization is mandatory before routed roles
- [REVIEW-HANDOFF-006A] - Mandatory issue-class concerns emit records immediately
- [REVIEW-HANDOFF-004] - The handoff shape is semantic, not transport-specific

<a name="review-coord-rules"></a>

## Deterministic coverage routing

- [REVIEW-COORD-001] - Build a deterministic coverage matrix before findings
- [REVIEW-COORD-001A] - Matrix build and matrix completion are separate phases
- [REVIEW-COORD-002] - Changed implementation files use a fixed review order
- [REVIEW-COORD-003] - New resources require overlap and ownership scans
- [REVIEW-COORD-003A] - Variant-constrained ownership surfaces prioritize ownership and lifecycle first
- [REVIEW-COORD-004] - Provider changes, including helpers: schedule all applicable mandatory issue classes
- [REVIEW-COORD-005] - Active-file bias is forbidden for initial routing
- [REVIEW-COORD-005A] - Family grouping prefers explicit code anchors over filename intuition
- [REVIEW-COORD-006] - Findings cannot freeze before coverage completion
- [REVIEW-COORD-006A] - Router validation sub-phase is the canonical completion gate
- [REVIEW-COORD-006B] - Router owns post-review handoff-linkage validation before routed roles
- [REVIEW-COORD-007] - Routed roles start only after coverage completion

<a name="review-file-rules"></a>

## Change-set coverage and file handling

- [REVIEW-FILE-001] - Review the full change-set in scope
- [REVIEW-FILE-002] - Classify changed files accurately
- [REVIEW-FILE-003] - Self-review recursion prevention is explicit
- [REVIEW-FILE-003A] - Local review only: select unstaged changes or staged fallback and reviewed untracked files
- [REVIEW-FILE-004] - Committed review only: resolve authoritative PR or branch scope
- [REVIEW-FILE-005] - Vendored third-party files are non-actionable review scope

<a name="review-scope-rules"></a>

## File-type-specific review coverage

- [REVIEW-SCOPE-001] - Always review user-visible content quality
- [REVIEW-SCOPE-002] - Review command examples and snippets for plausibility
- [REVIEW-SCOPE-003] - Installer and script changes must consider cross-platform drift
- [REVIEW-SCOPE-004] - Prompt, instruction, and skill changes must review determinism and alignment
- [REVIEW-SCOPE-004A] - Reference docs under website/docs defer to the documentation contracts
- [REVIEW-SCOPE-004B] - Check upgrade guidance for transitions or guide changes, even without a documentation diff
- [REVIEW-SCOPE-005] - Go files and provider changes requiring implementation or testing checks, even without a test diff
- [REVIEW-SCOPE-005A] - Check companions for new resources and Resource Identity for new managed resources and List retrofits
- [REVIEW-SCOPE-005B] - Ephemeral resources, Actions and provider-defined functions must include their companions
- [REVIEW-SCOPE-005C] - Classify a missing List by the managed resource's API
- [REVIEW-SCOPE-005D] - Generic lifecycle/provider logging is reviewable when it adds no unique value
- [REVIEW-SCOPE-005E] - New cross-resource ID fields must follow provider naming rules
- [REVIEW-SCOPE-005F] - Update must not skip or undo changes in the same plan
- [REVIEW-SCOPE-005G] - Managed lifecycle or lookup changes, including SDK-only changes: deadlines, targeting, guards, IDs, removal and Identity
- [REVIEW-SCOPE-005H] - Verify coverage of the changed provider feature
- [REVIEW-SCOPE-005I] - Check lifecycle separation, selective updates and clearing
- [REVIEW-SCOPE-005J] - Registration, generation or provider exposure changes, operation clients and List results
- [REVIEW-SCOPE-006] - Manifest and bundle changes must match shipped content expectations
- [REVIEW-SCOPE-007] - Every AzureRM review, even without an entry: verify eligibility and report file status

<a name="review-test-rules"></a>

## Test review guidance

- [REVIEW-TEST-000] - Code review is not a test-execution workflow
- [REVIEW-TEST-001] - Check assertions against the tested surface and step
- [REVIEW-TEST-002] - Verify the duplicate target and expected import conflict
- [REVIEW-TEST-002A] - Verify managed-resource scenarios against their configurations
- [REVIEW-TEST-003] - Check acceptance-test configuration, helpers and embedded Terraform formatting
- [REVIEW-TEST-004] - Check unit-test purpose and validator coverage
- [REVIEW-TEST-005] - Check acceptance-test prerequisites and cleanup
- [REVIEW-TEST-006] - Check who starts the local provider
- [REVIEW-TEST-007] - Verify write-only transitions against the generated configurations
- [REVIEW-TEST-008] - Verify sequential suite registration and execution
- [REVIEW-TEST-009] - Regression tests and state migrations: check release, setup and local verification even without a test diff

<a name="review-obs-rules"></a>

## Observation-only design guidance

- [REVIEW-OBS-001] - Boolean toggle schema preference is observation-only by default
- [REVIEW-OBS-002] - StringIsNotEmpty alone is not automatically an Issue

<a name="review-out-rules"></a>

## Output semantics

- [REVIEW-OUT-001] - Reviews must be evidence-forward
- [REVIEW-OUT-002] - Entry-point skills own hard-stop messages
- [REVIEW-OUT-003] - Missing evidence must be disclosed plainly
- [REVIEW-OUT-005] - Successful fresh runs must emit the full current template
- [REVIEW-OUT-006] - Freeze the review before emitting final output
- [REVIEW-OUT-007] - Skill verification footer is allowed when skills were actually used
- [REVIEW-OUT-007A] - Normal successful routed reviews use one canonical stage sequence
- [REVIEW-OUT-007B] - Verification footer must be backed by an execution ledger
- [REVIEW-OUT-008] - Overall assessment must align with the final issues state

<!-- Contract Rule References -->

[REVIEW-CLASS-001]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-001
[REVIEW-CLASS-001A]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-001a
[REVIEW-CLASS-001B]: ../rules/code-review/REVIEW-CLASS-001B.md#review-class-001b
[REVIEW-CLASS-001C]: ../rules/code-review/REVIEW-CLASS-001C.md#review-class-001c
[REVIEW-CLASS-002]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-002
[REVIEW-CLASS-002A]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-002a
[REVIEW-CLASS-002B]: ../rules/code-review/REVIEW-CLASS-002B.md#review-class-002b
[REVIEW-CLASS-002C]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-002c
[REVIEW-CLASS-003]: ../rules/code-review/REVIEW-CLASS-003.md#review-class-003
[REVIEW-CLASS-004]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-004
[REVIEW-CLASS-005]: ../rules/code-review/REVIEW-CLASS-005.md#review-class-005
[REVIEW-CLASS-006]: ../rules/code-review/REVIEW-CLASS-006.md#review-class-006
[REVIEW-COORD-001]: ../rules/code-review/REVIEW-COORD-PLANNING.md#review-coord-001
[REVIEW-COORD-001A]: ../rules/code-review/REVIEW-COORD-PLANNING.md#review-coord-001a
[REVIEW-COORD-002]: ../rules/code-review/REVIEW-COORD-002.md#review-coord-002
[REVIEW-COORD-003]: ../rules/code-review/REVIEW-COORD-003.md#review-coord-003
[REVIEW-COORD-003A]: ../rules/code-review/REVIEW-COORD-003A.md#review-coord-003a
[REVIEW-COORD-004]: ../rules/code-review/REVIEW-COORD-004.md#review-coord-004
[REVIEW-COORD-005]: ../rules/code-review/REVIEW-COORD-PLANNING.md#review-coord-005
[REVIEW-COORD-005A]: ../rules/code-review/REVIEW-COORD-005A.md#review-coord-005a
[REVIEW-COORD-006]: ../rules/code-review/REVIEW-COORD-COMPLETION.md#review-coord-006
[REVIEW-COORD-006A]: ../rules/code-review/REVIEW-COORD-COMPLETION.md#review-coord-006a
[REVIEW-COORD-006B]: ../rules/code-review/REVIEW-COORD-006B.md#review-coord-006b
[REVIEW-COORD-007]: ../rules/code-review/REVIEW-COORD-COMPLETION.md#review-coord-007
[REVIEW-EVID-001]: ../rules/code-review/REVIEW-EVID-001.md#review-evid-001
[REVIEW-EVID-002]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-002
[REVIEW-EVID-003]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-003
[REVIEW-EVID-004]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-004
[REVIEW-EVID-005]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-005
[REVIEW-EVID-006]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-006
[REVIEW-EVID-007]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-007
[REVIEW-EVID-008]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-008
[REVIEW-EVID-009]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-009
[REVIEW-EVID-010]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-010
[REVIEW-EVID-011]: ../rules/code-review/REVIEW-EVID-GIT.md#review-evid-011
[REVIEW-FILE-001]: ../rules/code-review/REVIEW-FILE-INVENTORY.md#review-file-001
[REVIEW-FILE-002]: ../rules/code-review/REVIEW-FILE-INVENTORY.md#review-file-002
[REVIEW-FILE-003]: ../rules/code-review/REVIEW-FILE-003.md#review-file-003
[REVIEW-FILE-003A]: ../rules/code-review/REVIEW-FILE-003A.md#review-file-003a
[REVIEW-FILE-004]: ../rules/code-review/REVIEW-FILE-004.md#review-file-004
[REVIEW-FILE-005]: ../rules/code-review/REVIEW-FILE-005.md#review-file-005
[REVIEW-HANDOFF-001]: ../rules/code-review/REVIEW-HANDOFF-SHAPE.md#review-handoff-001
[REVIEW-HANDOFF-002]: ../rules/code-review/REVIEW-HANDOFF-002.md#review-handoff-002
[REVIEW-HANDOFF-003]: ../rules/code-review/REVIEW-HANDOFF-ROLES.md#review-handoff-003
[REVIEW-HANDOFF-004]: ../rules/code-review/REVIEW-HANDOFF-SHAPE.md#review-handoff-004
[REVIEW-HANDOFF-005]: ../rules/code-review/REVIEW-HANDOFF-ROLES.md#review-handoff-005
[REVIEW-HANDOFF-006]: ../rules/code-review/REVIEW-HANDOFF-006.md#review-handoff-006
[REVIEW-HANDOFF-006A]: ../rules/code-review/REVIEW-HANDOFF-006A.md#review-handoff-006a
[REVIEW-OBS-001]: ../rules/code-review/REVIEW-OBS-001.md#review-obs-001
[REVIEW-OBS-002]: ../rules/code-review/REVIEW-OBS-002.md#review-obs-002
[REVIEW-OUT-001]: ../rules/code-review/REVIEW-OUT-001.md#review-out-001
[REVIEW-OUT-002]: ../rules/code-review/REVIEW-OUT-002.md#review-out-002
[REVIEW-OUT-003]: ../rules/code-review/REVIEW-OUT-003.md#review-out-003
[REVIEW-OUT-005]: ../rules/code-review/REVIEW-OUT-FREEZE.md#review-out-005
[REVIEW-OUT-006]: ../rules/code-review/REVIEW-OUT-FREEZE.md#review-out-006
[REVIEW-OUT-007]: ../rules/code-review/REVIEW-OUT-EXECUTION.md#review-out-007
[REVIEW-OUT-007A]: ../rules/code-review/REVIEW-OUT-EXECUTION.md#review-out-007a
[REVIEW-OUT-007B]: ../rules/code-review/REVIEW-OUT-EXECUTION.md#review-out-007b
[REVIEW-OUT-008]: ../rules/code-review/REVIEW-OUT-008.md#review-out-008
[REVIEW-SCOPE-001]: ../rules/code-review/REVIEW-SCOPE-001.md#review-scope-001
[REVIEW-SCOPE-002]: ../rules/code-review/REVIEW-SCOPE-002.md#review-scope-002
[REVIEW-SCOPE-003]: ../rules/code-review/REVIEW-SCOPE-003.md#review-scope-003
[REVIEW-SCOPE-004]: ../rules/code-review/REVIEW-SCOPE-004.md#review-scope-004
[REVIEW-SCOPE-004A]: ../rules/code-review/REVIEW-SCOPE-004A.md#review-scope-004a
[REVIEW-SCOPE-004B]: ../rules/code-review/REVIEW-SCOPE-004B.md#review-scope-004b
[REVIEW-SCOPE-005]: ../rules/code-review/REVIEW-SCOPE-005.md#review-scope-005
[REVIEW-SCOPE-005A]: ../rules/code-review/REVIEW-SCOPE-005A.md#review-scope-005a
[REVIEW-SCOPE-005B]: ../rules/code-review/REVIEW-SCOPE-005B.md#review-scope-005b
[REVIEW-SCOPE-005C]: ../rules/code-review/REVIEW-SCOPE-005C.md#review-scope-005c
[REVIEW-SCOPE-005D]: ../rules/code-review/REVIEW-SCOPE-005D.md#review-scope-005d
[REVIEW-SCOPE-005E]: ../rules/code-review/REVIEW-SCOPE-005E.md#review-scope-005e
[REVIEW-SCOPE-005F]: ../rules/code-review/REVIEW-SCOPE-005F.md#review-scope-005f
[REVIEW-SCOPE-005G]: ../rules/code-review/REVIEW-SCOPE-005G.md#review-scope-005g
[REVIEW-SCOPE-005H]: ../rules/code-review/REVIEW-SCOPE-005H.md#review-scope-005h
[REVIEW-SCOPE-005I]: ../rules/code-review/REVIEW-SCOPE-005I.md#review-scope-005i
[REVIEW-SCOPE-005J]: ../rules/code-review/REVIEW-SCOPE-005J.md#review-scope-005j
[REVIEW-SCOPE-006]: ../rules/code-review/REVIEW-SCOPE-006.md#review-scope-006
[REVIEW-SCOPE-007]: ../rules/code-review/REVIEW-SCOPE-007.md#review-scope-007
[REVIEW-TEST-000]: ../rules/code-review/REVIEW-TEST-000.md#review-test-000
[REVIEW-TEST-001]: ../rules/code-review/REVIEW-TEST-001.md#review-test-001
[REVIEW-TEST-002]: ../rules/code-review/REVIEW-TEST-002.md#review-test-002
[REVIEW-TEST-002A]: ../rules/code-review/REVIEW-TEST-002A.md#review-test-002a
[REVIEW-TEST-003]: ../rules/code-review/REVIEW-TEST-003.md#review-test-003
[REVIEW-TEST-004]: ../rules/code-review/REVIEW-TEST-004.md#review-test-004
[REVIEW-TEST-005]: ../rules/code-review/REVIEW-TEST-005.md#review-test-005
[REVIEW-TEST-006]: ../rules/code-review/REVIEW-TEST-006.md#review-test-006
[REVIEW-TEST-007]: ../rules/code-review/REVIEW-TEST-007.md#review-test-007
[REVIEW-TEST-008]: ../rules/code-review/REVIEW-TEST-008.md#review-test-008
[REVIEW-TEST-009]: ../rules/code-review/REVIEW-TEST-009.md#review-test-009

<!-- REVIEW-CONTRACT-EOF -->
