# AI Customization Migration Inventory

This document is the actionable follow-up to `docs/maintainers/AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md`.

**Purpose:**

- identify the runtime entry-point skills and classify the companion guides
- identify what should stay where it is versus what should move to skills, contracts, or other layers
- define migration candidates without changing runtime behavior yet
- preserve current functionality and determinism by making regression constraints explicit

This is a repo-only maintainer document. It is not runtime payload and must not be added to `installer/file-manifest.config`.

## Working Rules

- Keep current runtime entrypoints stable until parity is validated.
- Preserve the user-facing slash commands.
- Put reusable multi-step procedures in routed skills rather than embedding them in the entry-point skills.
- Keep normative rules in contract files.
- Treat companion guides as pattern guides, not as workflow engines.

## Migrated slash commands

`/aztf-code-review-local-changes`, `/aztf-code-review-committed-changes`, `/aztf-code-review-docs`, and `/aztf-draft-pr-description` are explicitly invoked skills. Preserve each command's input selection, exact hard stops, and output format. The manifest lists the former prompt and skill paths for upgrade cleanup only.

## Runtime Companion Guide Inventory

| File | Current role | Target disposition | What should stay | What should move or shrink | Regression risk | Recommended next action |
| --- | --- | --- | --- | --- | --- | --- |
| `.github/instructions/implementation-guide.instructions.md` | Broad implementation companion guide with templates, heuristics, and workflow content | Keep, but split conceptually into core patterns versus workflow playbooks | Core typed/untyped/framework pattern guidance, implementation model identification, worked examples that directly support code generation | Large workflow checklists, AI-coaching sections, and procedural playbooks that belong in `resource-implementation` | High: heavily referenced and central to current behavior | Preserve core patterns; plan extraction of workflow-heavy sections into `resource-implementation` over time |
| `.github/instructions/azure-patterns.instructions.md` | Azure-specific implementation patterns and heuristics | Keep as companion guide | PATCH behavior, `GetRawConfig()` guidance, Azure-specific schema and residual-state patterns | Decorative framing and any checklist-like procedures that are better expressed in skills or slimmer companion text | Medium | Keep as a specialized pattern guide; trim only after mapping duplicate workflow logic |
| `.github/instructions/code-clarity-enforcement.instructions.md` | Comment discipline, decision heuristics, and implementation-quality guidance | Keep as companion guide, but slim | Comment policy, code-clarity heuristics, focused decision trees | Performance/session metrics and AI-optimization coaching sections that are not core code-clarity rules | Medium | Keep the decision logic; plan removal or relocation of low-signal AI-coaching sections |
| `.github/instructions/error-patterns.instructions.md` | Provider-standard error wording and debugging heuristics | Keep as companion guide, but narrow scope | Error wording patterns for typed and untyped implementations | Review-specific console-wrapping material and any content that belongs in review guidance rather than implementation guidance | Medium | Keep error semantics; evaluate moving review-artifact guidance out of this file |
| `.github/instructions/schema-patterns.instructions.md` | Schema design and validation patterns | Keep as companion guide | Schema-shape guidance, validation heuristics, AzureRM schema examples | Decorative or repetitive framing if present; procedural checklists that belong in skills | Low to medium | Keep mostly intact; trim duplication only after a duplication audit |
| `.github/instructions/testing-guidelines.instructions.md` | Testing patterns plus execution and environment guidance | Keep, but strongly slim toward pattern guidance | Evidence-backed testing heuristics and AzureRM-specific test patterns | Step-by-step test workflow and operational procedure content that belongs in `acceptance-testing` | High: overlaps with acceptance-testing workflow | Preserve rules and patterns; move multi-step test procedure content into `acceptance-testing` |
| `.github/instructions/documentation-guidelines.instructions.md` | Docs companion guide with heuristics, templates, and audit reminders | Keep, but strongly slim toward companion heuristics | AzureRM-specific docs heuristics, templates, and companion notes that help `docs-writer` | Procedural audit flow and repeated checklist material that belongs in `docs-writer` or the `aztf-code-review-docs` entry-point skill | High: overlaps with docs-writer workflow | Preserve heuristics/templates; move task workflow and repeated audit steps out over time |
| `.github/instructions/provider-guidelines.instructions.md` | Broad provider-wide AzureRM implementation heuristics | Re-evaluate as a standalone guide | Any unique provider-wide heuristics that are not already captured elsewhere | Overlapping implementation guidance that duplicates `implementation-guide` and `azure-patterns` | Medium | Audit uniqueness; likely merge or reduce if it does not carry unique high-signal guidance |
| `.github/instructions/security-compliance.instructions.md` | Security and compliance patterns for provider work | Keep as companion guide, but narrow | Provider-relevant input validation, credential handling, and security-sensitive implementation reminders | Generic secure-coding material that is not specific to this provider workflow | Medium | Keep only provider-relevant security guidance; trim generic content later |
| `.github/instructions/api-evolution-patterns.instructions.md` | API versioning, compatibility, and migration patterns | Keep as companion guide | Stable-versus-preview API rules, compatibility heuristics, evolution patterns | Large migration playbooks that overlap `migration-guide` or skills | Low to medium | Keep as a domain guide; deduplicate only where overlap with `migration-guide` is proven |
| `.github/instructions/migration-guide.instructions.md` | Implementation transition and upgrade guidance | Keep as companion guide, but narrow | Migration decision support for typed versus untyped and breaking-change-sensitive work | Step-by-step migration workflows that are better expressed in skills | Medium | Keep the decision matrix; move long migration procedures to skills when added |
| `.github/instructions/performance-optimization.instructions.md` | Performance and scalability guidance | Keep as companion guide | Provider-relevant API efficiency and resource management patterns | Broad observability or operational advice that is not directly tied to code-generation decisions | Low to medium | Keep as a narrow pattern guide; trim generic material later |
| `.github/instructions/troubleshooting-decision-trees.instructions.md` | Troubleshooting workflows and debugging procedures | Keep for now, but strong candidate for future skill support | Concise troubleshooting reference patterns and upstream debug references | Step-by-step debugging workflows that are fundamentally procedural and skill-like | Medium to high | Keep as a reference for now; plan a future troubleshooting skill before shrinking aggressively |

