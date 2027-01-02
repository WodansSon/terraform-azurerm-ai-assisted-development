# AI Customization Architecture Standard

This document defines how this repository should structure GitHub Copilot and VS Code AI customizations going forward.

Purpose:

- preserve supported functionality and determinism while modernizing the customization system
- reflect the repository's current contract-first runtime layout more accurately
- align the repository to current first-party GitHub Copilot and VS Code customization guidance
- reduce user friction from too many entrypoints without hiding important behavior in fragile instruction text
- give maintainers a regression-safe migration path for existing instructions, skills, and review workflows
- keep runtime payload boundaries, repo-only maintainer assets, and executable validation surfaces explicit

This is a repo-only maintainer document. It is not runtime payload and must not be added to `installer/file-manifest.config`.

Use the [maintainer guardrails](../../AGENTS.md) for agreed design constraints and the [alignment checklist](AI_TOOLKIT_ALIGNMENT_CHECKLIST.md) for verification. The [migration inventory](AI_CUSTOMIZATION_MIGRATION_INVENTORY.md) records earlier proposals and trials, not approval to implement them.

## First-Party Basis

This standard is based on the current first-party guidance from:

- VS Code custom instructions guidance
- VS Code agent skills guidance
- GitHub Copilot repository custom instructions guidance

Key takeaways from that guidance:

- keep always-on instructions concise and focused
- use file-scoped instructions for targeted rules, not for all workflow logic
- use explicitly invoked skills for the toolkit's slash commands
- use skills for reusable multi-step capabilities that the model can load when relevant
- use agents when the user needs a simpler entrypoint for a specialized domain
- use executable tooling for enforcement instead of endlessly expanding prose instructions

## Design Goals

- Complement human judgment by tracing the effects of a change across callers, dependencies and resource lifecycles. Keep findings attributable to the reviewed change while allowing [supporting evidence beyond the diff][how-review-coverage-works].
- **Preserve supported behavior during modernization.** The [maintainer-designated toolkit baseline][toolkit-baseline] is for toolkit maintenance only. For the same inputs, use the baseline to identify the intended outcome and current AzureRM provider standards to determine how to implement it. If the baseline is unclear, ask the maintainer before comparing behavior. Preserve intentional design decisions unless a change is explicitly justified and approved. Distinguish approved changes from regressions.
- No reduction in determinism for rule-heavy workflows.
- No increase in required user steps for common workflows.
- No silent movement of normative rules out of contract files.
- Preserve slash commands until replacement behavior is validated.

<a name="toolkit-direction"></a>

## Current Architectural Direction

The repository is already operating in a contract-first architecture.

The current direction is:

- give each enforceable decision and its stable rule ID one owning contract; state the condition, required action and narrow exceptions in its inline or indexed rule
- keep slash-command names stable and separate entry-point orchestration from the contracts and skills it invokes
- keep routing files short and deterministic so they point the model at the right contract and skill without becoming a second guide layer
- illustrate each prescribed path in a companion guide or link to its worked example; do not let examples or skill checklists introduce competing requirements
- treat `installer/file-manifest.config` as the source of truth for shipped runtime payload
- treat validators, drift checks, and the regression harness as first-class parts of the architecture rather than optional maintenance extras
- keep repo-only maintainer docs aligned with the shipped contracts and skills
- use plain text for AI guidance, headings, navigation, anchors and examples. Reserve emojis for literal review and migration output in presentation contracts and the approved pirate hard stops.

### Pirate hard stops

The local review, committed review, managed resource migration and PR drafting entry points own their exact pirate messages. The applicable contract determines when to stop. Changing the wording does not change the trigger, recovery procedure or footer rules.

- Frame each message with `☠️` at both ends. Write the complete literal in the entry point; never ask the model to improvise.
- Give new messages distinct openings and nautical imagery tied to the failure. Preserve existing approved lines unless their replacement is explicitly agreed.
- Keep the diagnosis and next action clear. Preserve exact commands, paths and refs. Humor must not obscure what went wrong or suggest an unsafe action.
- Keep pirate language out of successful output, including suggested titles, template annotations and verification footers. Test each stop separately from success.

<a name="guidance-selection"></a>

### Select guidance by context

**Shared describes reuse. Universal means a mandatory read in every participating authoring and review workflow.** Neither the number of consumers nor the file layout determines when to load a rule. Keep one owner for each decision. Skills follow the same selection procedure rather than maintaining separate lists of requirements.

- **Activate the workflow first.** The request and edit targets select the workflow. Its preflight explicitly loads universal guidance before selecting contextual rules. Do not inject that guidance into unrelated conversations or rely on automatic discovery. A requirement common only to reviews belongs in review preflight.
- **Select by evidence.** Read each applicable contract and evaluate every entry in its index. Select shared rules by the affected behavior and specialized rules by surface, SDK and operation. Include required dependencies and missing artifacts, not just text in the diff. If applicability is uncertain, read the rule to resolve it.
- **Verify before use.** Follow the [complete-read standard][guidance-loading], including for selected rule files. Reuse verified reads within the run. When new evidence reveals another caller, surface or obligation, complete the additional preflight before continuing that work.
- **Separate compliance from explanation.** Apply every selected requirement and gather the evidence it requires. A rule does not automatically select its worked example. Consult the companion when clarification is needed. An example cannot replace missing evidence.

