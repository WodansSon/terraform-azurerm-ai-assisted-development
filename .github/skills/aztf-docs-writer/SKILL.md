---
name: aztf-docs-writer
description: Write or update terraform-provider-azurerm reference pages and versioned upgrade guide entries, including deprecations, field renames, documentation lint fixes, and argument or attribute descriptions.
---
# aztf-docs-writer (AzureRM Provider)

## Canonical sources of truth (contract-driven)

When writing or reviewing docs, use `.github/instructions/documentation-compliance-contract.instructions.md` as the single source of truth for:
- which sources are canonical
- precedence/conflict resolution

Do not duplicate drift-prone canonical-source lists in this skill.

## Mandatory: read the entire skill
Read this skill to EOF and verify `AZTF-DOCS-WRITER-SKILL-EOF` as the final marker. A partial read or incorrect final HTML comment fails preflight.

<a name="docs-writer-preflight"></a>

## Preflight checklist (hard stop; do not proceed on partial reads)

Before you start an audit or edit, you MUST complete this checklist. If you cannot truthfully complete it (for example because the UI only loaded part of this skill), you MUST stop and request the remaining context.

Checklist:
- [ ] I have read `.github/instructions/documentation-compliance-contract.instructions.md` to EOF and verified `DOCS-CONTRACT-EOF` before applying all applicable `DOCS-*` rules.
- [ ] I have read each selected companion to EOF and verified its final marker, including `DOCUMENTATION-GUIDELINES-EOF` for the documentation guide.
- [ ] I have located the example naming and validation rules (`DOCS-EX-007`, `DOCS-EX-015`, `DOCS-EX-016`) and fence rules (`DOCS-EX-001`, `DOCS-EX-002`).

Hard-stop rule:
- If preflight is not complete, do not audit and do not propose edits.
- If preflight is not complete, return EXACTLY the following two lines to the caller (no additional text before or after). When called by `resource-migration`, return them internally so the executor can report the failure:
   - `Preflight complete: no (skill/contract file not fully loaded to EOF; load missing context, then re-run /aztf-docs-writer)`
   - `Skill used: aztf-docs-writer`

No narration rule (mandatory):
- Do not narrate preflight or contract reading progress (for example: "contract is long", "continuing to read", "loading to EOF").
- Either proceed with the requested work (after silently satisfying preflight), or hard-stop with the exact two lines above.

## Scope
Intended for use with the HashiCorp `terraform-provider-azurerm` repository (`website/docs` and `internal/`). Works best with repo search + access to the schema implementation.

Use this skill when working on Terraform AzureRM provider documentation pages under:

- `website/docs/r/*.html.markdown` (resources)
- `website/docs/d/*.html.markdown` (data sources)
- `website/docs/list-resources/*.html.markdown` (list resources)
- `website/docs/ephemeral-resources/*.html.markdown` (ephemeral resources)
- `website/docs/functions/*.html.markdown` (provider-defined functions)
- `internal/provider/function/*/documentation/examples/*.tf` (function examples)
- Versioned upgrade guide entries for resource and data source transitions (`DOCS-DEPR-003`, `DOCS-DEPR-004`). Edit the verified guide in place. Skip reference-page structure, ordering, and scaffolding for the guide itself.

Your goal is to produce docs that match provider conventions and stay consistent with the actual Terraform schema.

## Minimal user input policy
Assume the user request may be minimal (for example: "fix this doc" / "make it compliant" / "follow Hashi standards").

When this skill is invoked, you must still:
- verify schema parity and enforce ordering
- check unconditional and conditional replacement under `DOCS-ARG-003` and `DOCS-ARG-006`
- add missing required notes where the contract permits them (for example resource field notes and example-adjacent notes), and enforce the data source no-field-notes rule
- enforce the list-resource doc-type rules when the page lives under `website/docs/list-resources/`, including the list-resource title/summary shape, `Argument Reference` heading, list query examples, and no-import behavior
- enforce the ephemeral-resource doc-type rules when the page lives under `website/docs/ephemeral-resources/`, including the `Ephemeral:` title, Terraform 1.10 support note, `Argument Reference` heading, `ephemeral` examples, and no-import behavior
- for a function page or example, resolve the registered function and page format under `DOCS-EVID-003` before editing

Do not require the user to explicitly ask for these checks.

## Workflow expectations

Use `.github/instructions/documentation-guidelines.instructions.md` as the companion guide for:

- note-formatting reference
- examples and templates
- AzureRM-specific documentation heuristics

Do not treat the companion guide as a second workflow authority.

Before editing a docs page:

- review the note-formatting guidance in `.github/instructions/documentation-guidelines.instructions.md`
- categorize any note content as informational, warning, or caution before adding or changing note blocks
- use the contract plus this skill as the workflow authority for preflight and compliance behavior

After editing a docs page:

- compare the finished bullets, notes, and HCL against the same public behavior established before editing, including exact keys and any removal or persistence claims
- re-check prose and enum lists for Oxford commas under `DOCS-WORD-005`
- compare the final argument sequence with the verified ID mapping under `DOCS-ARG-002` and `DOCS-ARG-010` ([worked examples][docs-field-order]). Check top-level attributes and each block independently.
- re-check note markers and placement
- re-check the finished example against its page type, including the resource dependency chain or the data source output expression. Verify fences, secrets, values, and key casing against the applicable evidence.
- re-check import ID shape from implementation evidence when the page has an import section

Deterministic audit boundary:

- `.github/skills/aztf-code-review-docs/SKILL.md` remains the explicit deterministic auditor when the user asks for audit-style output or when parity with the dedicated docs auditor is the point of the task
- do not require a separate `/aztf-code-review-docs` invocation when this skill can complete the requested edit directly

## Contract compliance (mandatory; prevents drift)

The shared rules contract `.github/instructions/documentation-compliance-contract.instructions.md` is the hard compliance checklist.

Canonical sources + precedence:
- Follow the contract section "Canonical sources of truth (precedence)".

Writer requirement:
- When writing or fixing docs, ensure the final doc satisfies all applicable `DOCS-...` rules.
- If you cannot fully satisfy the contract (for example missing schema evidence, ambiguous behavior, or missing required doc structure), you must say so and list the failing `DOCS-...` rule IDs with a one-line reason for each.

Evidence hierarchy reminder (mandatory):
- Use the documentation contract's evidence hierarchy and `DOCS-EVID-001` for gaps.
- Do not use Azure docs (or any web source) to infer provider-required arguments, validation rules (`ValidateFunc`), import ID shapes, or example values.

Auditor independence:
- Do not require the `/aztf-code-review-docs` structured output format when operating under this skill.
- This skill may still produce brief audit notes, but contract compliance must be enforced.

## Quick checklist (high-signal; contract-driven)
Use this to avoid missing common compliance breakpoints. The authoritative details live in `.github/instructions/documentation-compliance-contract.instructions.md`.

- Structure + frontmatter: `DOCS-FM-*`, `DOCS-STRUCT-*`
- List-resource doc type rules: list-resource title/summary/sections/intro lines via `DOCS-FM-*`, `DOCS-STRUCT-*`, and `DOCS-FMT-*`
- Ephemeral-resource doc type rules: ephemeral title/summary/support-note/sections via `DOCS-FM-*`, `DOCS-STRUCT-*`, and `DOCS-FMT-*`
- Function introduction and result: `DOCS-FM-010`, `DOCS-STRUCT-008`, `DOCS-ARG-013`
- Arguments parity + ordering + shape: `DOCS-ARG-*`, `DOCS-SHAPE-*` (including bullet split via `DOCS-ARG-011`)
- Bullet split trigger (mandatory; prevents false positives and misses): evaluate concision by content, not sentence count. Keep the field definition and applicable standard `Possible values`, range/constraint, `Defaults to`, and ForceNew sentences in the bullet. In resource docs, split only identified supplemental caveats, setup instructions, rationale, examples, external guidance, conditional requirements, or extended explanation into an inline note per `DOCS-ARG-011` + `DOCS-NOTE-003`; in data source docs, keep the bullet short and field-definitional instead of adding a field-level note.
- List-resource query arguments follow the same concise, field-definitional rule as data source query fields; do not add field-level note blocks.
- Ephemeral-resource and function argument docs follow the same concise, field-definitional rule as data source query fields; do not add field-level note blocks below individual fields.
- Nested block field ordering: `DOCS-SHAPE-006`, `DOCS-ATTR-005`
- ForceNew + wording hygiene: `DOCS-WORD-*` (including enum phrasing + Oxford comma) and `DOCS-ARG-003/006/009`
- Azure object-name wording: keep canonical Azure proper-name capitalization such as `Resource Group` in field prose per `DOCS-WORD-007`
- Notes required/marker correctness + de-dup: `DOCS-NOTE-*`
- Examples (no deletions, resource self-containedness, data source lookup behavior, depends_on rules, ValidateFunc-safe values): `DOCS-EX-*` + `DOCS-EVID-001`
- List-resource query examples: `DOCS-EX-023`
- Ephemeral-resource examples: `DOCS-EX-024`
- Function examples: `DOCS-EX-025`
- Example invariants: `DOCS-EX-004`, `DOCS-EX-018`, `DOCS-EX-019`
- Resource example self-containedness closure: `DOCS-EX-003`, `DOCS-EX-011`, `DOCS-EX-020`
- Data source lookup examples: `DOCS-EX-022`
- Example reference semantics: `DOCS-EX-021`
- Example object names (including lookups and scaffolding): `DOCS-EX-007`, `DOCS-EX-015`, `DOCS-EX-016`
- Import correctness (resources only): `DOCS-IMP-*`
- Timeouts (only if schema defines): `DOCS-TIMEOUT-*`
- Links + language polish: `DOCS-LINK-001`, `DOCS-LANG-001`
- vNext/legacy field handling: `DOCS-DEPR-*`