Companion-guide conclusions:

- `implementation-guide`, `testing-guidelines`, and `documentation-guidelines` are the highest-value candidates for workflow extraction into skills while preserving current runtime behavior.
- `provider-guidelines` is the strongest merge-or-reduce candidate because its header suggests broad overlap with other implementation companions.
- `troubleshooting-decision-trees` is the strongest candidate for a future dedicated workflow skill, but not before such a skill exists.

## Existing Skill Fit

Current runtime skills already map well to the desired architecture:

| Skill | Current fit | Likely future load |
| --- | --- | --- |
| `.github/skills/resource-implementation/SKILL.md` | Strong fit for multi-step implementation workflow | Absorb more procedural implementation workflow currently embedded in companion guides |
| `.github/skills/custom-poller-migration/SKILL.md` | Strong fit for a narrow specialized migration workflow | Keep as a focused specialist skill |
| `.github/skills/acceptance-testing/SKILL.md` | Strong fit for test workflow behavior | Absorb more execution procedure content from `testing-guidelines` |
| `.github/skills/docs-writer/SKILL.md` | Strong fit for docs authoring and review workflow | Absorb more procedural content from `documentation-guidelines` and docs review supporting text |
| `.github/skills/review-advocate/SKILL.md` | Strong fit for reusable second-pass review challenge workflow | Keep advocate behavior behind the generic review entry-point skills while the dedicated advocate contract owns deterministic outcome mapping |

Skill conclusion:

- The repository already has the right primitive for reusable workflow logic.
- Near-term migration should favor enriching or better routing these skills rather than adding more slash commands.

## Required for this update: author a provider resource layout migration