For example, always check copyright applicability for each in-scope file against the target revision. Only covered files require a header. A test-only addition needs that check without starting resource implementation. A refresh switched to an unchanged cache also needs the freshness rule, even though the cache itself did not change.

This is the target for contract-driven progressive disclosure. Preserve existing mandatory reads until the replacement has been approved and verified for the affected workflow.

### Implementation and review routing target

This is the agreed design, not a claim that the shipped workflows already implement it. The implementation router and review coordinator use the same classification rules. The router below represents that shared decision, not another command or agent.

```text
Deterministic Router
    ├─ Shared guidance
    │   ├─ Universal requirements
    │   ├─ Schema requirements (when applicable)
    │   │   ├─ Common schema decisions
    │   │   └─ Field-specific constraints
    │   ├─ Managed resource requirements (affected operations only)
    │   │   ├─ Lifecycle obligations
    │   │   └─ Resource ownership and relationships
    │   └─ Azure operation requirements (select as applicable)
    │       ├─ API selection and upgrades
    │       ├─ SDK eligibility
    │       ├─ Configured clients and dependencies
    │       ├─ Request completion, polling and readiness
    │       ├─ Lookup freshness and caching
    │       ├─ Pagination and result completeness
    │       └─ Operation ordering, concurrency and batching
    └─ Guidance for each affected surface
        ├─ Untyped: packaged managed resource or data source
        ├─ Typed: packaged managed resource or data source
        └─ Framework: applicable specialized surface
```

Resolve each Terraform kind and name separately. Distinguish new work from maintenance using the requested change and available registration evidence. Follow factories and receivers to identify the SDK and check package eligibility independently. A service-root registration is valid wiring, not proof of a flat implementation.

| Guidance | Responsibility |
| --- | --- |
| Universal shared | Classification, evidence standards and provider requirements common to all surfaces. |
| Shared schema | Check requiredness, defaults, `Optional` + `Computed` eligibility, compatibility, variant differences and capability constraints. Select additional checks by the affected field's behavior. |
| Shared managed resource | Select lifecycle obligations common to both SDKs for the affected operations. For relationships, identify which resource owns each change and how Terraform orders creation and destruction. |
| Shared Azure operation | For each affected operation, including through shared clients or dependencies, check API version, Azure SDK eligibility and client configuration independently of the Terraform SDK. Distinguish request retries, completion of an accepted operation and any additional service readiness checks. |
| Untyped | Maintain packaged Plugin SDK implementations without converting them. Select managed resource and data source guidance independently. |
| Typed | Use the AzureRM Typed SDK for new ordinary managed resources and data sources in dedicated packages, existing typed implementations and typed migration destinations. Select managed resource and data source guidance independently. |
| Framework | Select only the applicable List, ephemeral resource, Action or provider-defined function guidance. A List does not select its managed parent's SDK. Empty registration hooks do not enable ordinary Framework implementations. |

Select shared guidance by task. A lookup that calls Azure needs the applicable client checks, not managed lifecycle rules. A pure provider-defined function needs neither. Load upgrade guidance when a change needs a newer API version and exception guidance when it introduces a preview API dependency or changes an exception. A documentation correction alone triggers neither procedure.

In authoring and both review modes, select the applicable constraints and examples for compliance controls and results, encryption and TLS, network inputs, data placement or paths. Follow the field to its consumer even when only a helper changes. For example, a delivery URL and an application identifier can accept different schemes in the same block. Neither requires unrelated data placement guidance.

Keep managed lifecycle decisions with the operation. Create distinguishes omitted inputs from meaningful zero values. Planning and Update distinguish retention, explicit clearing and promised resets. Read and import reconstruct effective values according to field and key ownership.

Share checks for deadline and cancellation propagation. Keep timeout selection and lifecycle handoffs with the affected SDK and operation. An untyped Create needs shared import protection and the untyped Read handoff, not typed wrapper guidance. A Framework Action that polls Azure needs the shared completion checks, not managed resource lifecycle rules.

Check the caller and poller together, including terminal errors. SDK completion alone does not make a service readiness check redundant. Use `custom-poller-migration` only when replacing legacy polling logic, not when reviewing or moving an existing wait.

Select operation guidance and its examples by behavior in authoring and both review modes. A change to lookup reuse needs freshness checks. A pager needs result and error checks through the last required page. Only a Framework List needs the deferred iterator guidance. Neither caching nor pagination implies concurrent work.

Distinguish Terraform's dependency graph from the order of API calls within one operation. Check prerequisites even for sequential calls. Select worker and batch examples only for the corresponding work, and memory tuning examples only when assessing memory use. Competing acceptance tests use testing guidance, not provider worker limits.

For mixed changes, select the required guidance once across all affected callers. If a changed mapping serves both a managed Read and a data source lookup, check both without pulling in unrelated Create rules. Include applicable testing and documentation obligations even when those files did not change.

There is no ordinary flat-layout path. Stop authoring for that target. Both reviews report a newly introduced flat implementation as a blocking layout Issue regardless of PR age, independently of SDK choice. This is toolkit policy, not a claim about CI. Inspect historical code as evidence, continue supported work and disclose coverage limits. Missing evidence is not proof of a violation.

### Review responsibilities

Local and committed reviews differ in how they establish the change set, not in which rules apply. The target sequence separates readiness from completion:

- the coordinator identifies affected surfaces and schedules required checks before inspection
- the primary reviewer examines the evidence and links findings as they are discovered; the coordinator verifies coverage and linkage before findings can freeze
- an unperformed check remains outstanding; a fact still unknown after inspection is an evidence limitation, not an automatic finding or a reason to skip unrelated checks
- moderator contract plus skill own final visible finding selection and placement for `ISSUES` and `OBSERVATIONS`
- entry-point skills own orchestration and payload transport only
- presentation contract plus skill own final markdown rendering only
- neither the entry-point skills nor the renderer may change finding selection, placement, or presentation details frozen by the moderator

Standalone documentation review has a different handoff. `aztf-code-review-docs` audits the active page, validates and freezes its own findings and invokes `docs-review-presentation` once. The presenter formats the nine-section report, including the conditional patch question, without running a second audit or adding a footer. Local and committed reviews of documentation keep their generic review presenter.

### Managed resource migration target

Only an explicit `/aztf-migrate` request starts this workflow. An eligibility-only request stops at classification. Dependencies run in one direction:

```text
Migration Skill
    ├─ Migration Contract
    ├─ Migration Companion Guide
    ├─ Universal Shared Guidance
    ├─ Applicable Shared Schema Guidance
    ├─ Applicable Shared Managed Resource Guidance
    ├─ Applicable Shared Azure Operation Guidance
    └─ Applicable Destination Guidance
```

The migration contract owns eligibility and procedure. Its companion owns the historical layout examples. Consult source-specific guidance only as needed to establish parity. Keep the temporary paths removable without changing ordinary authoring or review.

| Source | Destination | Scope |
| --- | --- | --- |
| Packaged untyped | Packaged typed | Explicit SDK conversion in place. |
| Flat untyped | Packaged untyped | Eligible historical contribution only. |
| Flat typed | Packaged typed | Eligible historical contribution only. |

For a layout-only request, establish that both the PR and its flat implementation predate the affected service's move. Do not assume eligibility from PR age alone, combine the move with SDK conversion or waive the typed requirement for a new Terraform type. Do not enable speculative Framework conversions.

Ordinary authoring and review do not load the migration procedure. Reviews check the resulting implementation and preserved behavior. They recommend `/aztf-migrate` for verified flat managed resources only, without deciding eligibility or running the command. State upgrades and client compatibility checks do not start a managed resource migration.

For execution, `resource-migration` stays in charge across Go, test and documentation edits. Specialists return evidence to the executor rather than starting another authoring workflow or appending footers. The entry point appends one verification footer for the executor and specialists actually used, outside the rendered body. The exact pirate no-op remains unchanged.

The executor retains complete comparisons and checks, including List and Resource Identity. It freezes the actual changes, exceptions, finding cards, supported corrections and outcome. `migration-presentation` uses the review visual hierarchy without running a review. It shows changed properties, groups exceptions by priority and distinguishes capability status from optional work.

<a name="upstream-authority"></a>

### Upstream requirements and toolkit examples

HashiCorp's contributing guides and provider configuration are sources for AzureRM requirements. In this toolkit, put the rules Copilot must apply in a contract, and use companion instructions to show what satisfying those rules looks like. A requirement is not optional because its upstream source is called a "guide," and a toolkit example does not create a requirement by itself.

For a `Local safeguard`, explain the technical reason for the toolkit's choice and support it with verified AzureRM implementations where possible. An existing implementation shows precedent. It does not by itself prove correctness or make the choice a HashiCorp requirement.

<a name="markdown-links"></a>

### Choosing a Markdown link style

Keep the raw Markdown easy to read. In `the [vendored SDK transport][sdk-transport] uses a numeric delay`, the reader can follow the sentence without skipping over a commit hash and a vendor path.

- Use [stable rule links][rule-links] for contract rules. Use reference-style links for GitHub source files, commit-pinned examples, long external URLs and repeated external destinations. Reuse one definition even when the visible link text differs.
- Apply the same link style to evidence. Cite the source in each rule's evidence bullet, for example `[TeamCity][teamcity-project]`. The [upstream drift checker](../../tools/check-upstream-contributor-drift.ps1) resolves references in that file and credits each citing rule, not the definition table.
- Use [stable section links][section-links] for local Markdown headings, including navigation within the same file. Keep short file paths without fragments and short one-off external URLs inline.
- Keep examples and [Markdown copied outside its source file][copied-links] self-contained. A reference definition at the bottom of a guide does not travel with a copied excerpt.

Use descriptive lowercase labels with hyphens for external links. For contributor topics, use the filename without `.md` as the label. At the end of each file, sort definitions alphabetically by label within the following groups, in order. Preserve visible text, the intended section, and all external destinations including commit pins and fragments.

| Group | What the links identify | Source comment |
| --- | --- | --- |
| Rule IDs | The contract that owns an enforceable rule | `<!-- Contract Rule References -->` |
| Internal sections | An anchor in the same document (`#section`) | `<!-- Internal Section Anchors -->` |
| Cross-document sections | An anchor in another local Markdown document (`guide.md#section`) | `<!-- Cross-Document Section Anchors -->` |
| External sources | Upstream requirements, provider and SDK implementations, and other evidence | `<!-- External Sources and Examples -->` |