## Evidence extraction procedures (mandatory; drift prevention)

These procedures exist to keep `/aztf-docs-writer` aligned with `/aztf-code-review-docs` and prevent run-to-run drift.

### Match the documented behavior before drafting

- Apply `DOCS-EVID-002` using [Tracing public behavior][docs-behavior]. Resolve public paths and any release transition before copying keys into prose or HCL.
- For a deprecation or breaking change, identify the affected object, release, and required documentation under `DOCS-DEPR-003`. Check both the current page and the actual guide entry even when only one file was supplied. Update both where needed and authorized. If scope excludes a required edit or evidence is missing, state the outstanding path or evidence and rule rather than claiming completion.
- Follow [the paired example][docs-migrations]. After applying `DOCS-DEPR-001` and `DOCS-DEPR-002`, search the page for stale uses of the old path and verify the replacement in context. Check each migration against `DOCS-DEPR-004` without duplicating entries.
- Check defaults, removal, units, supported choices, and any sensitive or write-only fields under `DOCS-ARG-004`, `DOCS-ARG-005`, and `DOCS-SEC-001`. Follow the relevant mappings for block presence and exported values. Keep implementation details out of the page.

### Provider-defined functions

- Trace `Functions()` to `Metadata`, `Definition`, and `Run` under `DOCS-EVID-003`. Check the [function page and examples][docs-functions] even when the request names only one file.
- Edit the page manually and correct any affected existing `.tf` examples within scope. Identify needed changes outside scope. Do not change the public API to fit stale prose.
- Check the introduction, examples, signature, numbered arguments, and any object `Return Type` under `DOCS-STRUCT-008`, `DOCS-EX-025`, and `DOCS-ARG-013`. Reserve the legacy title, support note, and fences for pre-transition checkouts.

### CustomizeDiff / diff-time constraint extraction (follow the chain)
When auditing or updating docs notes for conditional requirements:
- Search `internal/**` for `CustomizeDiff` for the target resource/data source.
- If `CustomizeDiff` is assigned via a wrapper/shim (for example `pluginsdk.CustomizeDiffShim(...)`, shared helper constructors, or functions returned by other functions), follow the call chain until you reach the function(s) that contain the actual field conditions.
- Extract each condition as a user-facing rule (for example: "`x` is required when `y` is set", "`x` conflicts with `y`", "`x` is only valid when `y` is `A`").
- Evidence requirement (do not skip): record the `internal/**` file path and the function name (or closest identifiable helper function name) that contains the condition.
- Guardrail: if you cannot reach the actual condition logic from available evidence (dynamic/opaque/indirection you cannot resolve), do not guess; state what could not be proven and list the relevant `DOCS-...` rule IDs impacted (see `DOCS-EVID-001`).

### Import ID for a managed resource

Use the [import evidence procedure][docs-import] to identify the CLI input accepted by the registered importer (`DOCS-IMP-001`). If it cannot be proven from the checkout, identify the missing evidence instead of drafting a guessed command (`DOCS-EVID-001`).

### Writing and repairing examples