**Status: passed on 2026-12-14.** At toolkit checkpoint `794ae16`, the authoring trial moved `azurerm_private_dns_resolver_dns_forwarding_ruleset` from the [flat provider baseline][flat-provider-baseline] in response to the resource name and a request to move it. The saved patch also moved the same-name data source and their shared test fixtures. Both packages compiled, all five acceptance scenarios were discoverable, and offline checks confirmed one registration per surface and preserved name, endpoint and import ID validation.

**Goal:** A contributor can ask, “Move this existing resource to the new package layout,” and the [implementation skill](../../.github/skills/resource-implementation/SKILL.md) makes the change in the provider checkout. Apply `IMPL-WF-001A` and `IMPL-WF-001B` from the [implementation contract](../../.github/instructions/implementation-compliance-contract.instructions.md): preserve the resource's SDK model unless conversion is explicitly requested. Routine field maintenance is not permission to move a resource.

**Independent review trials:** A1 accepted the unaltered move with no issues or observations. B1 reviewed a copy missing the outbound endpoint ID validator and reported that loss of plan-time validation as its only blocking issue. Neither review objected to the package layout. The local lint driver was unavailable and live Azure tests were not run. The companion guide audit resumed after batch 22 at 56 of 119 corrections closed; the trial itself closed no additional rows.

**Acceptance criteria for repeating the trial:**

- Start with a known flat typed resource in a disposable provider checkout. Give the AI the contributor request and the resource name, not a prepared patch or file-by-file instructions. Retain the starting revision and the diff the AI produces.
- Verify that the service registers the same Terraform resource type exactly once from its new package. Compare the schema and validators, import and identity behavior, lifecycle methods, existing companions, and test coverage against the starting revision using the [migration walkthrough][migration-package-move]. The move alone must not change user configuration or persisted state, introduce a state upgrader, or migrate unrelated resources.
- Build the affected packages and run focused tests on the generated result. Record the commands, outcomes, and any tests not run. Documentation checks, a historical upstream migration, or a proposed implementation plan are not substitutes for this authoring run.
- Exercise the reviewer separately: a behavior-preserving move should produce no layout-related finding. In a copy of that diff, remove a validator with no equivalent check; the review should identify the newly accepted invalid input, not object to the file split.

## No-Regression Migration Sequence

### Step 1: Preserve entrypoints

- Keep all four command names available without requiring an extra invocation or a legacy prompt file.

### Step 2: Preserve contracts

- Leave normative rules in contract files.
- Do not move compliance-critical text into skills unless the contract still remains authoritative.

### Step 3: Extract workflow logic only where a receiving skill already exists

- `implementation-guide` -> `resource-implementation`
- `testing-guidelines` -> `acceptance-testing`
- `documentation-guidelines` -> `docs-writer`

### Step 4: Prove parity before consolidating commands

- Do not consolidate review commands until regression coverage proves equivalence.
- If a simpler entry point is added later, preserve the current slash commands until maintainers intentionally retire them.

## Suggested First Runtime Migration Candidates

These are the lowest-risk runtime modernization targets after the current architecture and inventory docs:

- `testing-guidelines.instructions.md`
	- clear overlap with an existing workflow skill
	- lower user-facing risk than changing review entry-point skills

- `documentation-guidelines.instructions.md`
	- clear overlap with an existing workflow skill
	- `docs-writer` owns authoring and `aztf-code-review-docs` owns the explicit audit

- `implementation-guide.instructions.md`
	- highest value, but also highest runtime sensitivity
	- should be done only after the repository is comfortable with the extraction pattern from testing/docs

## Deferred Items

- Review command consolidation
- New review agent or single review entrypoint
- Standalone troubleshooting skill
- Provider-guidelines merge or retirement
- Broad style-only cleanup across all companion guides

These should wait until at least one runtime extraction has been completed without regressions.

<!-- Cross-Document Section Anchors -->

[migration-package-move]: ../../.github/instructions/migration-guide.instructions.md#migration-package-move

<!-- External Sources and Examples -->

[flat-provider-baseline]: https://github.com/hashicorp/terraform-provider-azurerm/commit/2d17425cbcff095afc6e9151b1f69e751c78cb8e
