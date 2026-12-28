---
name: docs-writer
user-invocable: false
description: Write or update AzureRM resource, data source, list, ephemeral, upgrade guide and other non-function website pages, including deprecations, field renames and documentation lint fixes.
---
# docs-writer (AzureRM Provider)

## Canonical sources of truth (contract-driven)

Use the shared documentation contract to select the applicable guidance. Follow the canonical sources and precedence of the contract defining each rule.

## Mandatory: read the entire skill
Read this skill to EOF and verify `DOCS-WRITER-SKILL-EOF` as the final marker. A partial read or incorrect final HTML comment fails preflight.

<a name="docs-writer-preflight"></a>

## Preflight checklist (hard stop; do not proceed on partial reads)

Before editing, follow the [documentation router](../../instructions/ai-skill-routing-docs.instructions.md) and complete this checklist for the assigned pages.

Checklist:
- [ ] I have read `.github/instructions/documentation-shared-compliance-contract.instructions.md` to EOF and verified `DOCUMENTATION-SHARED-CONTRACT-EOF`.
- [ ] I have selected guidance for the target and supporting examples under the shared contract. For mixed work, complete both family checks. Repeat selection when new evidence changes the scope.
- [ ] If resource or upgrade guidance applies, I have read `.github/instructions/documentation-compliance-contract.instructions.md` to EOF and verified `DOCS-CONTRACT-EOF`. Select `.github/instructions/documentation-guidelines.instructions.md` (`DOCUMENTATION-GUIDELINES-EOF`).
- [ ] If function guidance applies, I have read `.github/instructions/function-documentation-compliance-contract.instructions.md` to EOF and verified `FUNCTION-DOCUMENTATION-CONTRACT-EOF`. Select `.github/instructions/function-documentation-guidelines.instructions.md` (`FUNCTION-DOCUMENTATION-GUIDELINES-EOF`).
- [ ] I have read each selected companion to EOF and verified its final marker, always including `.github/instructions/documentation-shared-guidelines.instructions.md` (`DOCUMENTATION-SHARED-GUIDELINES-EOF`).
- [ ] I have located applicable example naming and validation rules for schema-backed objects (`DOCS-EX-007`, `DOCS-EX-015`, `DOCS-EX-016`) and shared Markdown fence rules for pages (`DOCS-FMT-003`, `DOCS-EX-001`, `DOCS-EX-002`).

Hard-stop rule:
- If preflight is not complete, do not audit and do not propose edits.
- If preflight is not complete, return EXACTLY the following two lines to the caller (no additional text before or after). When called by `resource-migration`, return them internally so the executor can report the failure:
   - `Preflight complete: no (skill/contract file not fully loaded to EOF; load missing context, then retry the documentation request)`
   - `Skill used: docs-writer`

No narration rule (mandatory):
- Do not narrate preflight or contract reading progress (for example: "contract is long", "continuing to read", "loading to EOF").
- Either proceed with the requested work (after silently satisfying preflight), or hard-stop with the exact two lines above.

## Scope
Use this skill for AzureRM website pages other than provider-defined function pages:

- `website/docs/r/*.html.markdown` (resources)
- `website/docs/d/*.html.markdown` (data sources)
- `website/docs/list-resources/*.html.markdown` (list resources)
- `website/docs/ephemeral-resources/*.html.markdown` (ephemeral resources)
- Versioned upgrade guide entries for resource and data source transitions (`DOCS-DEPR-003`, `DOCS-DEPR-004`). Edit the verified guide in place. Skip reference-page structure, ordering, and scaffolding for the guide itself.
- Other website pages, including Actions, tutorials and the index. Preserve their own structure. Apply only the checks supported by the page type and content.

Match provider conventions and the documented implementation.

## Minimal user input policy
Assume the user request may be minimal (for example: "fix this doc" / "make it compliant" / "follow Hashi standards").

When this skill is invoked, you must still:
- verify schema parity and ordering for schema-backed reference pages
- check replacement wording on schema-backed pages under `DOCS-ARG-006`
- add missing required notes where the contract permits them (for example resource field notes and example-adjacent notes), and enforce the data source no-field-notes rule
- enforce the list-resource doc-type rules when the page lives under `website/docs/list-resources/`, including the list-resource title/summary shape, `Argument Reference` heading, list query examples, and no-import behavior
- enforce the ephemeral-resource doc-type rules when the page lives under `website/docs/ephemeral-resources/`, including the `Ephemeral:` title, Terraform 1.10 support note, `Argument Reference` heading, `ephemeral` examples, and no-import behavior