For new and existing examples:
- Check each block against its own schema. Trace references and Terraform meta-arguments separately under `DOCS-EX-017` and `DOCS-EX-021`.
- For [resource examples][docs-resource-example], resolve the basic scenario through its helpers under `DOCS-EX-003`. Adapt the setup for readers and check every reference after replacing test values and labels.
- For [data source examples][docs-lookup-example], apply `DOCS-EX-022`. Identify the lookup inputs and a safe returned value, then trace the final `output` back to the declared instance. Preserve a valid result instead of replacing it with a preferred attribute.
- Do not delete an `Example*` section or remove a fenced Terraform configuration block as a remediation (see `DOCS-EX-012`).
- If an existing example contains `depends_on = [...]`, preserve it verbatim and add any missing referenced declarations rather than weakening/removing `depends_on` entries (see `DOCS-EX-004`).
- Preserve any example-adjacent notes that describe sequencing/validation requirements; if the example changes, update the note to remain accurate and evidence-based rather than deleting it (see `DOCS-EX-018`).
- Editing `*_enabled`: enforce canonical `*_enabled` phrasing rules.

## Docs scaffolding tool policy (new pages only)
The AzureRM provider repo has a website scaffold tool which can generate a baseline `website/docs/**` page from the registered schema.

Mandatory policy:
- **Default behavior:** edit existing handwritten pages in place. Do NOT run scaffolding.
- **Use scaffolding only when creating a brand-new docs page from scratch**, meaning the target docs file does not already exist under `website/docs/r/**` or `website/docs/d/**`.
- Also allow scaffolding when (and only when) the user explicitly asks for a scaffold/dry-run baseline to compare (see Testing mode).
- List and ephemeral pages are manual. For functions follow `DOCS-EVID-003`. None of these page types use the standard website scaffold.

Guardrails:
- Never use scaffolding as part of an audit-only workflow. Audits should be static, evidence-based reviews.
- Do not use scaffolding to "refresh" an existing page; it can overwrite intentional prose and examples.

## Testing mode (scaffold into scratch)
When the user indicates they are testing / doing a dry run, treat the session as **testing mode**.

Trigger phrases (any of these): `test`, `testing`, `dry run`, `scaffold-only`, `generate into scratch`.

In testing mode:
- Scaffold docs into a scratch website root using `-website-path website_scaffold_tmp` **only** when either:
  - the user explicitly requested scaffolding/dry-run output, or
  - you are creating a brand-new docs page that does not already exist.
- Expected output paths:
  - Resource: `website_scaffold_tmp/docs/r/<name>.html.markdown`
  - Data source: `website_scaffold_tmp/docs/d/<name>.html.markdown`
- Do not rename or move existing docs as a test harness; scaffold into scratch then diff.
  - Diff tip: `git diff --no-index website_scaffold_tmp/docs/r/<name>.html.markdown website/docs/r/<name>.html.markdown`
  - Diff tip (data source): `git diff --no-index website_scaffold_tmp/docs/d/<name>.html.markdown website/docs/d/<name>.html.markdown`

## Verification (assistant response only)
When called by `resource-migration`, return the documentation changes and outstanding requirements to the executor without a footer. Otherwise, when this skill is invoked, append the following lines to the final response (in this order):

Preflight complete: yes
Skill used: aztf-docs-writer

Guards (mandatory; prevents duplicated sections):
- Emit these footer lines only after the full user-visible work is complete.
- Each footer line must be on its own line (ensure a newline before `Preflight complete:` and between the two lines).
- Do not output any other content after `Skill used: aztf-docs-writer`.

Rules (mandatory):
- Do NOT write the verification marker into any repository file.
- Do NOT emit the marker in intermediate/progress updates; only in the final response.

Validation reporting (no false claims):
- Never claim a command "passes" unless you actually ran it and saw a successful exit.

[docs-behavior]: ../../instructions/documentation-guidelines.instructions.md#docs-behavior
[docs-field-order]: ../../instructions/documentation-guidelines.instructions.md#docs-field-order
[docs-functions]: ../../instructions/documentation-guidelines.instructions.md#docs-functions
[docs-import]: ../../instructions/documentation-guidelines.instructions.md#docs-import
[docs-lookup-example]: ../../instructions/documentation-guidelines.instructions.md#docs-lookup-example
[docs-migrations]: ../../instructions/documentation-guidelines.instructions.md#docs-migrations
[docs-resource-example]: ../../instructions/documentation-guidelines.instructions.md#docs-resource-example

<!-- AZTF-DOCS-WRITER-SKILL-EOF -->