In all maintained Markdown, including instructions, skills and ordinary documentation, put the exact comment on its own line before each populated group, even for a single definition. Leave a blank line above and below the comment. Omit empty groups and keep the EOF marker last where required. Rule IDs stay in the first group regardless of their destination. Markdown hides reference definitions in previews, so use comments rather than visible headings that would appear empty.

The [contract validator](../../tools/validate-contracts.ps1) checks these groups in source order. It reports missing or duplicate anchors, incorrect section targets, and misplaced, duplicate, or unused definitions without rewriting the file. Examples in code blocks and inline code do not define or use references.

<a name="section-links"></a>

#### Stable section links

Give each linked section a short, permanent lowercase kebab-case ID. Put a named anchor immediately before the heading in the destination file. Keep the ID when renaming or numbering the heading. For example:

```markdown
<a name="docs-writer-preflight"></a>

## Preflight checklist (hard stop; do not proceed on partial reads)
```

Use the ID as the reference label. For a shortcut such as `[docs-writer preflight]`, spaces in the label correspond to hyphens in the ID. Reuse the same definition for different visible text, for example `[writer checks][docs-writer preflight]`. In the documentation routing file the definition is:

```markdown
[docs-writer preflight]: ../skills/docs-writer/SKILL.md#docs-writer-preflight
```

Within the destination file itself, use just `#docs-writer-preflight` as the destination. If the section moves to another file, move its anchor and update each referring file's definition. Do not substitute a title-derived fragment or create a second ID for a contract rule.

## Layer Responsibilities

### `.github/copilot-instructions.md`

Use this file for stable, repo-wide guidance that should apply across most tasks.

Keep it focused on:

- repository purpose and layout
- critical build, test, and validation entrypoints
- high-level architecture facts
- global safety or workflow constraints
- cross-cutting conventions that truly apply everywhere

Do not use it for:

- detailed file-type-specific rules
- long step-by-step task workflows
- duplicated contract logic
- specialized implementation playbooks

<a name="contract-layout"></a>

### `.github/contracts/<family>.md`

Use one plain Markdown file per contract family, directly under `.github/contracts/`. Keep the lowercase, hyphenated family name, for example `implementation.md` or `documentation-shared.md`. Preserve the published EOF marker, including abbreviations, rather than deriving a new one from the shorter filename.

The task selects the applicable contracts. Opening a file as evidence does not start another workflow. Keep automatic routing lightweight and have consumers [read and verify][guidance-loading] each applicable contract explicitly. Contracts have no `applyTo`. The installer replaces the old instruction files rather than maintaining a second copy.

#### Contract files

Use contracts as the normative source for exact compliance requirements.

Contract files must contain:

- stable rule IDs
- explicit precedence
- evidence expectations
- consumer definitions
- conflict resolution

Contracts are the highest-authority repository layer for their domain.

<a name="rule-links"></a>

#### Stable rule links

Link every actionable reference in guidance, including repeated uses and table cells. Link a numbered rule to its owner, a family to each governing section, a worked example to its named section and a skill to its own `SKILL.md`. Reserve whole-guide links for catalogs. Keep machine-readable inventories, copyable commands and exact output literal. Navigation does not select guidance, invoke a skill or replace a preflight.

Link to a rule by its ID, not by its title. A title edit should not break navigation from every guide that cites the rule. Put the lowercase ID in a named anchor immediately above the owning contract's heading, including any letter suffix:

```markdown
<a name="impl-wf-001b"></a>

### IMPL-WF-001B: Select resource and data source packages independently of the SDK
```

Use a short reference such as `[IMPL-WF-001B]` or `[package layout][IMPL-WF-001B]` in the prose. Define it once at the end of that file, before its EOF marker if present. For example, in the global Copilot instructions:

```markdown
[IMPL-WF-001B]: ./rules/implementation/IMPL-WF-001B.md#impl-wf-001b
```

Markdown definitions are local to a file. This small amount of repetition keeps links usable offline without a custom resolver. The [contract validator](../../tools/validate-contracts.ps1) checks inline headings and indexed rule files. For an indexed rule, link directly to the file containing the heading, not to the index. If a rule moves, move its anchor with it and update one definition per referring file. Keep literal IDs in copyable examples and output formats unchanged. A link aids navigation; it does not satisfy a required read.

<a name="workflow-scope"></a>

#### Select workflow contracts explicitly

Leaving a file inside instruction discovery without `applyTo` can make it part of every conversation. In a comparison across 30 fresh VS Code Copilot SDK Chat sessions, even a simple arithmetic question received all nine unscoped review and PR drafting contracts in full. Chat listed the 21 scoped instructions for discovery without including their full text.

The [linter contract](../../.github/contracts/review-linter.md), for example, names both review entry points as consumers. Each reads it directly. A Go path alone cannot distinguish SDKs or operations. Check automatic selection and mandatory reads together when changing a workflow.

Scoping those nine headers in the experiment reduced the arithmetic question's initial input from 77,007 to 31,757 tokens (58.8%). Moving all non-routing guidance out of discovery saved only another 2,244 tokens. The trade-off was extra reads during review setup: the first review preflight step took six model calls instead of three. These are measurements from the tested host, not a guarantee for other clients or full reviews. When revisiting targeting, compare both initial context and total input across calls, and check the resulting decisions.

<a name="guidance-loading"></a>

#### Complete reads of selected guidance