Do not require the user to explicitly ask for these checks.

## Workflow expectations

Use the selected companions for examples and templates, not as workflow authorities. Skip checks for unselected families. A supporting block or function call needs verification, not a second reference page.

Before editing a docs page:

- review the note-formatting guidance in the shared guide
- categorize any note content as informational, warning, or caution before adding or changing note blocks
- use this skill for preflight and the selected contracts for compliance

After editing a docs page:

- compare the finished bullets, notes, and HCL against the same public behavior established before editing, including exact keys and any removal or persistence claims
- re-check prose and enum lists for Oxford commas under `DOCS-WORD-005`
- for schema-backed reference pages, compare the final argument sequence with the verified ID mapping under `DOCS-ARG-002` and `DOCS-ARG-010` ([worked examples][docs-field-order]). Check top-level attributes and each block independently.
- re-check note markers and placement
- re-check the finished example against its page type, including the resource dependency chain or the data source output expression. Verify fences, secrets, values, and key casing against the applicable evidence.
- re-check import ID shape from implementation evidence when the page has an import section

Deterministic audit boundary:

- `.github/skills/aztf-code-review-docs/SKILL.md` remains the explicit deterministic auditor when the user asks for audit-style output or when parity with the dedicated docs auditor is the point of the task
- do not require a separate `/aztf-code-review-docs` invocation when this skill can complete the requested edit directly

## Contract compliance (mandatory; prevents drift)

Writer requirement:
- When writing or fixing docs, ensure the final doc satisfies all applicable `DOCS-...` rules.
- If you cannot fully satisfy a selected contract (for example missing schema evidence, ambiguous behavior, or missing required doc structure), you must say so and list the failing `DOCS-...` rule IDs with a one-line reason for each.

Evidence hierarchy reminder (mandatory):
- Use the shared evidence hierarchy and `DOCS-EVID-001` for each claim.
- Do not use Azure docs (or any web source) to infer provider-required arguments, validation rules (`ValidateFunc`), import ID shapes, or example values.

Auditor independence:
- Do not require the `/aztf-code-review-docs` structured output format when operating under this skill.
- This skill may still produce brief audit notes, but contract compliance must be enforced.

## Quick checklist (high-signal; contract-driven)
Use this to avoid missing common compliance breakpoints. Apply each rule from its owning contract only to the relevant content.

- Apply shared frontmatter checks to every reference page. For managed resources and data sources, also check `DOCS-FM-*` and `DOCS-STRUCT-*`.
- List-resource doc type rules: list-resource title/summary/sections/intro lines via `DOCS-FM-*`, `DOCS-STRUCT-*`, and `DOCS-FMT-*`
- Ephemeral-resource doc type rules: ephemeral title/summary/support-note/sections via `DOCS-FM-*`, `DOCS-STRUCT-*`, and `DOCS-FMT-*`
- Arguments parity + ordering + shape: `DOCS-ARG-*`, `DOCS-SHAPE-*` (including bullet split via `DOCS-ARG-011`)
- Bullet split trigger (mandatory; prevents false positives and misses): evaluate concision by content, not sentence count. Keep the field definition and applicable standard `Possible values`, range/constraint, `Defaults to`, and ForceNew sentences in the bullet. In resource docs, split only identified supplemental caveats, setup instructions, rationale, examples, external guidance, conditional requirements, or extended explanation into an inline note per `DOCS-ARG-011` + `DOCS-NOTE-003`; in data source docs, keep the bullet short and field-definitional instead of adding a field-level note.
- List-resource query arguments follow the same concise, field-definitional rule as data source query fields; do not add field-level note blocks.
- Ephemeral-resource argument docs follow the same concise, field-definitional rule as data source query fields; do not add field-level note blocks below individual fields.
- Nested block field ordering: `DOCS-SHAPE-006`, `DOCS-ATTR-005`
- Wording: `DOCS-WORD-*` (including enum phrasing and Oxford comma). For managed resource replacement and sentence placement, apply `DOCS-ARG-003` and `DOCS-ARG-009`.
- Azure object-name wording: keep canonical Azure proper-name capitalization such as `Resource Group` in field prose per `DOCS-WORD-007`
- Notes required/marker correctness + de-dup: `DOCS-NOTE-*`
- Examples (no deletions, resource self-containedness, data source lookup behavior, depends_on rules, ValidateFunc-safe values): `DOCS-EX-*` + `DOCS-EVID-001`
- List-resource query examples: `DOCS-EX-023`
- Ephemeral-resource examples: `DOCS-EX-024`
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

