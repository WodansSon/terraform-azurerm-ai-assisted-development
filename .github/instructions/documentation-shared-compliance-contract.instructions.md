---
applyTo: "website/docs/**/*.html.markdown,internal/provider/function/*/documentation/examples/*.tf"
description: "Common evidence, prose, Markdown, and Terraform example rules for AzureRM reference documentation."
---

# Shared Documentation Compliance Contract

## Consumers

- Consumer: `.github/skills/docs-writer/SKILL.md`
  - Role: Website writer for non-function pages
  - Requires EOF Load: yes
- Consumer: `.github/skills/function-docs-writer/SKILL.md`
  - Role: Function page and standalone example writer
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-docs/SKILL.md`
  - Role: Standalone reference page auditor
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Local review orchestrator
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Committed review orchestrator
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- This contract owns the common checks. Select additional guidance by the content being written or verified, not just the file extension.
- Select the [resource contract](./documentation-compliance-contract.instructions.md) and its companion for managed resource, data source, list, and ephemeral pages, schema-backed objects in examples, and versioned upgrade entries.
- Select the [function contract](./function-documentation-compliance-contract.instructions.md) and its companion for provider-defined function pages, standalone examples, and calls or results in other examples.
- Select both pairs for mixed work. If another family becomes relevant later, complete its preflight before continuing. Apply page structure only to the documented object, not supporting blocks or calls.
- Apply contributor guidance only within its published scope. The [reference documentation standards][reference-documentation-standards] cover resources and data sources, not functions.
- `.github/instructions/documentation-shared-guidelines.instructions.md` illustrates these checks. Read each selected companion to EOF and verify its final marker before use.

Conflict resolution:

- Apply each rule only to the artifact and content it covers. A shared rule does not make a reference-page section, note, or example mandatory for every surface. The owning contract takes precedence over companion examples.
- Apply Markdown checks to reference pages, not to standalone Terraform examples. Check the Terraform in either location. Versioned upgrade guide entries follow `DOCS-DEPR-003` and `DOCS-DEPR-004`, not reference-page requirements.

## Rule IDs

Shared and page-specific rules use the same `DOCS-<AREA>-<NNN>` identifiers. Each rule has one owner. Writers and reviewers cite that ID regardless of where the example appears.

## Evidence hierarchy

Use the page or example itself for observable defects. For behavioral claims, use the provider implementation in `internal/**`. Vendored SDK definitions support a claim only where the provider uses them for validation or mapping. Existing pages guide phrasing. Azure documentation explains service semantics, not provider requirements.

## Evidence and guardrails

<a name="docs-evid-001"></a>

### DOCS-EVID-001: Verify each claim against the evidence it requires
- **Rule**: For a wording, punctuation, or structural defect established by the page alone, cite the location, offending text or omission, and exact rule. No schema is needed for that finding.
- **Rule**: For each behavioral claim, match the documented surface, registered name, and applicable release mode. Follow relevant helpers to the public result for that scenario. A sibling, model tag, SDK type, or test name alone does not establish behavior.
- **Rule**: A feature's minimum Terraform or provider version establishes when it works, not where to document it. Do not add or require a version statement solely because an example uses that feature. Enforce a missing statement only when an applicable rule requires it for that page or field. Report a proven conflict with the example's stated version as an Issue.
- **Writer behavior**: Document effects, not implementation details. Find evidence or omit the unproven claim. Do not guess example values, import IDs, or argument requirements.
- **Auditor behavior**: Cite the claim and the evidence that contradicts it. A provider design preference or defect alone is not a documentation Issue. Leave checks without evidence unverified, neither an Issue nor a pass. In a standalone audit, record the gap as an Observation under `DOCS-EVID-001`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A valid function result can still be invalid for the argument receiving it. The [shared guide](./documentation-shared-guidelines.instructions.md) illustrates why each claim needs its own evidence.
  - The [current function page][function-scalar-page] demonstrates a version-dependent call without a runtime note. No equivalent resource or data source example was found. Distinguishing compatibility evidence from a disclosure rule is a toolkit safeguard.

<a name="docs-priority-001"></a>

### DOCS-PRIORITY-001: Assign documentation Issue priority by proven reader impact
- **Scope**: Standalone, local, and committed reviews. First establish an Issue under the exact documentation requirement violated (`DOCS-EVID-001`). This rule cannot establish a violation. A valid preference is at most an Observation.
- **Rule**: For each distinct documentation Issue, state what happens if the reader follows the page or example as written. Use the first consequence supported by the evidence:
  - **Critical**: Following the instructions would cause unintended irreversible destruction, data loss, or comparable catastrophic harm. Show the action, affected target, and verified path to harm. Merely discussing a destructive operation is insufficient.
  - **High**: The example fails or cannot deliver its documented result, the instructions lead to a wrong operation, or the page materially misstates the public interface or behavior. This includes an invalid call, nonexistent result attribute, or incorrect signature.
  - **Medium**: Missing or misleading guidance materially affects a reader's decision, such as an omitted operational constraint or required compatibility caveat, without a demonstrated higher consequence.
  - **Low**: Only mandatory wording, formatting, placement, or ordering is wrong. The meaning and behavior remain correct.
- **Auditor behavior**: Judge the defect, not the size of the fix, the note marker (`DOCS-NOTE-001`), or the priority of another Issue. Do not assume a worse consequence when evidence is incomplete. Even a Low Issue requires correction.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The same invalid result selection received both Medium and High in standalone audits. The [shared guide][docs-priority] contrasts a broken example with a missing caveat and a formatting defect. The destructive threshold follows `REVIEW-MOD-004A`; these priorities are toolkit policy, not provider documentation requirements.

## Reference page frontmatter

<a name="docs-fm-001"></a>

### DOCS-FM-001: Required frontmatter keys
- **Rule**: Docs pages must include required frontmatter keys as defined by repo standards.
- **Minimum** (as enforced today): `subcategory`, `layout`, `page_title`, `description`.

<a name="docs-fm-007"></a>

### DOCS-FM-007: Frontmatter must appear at the beginning of the file
- **Rule**: Resource, data source, list-resource, ephemeral-resource, and function reference docs MUST include YAML frontmatter at the beginning of the documentation file.

<a name="docs-fm-006"></a>

### DOCS-FM-006: `layout` must be `azurerm`
- **Rule**: The YAML `layout` value for resource, data source, list-resource, ephemeral-resource, and function reference docs MUST be `azurerm`.

## Markdown formatting

<a name="docs-fmt-002"></a>

### DOCS-FMT-002: Backticks for arguments and values
- **Rule**: Always use backticks around argument/attribute names (for example `resource_group_name`).
- **Rule**: Always use backticks around specific values/enums (for example `Standard`, `Premium`).

<a name="docs-fmt-003"></a>

### DOCS-FMT-003: Use the most specific code fence language
- **Rule**: Choose the language that matches the snippet. Terraform configuration on every reference page MUST use `hcl`, including current and legacy function pages.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [reference documentation standards][reference-documentation-standards] under `Code Fences` prescribe `hcl` for resources and data sources. The toolkit extends that convention to all reference pages so the same configuration uses the same label. The [current function example][function-scalar-page] uses `terraform`; the published standard excludes functions.

<a name="docs-fmt-004"></a>

### DOCS-FMT-004: Outer fences must contain nested code fences safely
- **Rule**: A code block containing a nested triple-backtick code block MUST use four backticks for its outer opening and closing fences.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] illustrate four-backtick Markdown wrappers around documentation containing HCL. The exact outer length is toolkit policy, not a requirement on standalone HCL fences.

## Examples

<a name="docs-ex-001"></a>

### DOCS-EX-001: Terraform configuration fences in examples
- **Scope**: Terraform configuration under headings that start with `Example`.
- **Rule**: Apply `DOCS-FMT-003`. Correct the opening fence label without changing valid configuration. Report a wrong label once, not once per rule.

<a name="docs-ex-002"></a>

### DOCS-EX-002: Example Terraform CLI fences must be `shell` or `shell-session`
- **Scope**: fenced CLI blocks under headings that start with `Example`.
- **Rule**: CLI examples MUST use `shell` (single command) or `shell-session` (prompt/output transcript).

<a name="docs-ex-004"></a>

### DOCS-EX-004: Preserve required `depends_on` verbatim when rewriting examples
- **Rule**: If an existing example contains `depends_on = [...]`, it MUST be preserved with the same referenced objects when rewriting that example.
- **Rule**: If prose/note explicitly requires `depends_on` referencing specific objects, the example MUST include that `depends_on` exactly (do not weaken it).
- **How to fix self-containedness**: add missing referenced resources; do not delete/simplify `depends_on`.
- **Hard rule**: if `depends_on` references objects not declared on the page, you MUST add the missing declarations rather than removing those entries.
- **Non-negotiable**: do not remove or shorten an existing `depends_on` to make an example "simpler".
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to preserve sequencing semantics already present in existing examples and notes
  - Prevents audits or rewrites from simplifying examples in ways that silently remove required ordering

<a name="docs-ex-017"></a>

### DOCS-EX-017: Do not introduce net-new `depends_on` without evidence
- **Rule**: Check `depends_on` as a Terraform meta-argument, not a provider field. Trace expression references and explicit dependencies through creation and reverse destruction. Check that the targets are declared and the example introduces no cycle.
- **Rule**: Prefer a reference when it expresses the dependency. Add `depends_on` only for a verified hidden dependency or an example explicitly teaching that ordering. Do not infer ordering from block position or a shared parent. Preserve existing dependencies under `DOCS-EX-004`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to prevent speculative example fixes that add `depends_on` without proof
  - Works with `DOCS-EVID-001` to keep ordering guidance evidence-based

<a name="docs-ex-018"></a>

### DOCS-EX-018: Preserve example-adjacent notes when rewriting examples
- **Scope**: notes immediately above or directly associated with a Terraform configuration block under headings that start with `Example`.
- **Rule**: If an `Example*` section contains a note that describes required sequencing/validation (for example, it claims a specific `depends_on` is required), you MUST preserve that note when rewriting the example.
- **Rule**: If you change the example in a way that would make the note inaccurate, rewrite the note so it remains correct and evidence-based (do not delete it to avoid the obligation).
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to stop rewrites from dropping neighboring notes that explain why the Example is structured a certain way
  - Keeps Example code and surrounding explanatory notes aligned during audits

<a name="docs-ex-005"></a>

### DOCS-EX-005: Examples must not hard-code secrets
- **Rule**: Examples must not contain passwords/tokens/keys/client secrets/private keys/SAS tokens.
- **Fix**: replace literals with `var.<name>` or similar non-secret placeholders.

<a name="docs-ex-009"></a>

### DOCS-EX-009: Example HCL must be syntactically valid
- **Rule**: Example Terraform configuration blocks must be valid HCL (balanced braces, correct block structure, no obvious truncation).

<a name="docs-ex-012"></a>

### DOCS-EX-012: Example sections must remain copy/pasteable Terraform
- **Rule**: Do not delete or convert "Example …" Terraform configuration blocks into prose. An `Example*` section must contain copy/pasteable Terraform configuration.
- **Rule**: Do not remove an `Example*` section (or its fenced Terraform configuration block) as a remediation for self-containedness or other example failures.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to prevent audits from resolving broken examples by collapsing them into prose
  - Keeps `Example*` sections aligned with the repository's copy/pasteable-example expectation

## Notes

<a name="docs-note-001"></a>

### DOCS-NOTE-001: Note markers must match severity
- **Rule**: Respect rules that prescribe or prohibit a specific note. Otherwise classify the whole note by its most serious verified consequence. Apply the first matching condition:
  - `!> **Note:**` for potential data loss, destructive effects, or irreversible changes.
  - `~> **Note:**` for a requirement, conflict, or restriction the reader needs to know to avoid an error or blocked operation (`DOCS-NOTE-005`).
  - `-> **Note:**` for explanations, recommendations, or tips without either consequence.
- **Tie-break**: For operational advice about a possible pitfall without a proven failure or destructive effect, either informational or warning can be defensible. In that case, preserve the existing `->` or `~>` and use `->` for a new note. A preference alone is at most an Observation, never a failed check or a reason to patch.
- **Auditor behavior**: For a marker Issue, cite the note and show which verified consequence or explicit rule makes the existing marker wrong. Check accuracy and placement separately.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [reference documentation standards][reference-documentation-standards] distinguish useful information, error prevention, and irreversible harm under `Notes`. The order and tie-break are toolkit safeguards so writers and reviewers do not reverse each other's reasonable choices.

<a name="docs-note-005"></a>

### DOCS-NOTE-005: Conditional requirements must use `~> **Note:**`
- **Rule**: Under `DOCS-NOTE-001`, use a warning when a condition changes what the reader must supply, avoid, or do for an operation to succeed. Identify the condition, the required action, and the error it prevents. This need not involve two fields.
- **Rule**: A branch in provider validation is not itself a conditional requirement. Keep explanations of normalization, best-effort checks, and fallback behavior informational unless the note also establishes a user obligation or higher-impact consequence. A validator's ability to reject invalid input alone does not justify a warning.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [reference documentation standards][reference-documentation-standards] illustrate an argument becoming required under `Warning Note`. No equivalent marker requirement was found for a validator fallback. The [shared guide](./documentation-shared-guidelines.instructions.md) contrasts the two cases.

<a name="docs-note-003"></a>

### DOCS-NOTE-003: Note formatting
- **Rule**: Markdown note blocks must use the exact format: `(->|~>|!>) **Note:** <text>`. A plain-text YAML description is not a Markdown note block.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Notes`
  - That guidance says note blocks should follow the exact format `(->|~>|!>) **Note:**`

<a name="docs-note-004"></a>

### DOCS-NOTE-004: Note correctness
- **Rule**: Note content must not contradict schema/implementation behavior.
- **Rule**: If a note states a requirement, the schema/implementation must support it; otherwise rewrite/remove the claim.

<a name="docs-note-008"></a>

### DOCS-NOTE-008: De-duplicate equivalent notes
- **Rule**: Do not document the same conditional requirement/conflict multiple times in separate notes.
- **Rule**: If two or more notes describe the same constraint (including inverse phrasing), they MUST be merged into a single note that states the full constraint clearly.
- **Example combined note pattern** (adjust wording to match the extracted constraint evidence):
  - `~> **Note:** The `X` block is required when `Y` is set to `A` and must not be specified when `Y` is not set to `A`.`

<a name="docs-note-009"></a>

### DOCS-NOTE-009: Data source, list-resource, ephemeral-resource, and function field notes are prohibited
- **Scope**: data source docs under `website/docs/d/**`, list-resource docs under `website/docs/list-resources/**`, ephemeral-resource docs under `website/docs/ephemeral-resources/**`, and function docs under `website/docs/functions/**`.
- **Rule**: Data source, list-resource, ephemeral-resource, and function documentation for arguments, attributes, and nested fields MUST stay concise and limited to explaining what the field is.
- **Rule**: Those doc types MUST NOT use field-level note blocks for additional caveats, setup guidance, conditional requirements, or extended explanations.
- **Auditor behavior**: any field-level `-> **Note:**`, `~> **Note:**`, or `!> **Note:**` in a data source, list-resource, ephemeral-resource, or function doc is an Issue.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Companion guidance in `.github/instructions/documentation-guidelines.instructions.md` prefers short, field-definitional data source bullets
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] shows concise query-argument bullets for list-resource docs
  - Upstream provider docs under `hashicorp/terraform-provider-azurerm/website/docs/ephemeral-resources/*.html.markdown` show concise ephemeral argument bullets plus only the top-level runtime-support note
  - The [function page][function-scalar-page] separates the behavioral caveat from the concise parameter list.
  - Added to keep `/aztf-code-review-docs` and both writers consistent and prevent drift toward over-explained non-resource docs

## Wording

<a name="docs-word-005"></a>

### DOCS-WORD-005: Oxford comma for lists
- **Rule**: In reference documentation prose, including enum lists, put a comma before the final `and` or `or` in a series of three or more items. Do not insert a serial comma for two items or apply this prose rule to code syntax.
- **Auditor behavior**: Report a missing Oxford comma as an Issue under `DOCS-EVID-001`. Identify where to insert it without changing the list's values or meaning.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` shows the serial comma in the required three-value wording. This toolkit applies it to prose lists throughout the page.

<a name="docs-word-007"></a>

### DOCS-WORD-007: Use Azure proper-name capitalization in field prose
- **Rule**: When documentation prose refers to the Azure object `Resource Group`, capitalize it as `Resource Group` rather than `resource group`.
- **Rule**: This applies to common field descriptions such as `resource_group_name` bullets in both resource and data source docs.
- **Scope**: Use this capitalization when referring to the Azure object name, not when writing generic prose about grouping resources conceptually.
- **Examples**:
  - Prefer `The name of the Resource Group.` over `The name of the resource group.`
  - Prefer `The name of the Resource Group where the Resource exists.` over `The name of the resource group where the Resource exists.`
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Reviewer suggestion in hashicorp/terraform-provider-azurerm PR `#31957`, discussion `r3116933429`
  - Existing companion guidance examples in `.github/instructions/documentation-guidelines.instructions.md`

## Language

<a name="docs-lang-001"></a>

### DOCS-LANG-001: Fix obvious typos and grammar
- **Rule**: Obvious typos and grammar mistakes in documentation must be fixed.
- **Auditor behavior**: only raise an Issue when the fix is unambiguous and can be provided as an exact patch-ready replacement.

## Links

<a name="docs-link-001"></a>

### DOCS-LINK-001: Locale-neutral Microsoft Learn links
- **Rule**: Avoid locale segments like `/en-us/` in documentation URLs unless required.

<!-- Cross-Document Section Anchors -->

[docs-priority]: ./documentation-shared-guidelines.instructions.md#docs-priority

<!-- External Sources and Examples -->

[function-scalar-page]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/website/docs/functions/normalise_resource_id.html.markdown
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCUMENTATION-SHARED-CONTRACT-EOF -->