The workflow selects the toolkit guidance it needs. Read every required contract, rule file, skill and selected companion in full and verify its file-specific EOF comment before use. Do not expand a guide's links into a mandatory reading list. Reuse verified reads within the same run, never a search hit, an isolated final line, or an earlier run's summary. Stop if a required file cannot be read or verified.

The toolkit's `AGENTS.md` belongs only to this source checkout. Exclude it from every manifest section, including retired files. Installation, upgrades and removal must leave the target repository's own `AGENTS.md` untouched. Follow that checkout's instructions on their own terms; never require toolkit markers on provider-owned files. Routing pointers do not need to load contracts on behalf of the skills they invoke.

See the [alignment checklist][checklist-contracts] for the validated marker and consumer formats.

### `.github/instructions/*.instructions.md`

Use `applyTo` only on routing instructions to select the skills for matching work. The JSON handoff schemas remain in the same directory as the routers.

Routing files should be short and deterministic.
They should not become a second implementation guide.

Test edits use the test router even though the Go selector also matches. Route unit and acceptance work independently to `unit-testing` and `acceptance-testing`. Route direct AzureRM HCL changelog work to `provider-changelog`. The selected specialists own contract preflight. Opening a file for evidence does not start authoring.

### `.github/companions/<domain>/*.md`

Use companion guides for:

- worked examples
- pattern explanations
- heuristics
- migration notes
- illustrative templates

Companion guides must not become the primary home for:

- normative compliance rules that belong in contracts
- large user-facing workflow entrypoints
- guidance that should instead live in a skill

<a name="rule-grouping"></a>

### Grouping rules during extraction

Group rules by how workflows use them, not by their ID prefix. Before extracting a family, check the owning contract and its consumers.

- If a contract or workflow requires the entire family together, as in `Apply every RULE-AREA-* check`, default to one file. The same applies when the rules must be evaluated together to make one decision.
- Keep independently applicable rules in separate files. `Apply the relevant RULE-AREA-* checks` selects by condition. A wildcard used for navigation alone does not require a group.
- Never group rules across contracts. Preserve each rule's ID, anchor, and applicability regardless of file layout. Reading a grouped file does not make every rule in it applicable.

### `.github/rules/documentation/*.md`

The shared, resource and function documentation contracts retain their scope, precedence, consumers and evidence hierarchy. Their categories index individual rules by ID and applicability. Each linked file belongs to exactly one contract and stays outside automatic instruction discovery.

Group `ATTR`, `DEPR`, `FUNC`, `IMP`, `SHAPE`, `STRUCT` and `TIMEOUT` by family, for example [DOCS-DEPR.md](../../.github/rules/documentation/DOCS-DEPR.md). Keep other rules in individual files, including `ARG`, `EX` and families spanning contracts. Preserve each rule's anchor, heading, decision, exceptions, evidence and example links. Read a selected file once, verify its filename-based EOF marker and apply only the relevant IDs.

In documentation indexes, rules and companions, link each numbered ID to its exact rule anchor, even in a grouped file. Only the leading ID in a descriptive index entry declares ownership. For a family such as `DOCS-DEPR-*`, link to the named section of the owning index, never a wildcard path. If the family spans sections, link each one in the same paragraph, as in the [variant example][docs-variants]. Use the same links for documentation checks in consuming skills. These links help select applicable rules; they do not require reading the entire family.

Writers and reviewers read each applicable index in full and select rules under the [shared contract](../../.github/contracts/documentation-shared.md). Check expected content as well as present content. An applicable rule requires a complete read; a related link alone does not make a rule applicable. An unreadable required rule fails the owning contract's preflight.

### `.github/rules/implementation/*.md`

The [implementation index](../../.github/contracts/implementation.md) owns one independently selectable file per ID. Use the same descriptive entries, exact links and complete-read checks as documentation. Independent storage does not remove joint requirements, such as identity, List applicability and documentation for a new managed resource.

File authoring and review preflights select [IMPL-CODE-003] directly. The [file header router](../../.github/instructions/ai-skill-routing-file-headers.instructions.md) covers otherwise unmatched edits, not evidence reads. The check does not require the entire implementation index or invoke a specialist.

### `.github/rules/testing/*.md`

The [testing index](../../.github/contracts/testing.md) also owns one file per ID. Link a family to each section listing its members and each numbered rule directly to its file and anchor. Select by behavior, including omitted coverage and setup-only changes. Preserve conditional dependencies: a pinned migration needs both historical state and regression runner checks, but a rolling comparison alone does not need the migration rule.

### Review and migration rule files

The [shared review index](../../.github/contracts/code-review.md), the `review-*` contracts and the [migration index](../../.github/contracts/resource-migration.md) own files under `.github/rules/<contract-name>/`. Use one descriptive entry per indexed ID, including each member of a group. Keep shared citation verification separate from Git-only evidence rules.

Both Git reviews verify prerequisites before collection and select further checks as scope, callers and role inputs become known. The [presentation contract](../../.github/contracts/review-presentation.md) keeps the full template inline and indexes only conditional card formats and mappings. The migration executor starts with classification and selects execution rules only on authorized continuation. Reading the grouped baseline and report rules does not change their order. Keep PR drafting, provider changelog, standalone documentation presentation and migration presentation rules inline.

### Selecting companion examples