These procedures exist to keep `docs-writer` aligned with `/aztf-code-review-docs` and prevent run-to-run drift.

### Match the documented behavior before drafting

- For schema-backed claims, including supporting blocks, apply `DOCS-EVID-002` using [Tracing public behavior][docs-behavior]. Resolve public paths and any release transition before copying keys into prose or HCL.
- For a deprecation or breaking change, identify the affected object, release, and required documentation under `DOCS-DEPR-003`. Check both the current page and the actual guide entry even when only one file was supplied. Update both where needed and authorized. If scope excludes a required edit or evidence is missing, state the outstanding path or evidence and rule rather than claiming completion.
- Follow [the paired example][docs-migrations]. After applying `DOCS-DEPR-001` and `DOCS-DEPR-002`, search the page for stale uses of the old path and verify the replacement in context. Check each migration against `DOCS-DEPR-004` without duplicating entries.
- Check defaults, removal, units, supported choices, and any sensitive or write-only fields under `DOCS-ARG-004`, `DOCS-ARG-005`, and `DOCS-SEC-001`. Follow the relevant mappings for block presence and exported values. Keep implementation details out of the page.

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
- Check schema-backed blocks under `DOCS-EVID-002` and [provider-defined calls and results][docs-functions] under `DOCS-FUNC-001`. Verify the receiving argument accepts the result independently. A call does not authorize editing the function page or invoking its writer.
- Apply `DOCS-EX-017` to dependencies and `DOCS-EX-021` to resource page references.
- For [resource examples][docs-resource-example], resolve the basic scenario through its helpers under `DOCS-EX-003`. Adapt the setup for readers and check every reference after replacing test values and labels.
- For [data source examples][docs-lookup-example], apply `DOCS-EX-022`. Identify the lookup inputs and a safe returned value, then trace the final `output` back to the declared instance. Preserve a valid result instead of replacing it with a preferred attribute.
- Do not delete an `Example*` section or remove a fenced Terraform configuration block as a remediation (see `DOCS-EX-012`).
- If an existing example contains `depends_on = [...]`, preserve it verbatim and add any missing referenced declarations rather than weakening/removing `depends_on` entries (see `DOCS-EX-004`).
- Preserve any example-adjacent notes that describe sequencing/validation requirements; if the example changes, update the note to remain accurate and evidence-based rather than deleting it (see `DOCS-EX-018`).
- Editing `*_enabled`: enforce canonical `*_enabled` phrasing rules.

## Docs scaffolding tool policy (new pages only)
The AzureRM provider website scaffold and testing mode below apply only to managed resource and data source pages.

Mandatory policy:
- **Default behavior:** edit existing handwritten pages in place. Do NOT run scaffolding.
- **Use scaffolding only when creating a brand-new docs page from scratch**, meaning the target docs file does not already exist under `website/docs/r/**` or `website/docs/d/**`.
- Also allow scaffolding when (and only when) the user explicitly asks for a scaffold/dry-run baseline to compare (see Testing mode).
- List and ephemeral pages are manual.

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
When called by `resource-migration`, return the documentation changes and outstanding requirements to the executor without a footer. Otherwise follow [documentation verification][docs-verification]. For this writer alone, end with:

Preflight complete: yes
Skill used: docs-writer

Validation reporting (no false claims):
- Never claim a command "passes" unless you actually ran it and saw a successful exit.

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../instructions/documentation-guidelines.instructions.md#docs-behavior
[docs-field-order]: ../../instructions/documentation-guidelines.instructions.md#docs-field-order
[docs-functions]: ../../instructions/function-documentation-guidelines.instructions.md#docs-functions
[docs-import]: ../../instructions/documentation-guidelines.instructions.md#docs-import
[docs-lookup-example]: ../../instructions/documentation-guidelines.instructions.md#docs-lookup-example
[docs-migrations]: ../../instructions/documentation-guidelines.instructions.md#docs-migrations
[docs-resource-example]: ../../instructions/documentation-guidelines.instructions.md#docs-resource-example
[docs-verification]: ../../instructions/ai-skill-routing-docs.instructions.md#docs-verification

<!-- DOCS-WRITER-SKILL-EOF -->