Documentation already uses [contextual selection][guidance-selection] for examples. The file being edited selects the writer; the content determines which contracts apply. Other domains retain their existing selection rules, including the mandatory guides in both code reviews and managed resource migration. Moving a guide outside automatic discovery does not make a required read optional.

- Optimize for the smallest complete and independently useful unit of knowledge, not the smallest possible file. Keep related examples together when the comparison teaches one decision. Link directly from each rule to the relevant worked path and reuse it across writers and reviews.
- Read and verify every applicable contract and investigate the checkout even when no example is needed. For instance, trace the registered importer to establish the accepted CLI input. Open the import companion only if the mapping needs clarification.
- Store focused examples as ordinary Markdown outside instruction discovery, without `applyTo`. Declare them in the owning contract. Give each a backlink, stable section anchors and a unique EOF marker. An inventory is not a reading list.
- Apply the [complete-read standard][guidance-loading] to each example selected for clarification, even mid-task. Follow another link only if it resolves a remaining question. A missing selected guide stops the workflow; an unneeded guide is not a runtime prerequisite. Validate the complete inventory before distribution.

### `.github/skills/*/SKILL.md`

Use skills for reusable, multi-step capabilities. Apply the [skill structure and instruction protection standard][skill-structure] to shipped and repo-only skills. Keep the applicable protections in each skill so the installed workflow never depends on maintainer instructions.

Skills are the preferred home for:

- implementation workflows
- review workflows
- testing workflows
- migration playbooks
- procedures that benefit from examples, scripts, or supporting resources

Skills should be used when the AI should be able to load the workflow automatically based on relevance.

Preferred skill pattern:

- user-facing entrypoints remain minimal
- workflow complexity lives in skills
- routing files point the AI at the right skill(s)
- prefix user-facing skill names and directories with `aztf-`; reserve `aztf-maintainer-` for repo-only commands
- keep automatic contributor specialists and internal workflow stages unprefixed and out of the slash menu with `user-invocable: false`

### Explicit slash commands

For explicit-only workflows, ship `.github/skills/aztf-<command>/SKILL.md` with `name` matching the directory and `disable-model-invocation: true`. The entry-point skill owns the slash command. Former prompt files appear in `RETIRED_PROMPT_FILES` only for upgrade cleanup. Keep automatic invocation enabled for the unprefixed skills and the two repo-only maintainer commands.

Use **slash command** for what the user types, **entry-point skill** for the skill that orchestrates the workflow, and **routed skill** for a skill it invokes.

### Custom agents

Use custom agents when the user needs a simpler entrypoint for a domain with many internal steps.

Good candidates:

- review workflows
- maintainer toolkit workflows
- specialized provider-maintenance domains

Agents are a user-experience simplifier, not a replacement for contracts.

### Scripts, hooks, MCP, and validators

If a rule should be enforced, detected, or validated mechanically, prefer tooling over prose.

Use tooling for:

- drift detection
- contract validation
- changelog validation
- regression harness checks
- installer payload verification

Use prose only for the parts that cannot be enforced mechanically.

Use these validators and benchmarks to check that simplifying skills and companion guides preserves deterministic behavior.

## Current Repository Classification

### Runtime payload boundary

**The installed toolkit must be self-contained.** Before shipping, put each approved requirement in its owning runtime contract and show how to apply it in the shipped companion guidance. In an AzureRM checkout, authoring and review workflows follow the provider's own instructions and apply the installed rules directly. They must not depend on this repository's `AGENTS.md`, maintainer documents or release history, or ask contributors to identify a toolkit baseline.

- `installer/file-manifest.config` is the authoritative shipped-runtime boundary.
- Runtime payload includes `.github/copilot-instructions.md`, manifest-listed files under `.github/instructions/`, `.github/contracts/`, `.github/rules/`, `.github/companions/` and `.github/skills/`, and `.vscode/settings.json`.
- Repo-only docs, validators, regression fixtures and maintainer-only skills stay outside the installed payload. Retired entries are cleanup instructions, not a place to list repo-only files.

### Always-on runtime guidance

- `.github/copilot-instructions.md`
  - role: repository-wide always-on guidance
  - target state: concise, stable, high-signal, non-task-specific

### Normative runtime contracts

- `.github/contracts/code-review.md`
- `.github/contracts/documentation.md`
- `.github/contracts/documentation-shared.md`
- `.github/contracts/function-documentation.md`
- `.github/contracts/docs-review-presentation.md`
- `.github/contracts/implementation.md`
- `.github/contracts/migration-presentation.md`
- `.github/contracts/pr-description.md`
- `.github/contracts/provider-changelog.md`
- `.github/contracts/resource-migration.md`
- `.github/contracts/review-linter.md`
- `.github/contracts/review-architect.md`
- `.github/contracts/review-advocate.md`
- `.github/contracts/review-moderator.md`
- `.github/contracts/review-presentation.md`
- `.github/contracts/review-skeptic.md`
- `.github/contracts/testing.md`

These remain the authoritative rule layers for their domains. Include every indexed [rule file](../../.github/rules/) exactly once in the runtime inventory.

### Structured runtime schemas

- `.github/instructions/docs-review-presentation-input.schema.json`
- `.github/instructions/migration-presentation-input.schema.json`
- `.github/instructions/pr-description-draft.schema.json`
- `.github/instructions/review-coverage-matrix.schema.json`
- `.github/instructions/review-presentation-input.schema.json`
- `.github/instructions/review-workflow-handoff.schema.json`

Schemas own transport shape only. They must not introduce policy defaults that compete with the normative contracts.

### Runtime routing files

- `.github/instructions/ai-skill-routing-resource-implementation.instructions.md`
- `.github/instructions/ai-skill-routing-docs.instructions.md`
- `.github/instructions/ai-skill-routing-provider-changelog.instructions.md`
- `.github/instructions/ai-skill-routing-tests.instructions.md`

These should stay short and focused on deterministic routing.

### Runtime companion guides

- `.github/companions/pr-description/pr-description.md` for clarification within explicit PR drafting only
- `.github/companions/provider-changelog/provider-changelog.md`
- [Implementation topics](../../.github/companions/implementation/) declared in the [implementation index](../../.github/contracts/implementation.md)
- [Testing topics](../../.github/companions/testing/) declared in the [testing index](../../.github/contracts/testing.md)
- `.github/companions/resource-migration/resource-migration.md`

For implementation and testing, explicit requirements such as migration preflight and SDK-change review still apply. Otherwise select examples from the applicable rules only for clarification. Separate topics that can be used independently, but keep a worked sequence and its counterexamples together. Do not recursively load the inventory or use an example instead of checkout evidence.

On-demand documentation examples:

- `.github/companions/documentation/shared/dependencies.md`
- `.github/companions/documentation/shared/evidence-review.md`
- `.github/companions/documentation/shared/notes.md`
- `.github/companions/documentation/shared/prose-format.md`
- `.github/companions/documentation/behavior.md`
- `.github/companions/documentation/ephemeral.md`
- `.github/companions/documentation/fields.md`
- `.github/companions/documentation/functions.md`
- `.github/companions/documentation/import.md`
- `.github/companions/documentation/list.md`
- `.github/companions/documentation/lookup.md`
- `.github/companions/documentation/resource.md`
- `.github/companions/documentation/secrets.md`
- `.github/companions/documentation/timeouts.md`
- `.github/companions/documentation/upgrades.md`

Target state for these files:

- smaller and more focused
- less decorative framing
- less duplicated workflow logic
- more explicit separation between examples, heuristics, and normative rules

### Explicit entry-point skills

- `.github/skills/aztf-code-review-local-changes/SKILL.md`
- `.github/skills/aztf-code-review-committed-changes/SKILL.md`
- `.github/skills/aztf-code-review-docs/SKILL.md`
- `.github/skills/aztf-draft-pr-description/SKILL.md`
- `.github/skills/aztf-migrate/SKILL.md`

Current classification:

- explicit user-facing review entrypoints
- one explicit user-facing PR authoring entrypoint
- one explicit managed resource migration entry point with a read-only eligibility check
- compatibility-sensitive
- should not be removed early in the migration

Near-term target state:

- keep these slash commands working
- move reusable review logic behind them into contracts and skills where practical
- keep shrinking duplicated execution prose when the contract already defines the behavior
- add explicitly invoked skills only when they represent a distinct user task

### Runtime skills

- `.github/skills/resource-implementation/SKILL.md`
- `.github/skills/custom-poller-migration/SKILL.md`
- `.github/skills/acceptance-testing/SKILL.md`
- `.github/skills/unit-testing/SKILL.md`
- `.github/skills/provider-changelog/SKILL.md`
- `.github/skills/docs-writer/SKILL.md`
- `.github/skills/function-docs-writer/SKILL.md`
- `.github/skills/docs-review-presentation/SKILL.md`
- `.github/skills/migration-presentation/SKILL.md`
- `.github/skills/pr-description/SKILL.md`
- `.github/skills/resource-migration/SKILL.md`
- `.github/skills/review-coordinator/SKILL.md`
- `.github/skills/review-reviewer/SKILL.md`
- `.github/skills/review-architect/SKILL.md`
- `.github/skills/review-advocate/SKILL.md`
- `.github/skills/review-moderator/SKILL.md`
- `.github/skills/review-presentation/SKILL.md`
- `.github/skills/review-skeptic/SKILL.md`

Current classification:

- correct primitive for specialized workflows
- preferred home for additional reusable workflow logic

Current direction for runtime skills:

- keep authoring and migration workflow detail in skills rather than in giant companion guides
- use routing instructions to steer the model into the correct skill deterministically
- preserve the distinction between shipped runtime skills and repo-only maintainer skills

### Repo-only maintainer assets

- `AGENTS.md`
- `docs/maintainers/` for architecture, workflow design, migration planning, regression testing and alignment procedures
- `tools/check-upstream-contributor-drift.ps1`
- `tools/validate-ai-toolkit.ps1`
- `tools/validate-contracts.ps1`
- `tools/LoggyPad.ps1`, `tools/Test-LoggyPad.ps1`, `tools/config/loggypad.json` and `.changelog/*.json`
- `tools/regression/**`
- `tools/config/upstream-contributor.json`
- repo-only maintainer skills and supporting docs

These remain outside the installed payload. User-facing guides, including the [code review rule reference](../CODE_REVIEW_RULES.md), stay directly under `docs/`.

## Review Workflow Position

Adding more review commands risks making the workflow harder to use.

Current review architecture direction:

- keep the three review slash commands as compatibility-sensitive entry-point skills
- keep the primary review pass in the routed `review-reviewer` skill rather than embedding its procedure in each entry-point skill
- keep exact hard-stop text in the entry-point skills where it is user-visible and regression-sensitive
- keep shared successful-review presentation in the render-only skill and its contract rather than duplicating templates in the entry-point skills
- keep PR-scope logic, linter status mapping, and review-rule authority in the contracts
- keep troubleshooting and reference docs aligned with that contract-first review model

Near-term rule:

- do not require users to chain multiple skill invocations to finish one review task
- do not move orchestration out of the entry-point skills into instructions

Preferred future direction:

- consolidate shared review logic into contracts and skills
- keep user-facing review entrypoints minimal
- consider a single review entrypoint only after parity is proven by regression coverage

## Regression-Safe Migration Rules

These rules govern changes to the toolkit itself, not provider resource migrations:

- preserve supported behavior before retiring a runtime file; for an explicitly retired path, verify the agreed stop or diagnostic instead of recreating the path
- keep normative rules in contracts; move each rule with its ID, anchor, evidence and consumer references
- keep existing slash commands usable without requiring additional user steps
- preserve the entry-point skills' exact hard stops
- do not shrink always-on guidance until the missing facts are preserved in a more appropriate layer
- do not assume newer layering automatically improves outcomes; validate it with the repo's harness and maintainer checks

## Migration Phases

### Phase 0: Architecture definition

Purpose:

- define the target structure without changing runtime behavior

Allowed changes:

- repo-only docs
- classification work
- migration guardrails

Forbidden changes:

- skill removal
- runtime manifest changes
- behavior-changing instruction rewrites without parity evidence

### Phase 1: Classification and correctness cleanup

Purpose:

- identify what each runtime file is for
- fix clearly wrong or stale guidance

Allowed changes:

- stale example fixes
- outdated pattern corrections
- routing clarifications

### Phase 2: Move workflow logic to the right layer

Purpose:

- shift specialized procedures out of giant companion guides and into skills where appropriate

Rules:

- keep current user-facing entrypoints stable
- preserve deterministic behavior during the move
- prefer adding internal skill support before simplifying user-facing entrypoints

### Phase 3: Simplify user entrypoints

Purpose:

- reduce user friction only after internal routing and skill behavior are stable

Rules:

- introduce simplified entrypoints only after parity is demonstrated
- keep old entrypoints as compatibility aliases until the regression harness proves the replacement is safe

### Phase 4: Retire redundant surfaces

Purpose:

- remove duplication after parity has been proven

Rules:

- remove only what is demonstrably redundant
- preserve compatibility until maintainers intentionally retire it

## Required Validation Before Completion

### Before implementation

Establish what the current workflow does and compare it with the intended outcome. Record supporting evidence and known failures separately from new regressions. This check does not require a full validation run. Recheck installer payload classification before changing the manifest.

### During implementation

Run focused checks for each change as needed. Ensure the regression harness covers the affected workflow and benchmark changes to skills, reviews or routing against the previous workflow. When upstream alignment is in scope, run `pwsh -NoProfile -File ./tools/check-upstream-contributor-drift.ps1` and assess the results.

For implementation decisions, compare authoring, local review and committed review on equivalent inputs: a compliant case, a violation and a plausible false positive. Distinguish live workflow results from stored expectations and isolated experiments.

For routing changes, compare selected guidance and measured input where available for single and mixed changes, including shared callers. A smaller file or lower initial input alone does not prove lower total context use or preserved coverage.

For review workflow changes specifically:

- preserve current review command behavior until its replacement is validated
- add or update regression cases before retiring or consolidating review commands
- prefer backwards-compatible entrypoint additions over destructive entrypoint replacements

### After implementation

Once the entire batch is ready, run `pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1` as the final check. Report failures and outstanding checks. Do not declare the batch complete until full validation passes.

## Immediate Maintainer Actions

- Use this document as the architecture target before broad instruction-file cleanup.
- Keep fixing obviously stale or incorrect guidance now.
- Do not begin wide cosmetic rewrites until each affected runtime file has been classified under this standard.
- Route specialized work to existing skills unless it represents a distinct user task.
- Prefer contract edits over companion-guide edits when the change is normative.
- Update repo-only architecture and rule-reference docs whenever the contract-first model or payload boundaries materially change.
- Keep the regression harness and one-shot validator in the loop for any customization-layer change that affects skills, routing, contracts, or maintainer workflow.

<!-- Contract Rule References -->

[IMPL-CODE-003]: ../../.github/rules/implementation/IMPL-CODE-003.md#impl-code-003

<!-- Internal Section Anchors -->

[guidance-loading]: #guidance-loading
[guidance-selection]: #guidance-selection
[rule-links]: #rule-links
[section-links]: #section-links

<!-- Cross-Document Section Anchors -->

[checklist-contracts]: AI_TOOLKIT_ALIGNMENT_CHECKLIST.md#checklist-contracts
[copied-links]: ../../CONTRIBUTING.md#copied-links
[docs-variants]: ../../.github/companions/documentation/behavior.md#docs-variants
[how-review-coverage-works]: ../CODE_REVIEW_RULES.md#how-review-coverage-works
[skill-structure]: ../../AGENTS.md#skill-structure
[toolkit-baseline]: ../../AGENTS.md#toolkit-baseline
