---
applyTo: "website/docs/**/*.html.markdown,internal/provider/function/*/documentation/examples/*.tf"
description: "Shared AzureRM reference documentation and upgrade guide rules for writing and review."
---

# Documentation Compliance Contract

This file is the **single source of truth** for documentation compliance rules in this repository.

## Consumers

Writing and review workflows MUST follow this contract for reference documentation and its migration guidance. Versioned upgrade guides are not reference pages: apply `DOCS-DEPR-003` and `DOCS-DEPR-004` to their entries, not reference-page templates or schema ordering.

- Consumer: `.github/skills/docs-writer/SKILL.md`
  - Role: Writer
  - Command: `/docs-writer`
  - Requires EOF Load: yes
  - Goal: produce docs that satisfy all applicable rules in this contract.
  - Output format is not prescribed by this contract.

- Consumer: `.github/skills/code-review-docs/SKILL.md`
  - Role: Auditor
  - Command: `/code-review-docs`
  - Requires EOF Load: yes
  - Goal: detect and report violations of rules in this contract.
  - The auditor freezes the findings for `docs-review-presentation`. Its presentation contract defines the layout, not the documentation rules enforced here.

- Consumer: `.github/skills/code-review-local-changes/SKILL.md`
  - Role: Auditor under `REVIEW-SCOPE-004A` and `REVIEW-SCOPE-004B`
  - Requires EOF Load: yes
- Consumer: `.github/skills/code-review-committed-changes/SKILL.md`
  - Role: Auditor under `REVIEW-SCOPE-004A` and `REVIEW-SCOPE-004B`
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

Use these sources with the following roles:
- Upstream contributor standards in the target repo:
  - `contributing/topics/reference-documentation-standards.md` for resource and data source reference pages.
  - `contributing/topics/guide-breaking-changes.md` and the target major's upgrade guide for migrations.
  - Applicable upstream standards MUST be represented in this contract.
- This contract: `.github/instructions/documentation-compliance-contract.instructions.md`
  - Authoritative compliance rules for this repository.
  - Audits and edits MUST enforce this contract.
- This repo’s docs instruction file: `.github/instructions/documentation-guidelines.instructions.md`
  - Companion guidance only.
  - Read each selected companion to EOF and verify its final marker before use. A link alone does not select another guide.
  - May explain workflows, provide examples, and add heuristics, but MUST NOT weaken or contradict this contract.

Conflict resolution:
- This contract is authoritative for documentation compliance in this repository.
- Upstream contributor standards are the baseline reference, but this contract MAY extend or be stricter than upstream to close gaps and prevent run-to-run drift.
- If upstream contributor standards add or tighten a standard, update this contract so coverage is preserved.
- If upstream contributor standards explicitly contradict a contract rule:
  - Follow the contract for this repository’s audits/edits.
  - Treat the discrepancy as a signal to re-evaluate the rule and (if appropriate) update either the contract or the local docs instructions.
- If the companion guidance differs from this contract, follow this contract and update the guidance to re-align.

## Rule IDs

Rules are identified by stable IDs so both the writer and auditor can reference the same requirement without drifting.

Contract example guidance:
- Examples in this contract should be synthetic and generic (for example `azurerm_foo_bar`) unless a real identifier is strictly required to explain a deterministic algorithm.

ID format:
- `DOCS-<AREA>-<NNN>`

Areas:
- `EX` = examples (Terraform code blocks in `Example*` sections)
- `NOTE` = notes (`->` / `~>` / `!>` markers, required notes)
- `ARG` = arguments reference (ordering, parity)
- `ATTR` = attributes reference (ordering, coverage)
- `OBS` = observation-only guidance (non-blocking findings)
- `LANG` = language quality (typos, grammar)
- `FMT` = formatting conventions (backticks, canonical intro lines)
- `FM` = frontmatter
- `STRUCT` = required sections + section order
- `IMP` = import instructions/examples (resources)
- `SHAPE` = schema shape parity (block vs inline vs map)
- `WORD` = wording conventions (ForceNew, enum phrasing)
- `TIMEOUT` = timeouts formatting/readability
- `LINK` = link hygiene
- `SEC` = secret/material exposure
- `DEPR` = next-major (vNext) deprecations
- `EVID` = evidence/verification guardrails

## Rule provenance

Some rules in this contract come from published upstream standards, while others are inferred from repeated maintainer review behavior or added locally to reduce audit drift.

Use the following provenance labels when a rule needs extra source clarity:

- `Published upstream standard`: explicitly documented by upstream contributor or provider documentation standards.
- `Inferred maintainer convention`: not clearly codified upstream, but supported by repeated maintainer review guidance, accepted maintainer rewrites, or other factual review evidence.
- `Local safeguard`: a repository-local rule added to reduce drift, ambiguity, or run-to-run inconsistency even when upstream documentation is silent or less explicit.

Provenance rollout is incremental. New rules and touched ambiguous rules should include provenance notes first; older rules may be backfilled over time.

## Evidence hierarchy

When a rule requires behavioral claims, use this evidence order:
- Terraform schema + provider implementation (`internal/**`)
- Vendored SDK definitions (`vendor/**`) used by that validation or mapping, as supporting evidence only
- Existing provider docs (tone/phrasing patterns)
- Azure docs for semantics only (service behavior/background), not for provider validation/requirements

If you cannot locate workspace evidence for a claim that affects validity, do not guess.

---

# Contract Rules

## Evidence & guardrails

<a name="docs-evid-001"></a>

### DOCS-EVID-001: Do not guess when evidence is required
- **Rule**: For a wording, punctuation, or structural defect established by the page alone, cite the page location, offending text or omission, and exact rule. No schema is needed for that finding. Verify any separate claim about accepted values, defaults, or behavior against the implementation.
- **Rule**: Do not guess whether an example value is valid, which ID an importer accepts, or when an argument is required.
- **Writer behavior**: prefer removing/avoiding the unproven claim, or locate evidence.
- **Auditor behavior**: In a standalone audit, record missing implementation evidence as an Observation under `DOCS-EVID-001`. Leave the affected checks unverified. Missing evidence alone is neither an Issue nor a pass.

<a name="docs-evid-002"></a>

### DOCS-EVID-002: Verify public behavior on the documented surface
- **Rule**: Match the page type, registered Terraform name, nested path, and applicable release mode. Check the effective schema or function signature, including shared helpers. A sibling, model tag, SDK type, or test name alone does not establish behavior.
- **Rule**: Trace claims beyond the schema through the relevant validation, plan, request, or final state mapping. Check the result for the documented scenario, including query scope and returned collections. Apply the same checks to typed and direct Plugin SDK access. Document effects, not implementation details.
- **Auditor behavior**: Cite the page claim and the evidence that contradicts it. A provider design preference or defect is not itself a documentation Issue. If behavior cannot be established, apply `DOCS-EVID-001`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] distinguishes configurable arguments from returned attributes and applies ordering to both implementation styles. Tracing the public result is a toolkit safeguard.

<a name="docs-evid-003"></a>

### DOCS-EVID-003: Resolve function documentation ownership before writing or reviewing
- **Rule**: Follow the provider's `Functions()` factory to the unqualified `Metadata` name. Match the page and example directory by that name, not the Go filename or `Definition.Summary`. Check descriptions, parameters, and return type against `Definition` and behavior against `Run`.
- **Rule**: Identify the target revision's workflow from its function documentation inputs, generation instructions, or the upstream transition in its history. On generated revisions, compare the checked-in page with the function descriptions and `internal/provider/function/<name>/documentation/examples/*.tf` under `DOCS-EX-025`. An absent input for one function or an unavailable generator does not establish a handwritten revision.
- **Writer behavior**: Correct the owning inputs and regenerate with the verified function documentation generator. Do not hand-edit generated output or assume that website scaffolding or `make generate` produces it. If the generator is unavailable or fails, report the affected page and outstanding regeneration. Edit the page directly only on a verified handwritten revision.
- **Auditor behavior**: Report proven source or output defects, identifying the input or stale output that needs correction. Do not require a generator run to prove a visible mismatch. Apply `DOCS-EVID-001` to unresolved ownership or missing evidence; continue checks independent of the workflow.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [December 11 transition][function-docs-transition] replaced [handwritten documentation][function-handwritten] with generated pages. The [registry][function-registry] and [function definition][function-scalar] establish the public name and behavior. The [provider configuration][function-example-policy] identifies direct example inputs.

---

## Observations

<a name="docs-obs-001"></a>

### DOCS-OBS-001: Prefer boolean `*_enabled` over string toggles (observation-only)
- **Rule**: When schema evidence shows an argument is a `TypeString` enum that is effectively a boolean toggle (for example allowed values `Enabled`/`Disabled`, `Enable`/`Disable`, or `On`/`Off`), prefer a boolean `*_enabled` field.
- **Tri-state nuance**: if a third value exists (for example `None`), a string enum may be justified.
- **Auditor behavior**: report as an **Observation** only (not an Issue), unless the docs are incorrect relative to the current schema.
- **Docs behavior**: documentation MUST describe the schema as it exists today. This observation must NOT be used to justify rewriting docs to a hypothetical boolean field; it should only surface as an observation about schema design.

---

## Frontmatter

<a name="docs-fm-001"></a>

### DOCS-FM-001: Required frontmatter keys
- **Rule**: Docs pages must include required frontmatter keys as defined by repo standards.
- **Minimum** (as enforced today): `subcategory`, `layout`, `page_title`, `description`.

<a name="docs-fm-007"></a>

### DOCS-FM-007: Frontmatter must appear at the beginning of the file
- **Rule**: Resource, data source, list-resource, ephemeral-resource, and function reference docs MUST include YAML frontmatter at the beginning of the documentation file.

<a name="docs-fm-003"></a>

### DOCS-FM-003: Resource `page_title` canonical format
- **Scope**: resource docs under `website/docs/r/**`.
- **Rule**: Resource docs MUST use the canonical YAML `page_title` format: `page_title: "Azure Resource Manager: azurerm_<name>"`.

<a name="docs-fm-002"></a>

### DOCS-FM-002: Data source `page_title` must include "Data Source:"
- **Scope**: data source docs under `website/docs/d/**`.
- **Rule**: You must include `Data Source:` in the YAML `page_title`.
- **Rule**: Use the canonical format: `page_title: "Azure Resource Manager: Data Source: azurerm_<name>"`.

<a name="docs-fm-008"></a>

### DOCS-FM-008: List resource `page_title` canonical format
- **Scope**: list-resource docs under `website/docs/list-resources/**`.
- **Rule**: List-resource docs MUST use the canonical YAML `page_title` format: `page_title: "Azure Resource Manager: azurerm_<name>"`.

<a name="docs-fm-009"></a>

### DOCS-FM-009: Ephemeral resource `page_title` canonical format
- **Scope**: ephemeral-resource docs under `website/docs/ephemeral-resources/**`.
- **Rule**: Ephemeral-resource docs MUST use the canonical YAML `page_title` format: `page_title: "Azure Resource Manager: azurerm_<name>"`.

<a name="docs-fm-010"></a>

### DOCS-FM-010: Function `page_title` canonical format
- **Scope**: function docs under `website/docs/functions/**`.
- **Rule**: Use `page_title: "Function: <name>"` on generated pages. Only handwritten revisions under `DOCS-EVID-003` use `page_title: "Azure Resource Manager: <name>"`.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The [title change][function-docs-transition] applies to both function pages.

<a name="docs-fm-004"></a>

### DOCS-FM-004: Frontmatter `description` must match the doc type summary style
- **Rule**: The YAML `description` MUST be a short summary sentence matching the doc type, except that generated function pages retain the implementation description, including any additional caveat. Compare content, not Markdown emphasis or line wrapping in YAML.
- **Rule**: Resource docs MUST use the canonical resource summary style defined by `DOCS-WORD-003` (for example `Manages ...`).
- **Rule**: Data source docs MUST use the canonical data source summary style defined by `DOCS-WORD-003` (for example `Gets information about an existing ...`).
- **Rule**: List-resource docs MUST use the canonical list-resource summary style defined by `DOCS-WORD-003` (for example `Lists ... resources.`).
- **Rule**: Ephemeral-resource docs MUST use the canonical ephemeral-resource summary style defined by `DOCS-WORD-003` (for example `Use this to access information about an existing ...`).
- **Rule**: Function docs MUST use the canonical function summary style defined by `DOCS-WORD-003` (for example `Takes ...` or another implementation-backed function behavior sentence).

<a name="docs-fm-005"></a>

### DOCS-FM-005: `subcategory` must match the service website category
- **Rule**: The YAML `subcategory` value MUST match the website category used for that service in the target provider repo.
- **Rule**: When the target repo exposes an allowed-category list or existing service docs, use that evidence instead of guessing.
- **Rule**: If multiple valid website categories exist for the same service, match the existing documentation for that service.
- **Rule**: Generated function pages use `subcategory: ""`, not a service category. On handwritten revisions accept the empty string when consistent with the checkout.
- **Guardrail**: if the correct category cannot be proven from workspace evidence or the target repo standards, do not guess (see `DOCS-EVID-001`).

<a name="docs-fm-006"></a>

### DOCS-FM-006: `layout` must be `azurerm`
- **Rule**: The YAML `layout` value for resource, data source, list-resource, ephemeral-resource, and function reference docs MUST be `azurerm`.

---

## Structure

<a name="docs-struct-006"></a>

### DOCS-STRUCT-006: Reference doc path and filename must match the Terraform name
- **Rule**: Resource documentation for `azurerm_<name>` MUST live at `website/docs/r/<name>.html.markdown`.
- **Rule**: Data source documentation for `azurerm_<name>` MUST live at `website/docs/d/<name>.html.markdown`.
- **Rule**: List-resource documentation for `azurerm_<name>` MUST live at `website/docs/list-resources/<name>.html.markdown`.
- **Rule**: Ephemeral-resource documentation for `azurerm_<name>` MUST live at `website/docs/ephemeral-resources/<name>.html.markdown`.
- **Rule**: Function documentation for `<name>` MUST live at `website/docs/functions/<name>.html.markdown`.
- **Rule**: Match the Terraform type suffix exactly, or the unqualified public name for a function (`DOCS-EVID-003`).

<a name="docs-struct-001"></a>

### DOCS-STRUCT-001: Required sections by doc type
- **Resource docs** (`website/docs/r/**`) MUST include: `Example Usage`, `Arguments Reference`, `Attributes Reference`, `Import`.
- **Data source docs** (`website/docs/d/**`) MUST include: `Example Usage`, `Arguments Reference`, `Attributes Reference`.
- **Data source docs** MUST NOT include: `Import`.
- **List-resource docs** (`website/docs/list-resources/**`) MUST include: `Example Usage`, `Argument Reference`.
- **List-resource docs** MUST NOT include: `Import`.
- **Ephemeral-resource docs** (`website/docs/ephemeral-resources/**`) MUST include: `Example Usage`, `Argument Reference`, `Attributes Reference`.
- **Ephemeral-resource docs** MUST NOT include: `Import`.
- **Function docs** (`website/docs/functions/**`) MUST include: `Example Usage`, `Signature`, `Arguments`.
- **Function docs** MUST NOT include: `Import` as a top-level reference-doc section.

<a name="docs-struct-002"></a>

### DOCS-STRUCT-002: Section order
- **Rule**: Section order must follow repo standards by doc type.
- **Rule**: Resource and data source docs use: Examples before Arguments, then Attributes, then Timeouts (if present), then Import (resources).
- **Rule**: List-resource docs use: `Example Usage` before `Argument Reference`, followed by any optional follow-on sections that are evidence-backed for the list resource.
- **Rule**: Ephemeral-resource docs use: required runtime-support note, summary sentence, `Example Usage`, `Argument Reference`, then `Attributes Reference`.
- **Rule**: Function docs use the introduction under `DOCS-STRUCT-008`, `Example Usage`, any additional `Example ...` sections, `Signature`, then `Arguments`. For generated object results, follow with `Return Type` under `DOCS-ARG-013`.

<a name="docs-struct-003"></a>

### DOCS-STRUCT-003: Timeouts section presence
- **Rule**: Include a `Timeouts` section only when the schema defines timeouts for the object.
- **Rule**: In resource and data source docs, list the operations the schema exposes as configurable timeouts, with their actual defaults where defined. A lifecycle method or an internal polling deadline alone is not evidence of a configurable timeout.

<a name="docs-struct-004"></a>

### DOCS-STRUCT-004: Document title heading by doc type
- **Resources** (`website/docs/r/**`): the top-level heading must be `# azurerm_<name>`.
- **Data sources** (`website/docs/d/**`): the top-level heading must be `# Data Source: azurerm_<name>`.
- **List resources** (`website/docs/list-resources/**`): the top-level heading must be `# List resource: azurerm_<name>`.
- **Ephemeral resources** (`website/docs/ephemeral-resources/**`): the top-level heading must be `# Ephemeral: azurerm_<name>`.
- **Functions** (`website/docs/functions/**`): the top-level heading must be `# Function: <name>`.

<a name="docs-struct-005"></a>

### DOCS-STRUCT-005: Summary sentence must appear directly below the title
- **Rule**: Immediately below the top-level heading, or immediately after any required doc-type runtime-support note, the page MUST include a short summary sentence.
- **Rule**: Resource docs MUST use the canonical resource summary style defined by `DOCS-WORD-003` (for example `Manages ...`).
- **Rule**: Data source docs MUST use the canonical data source summary style defined by `DOCS-WORD-003` (for example `Gets information about ...`).
- **Rule**: List-resource docs MUST use the canonical list-resource summary style defined by `DOCS-WORD-003` (for example `Lists ... resources.`).
- **Rule**: Ephemeral-resource docs MUST use the canonical ephemeral-resource summary style defined by `DOCS-WORD-003` (for example `Use this to access information about an existing ...`).
- **Rule**: Function docs MUST use the canonical function summary style defined by `DOCS-WORD-003` (for example `Takes ...` or another implementation-backed function behavior sentence).

<a name="docs-struct-007"></a>

### DOCS-STRUCT-007: Ephemeral-resource runtime support note
- **Scope**: ephemeral-resource docs under `website/docs/ephemeral-resources/**`.
- **Rule**: Ephemeral-resource docs MUST include the exact runtime-support note `~> **Note:** Ephemeral Resources are supported in Terraform 1.10 and later.` immediately below the title and before the summary sentence.

<a name="docs-struct-008"></a>

### DOCS-STRUCT-008: Function introduction and runtime support note
- **Scope**: function docs under `website/docs/functions/**`.
- **Rule**: On generated revisions start with the function description directly below the heading. Preserve any implementation-backed behavioral note after the summary. Do not insert or require the former runtime-support note.
- **Rule**: Only on handwritten revisions under `DOCS-EVID-003`, require `~> **Note:** Provider-defined functions are supported in Terraform 1.8 and later, and are available from version 4.0 of the provider.` immediately below the title and before the summary.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Compare the [former introduction][function-handwritten] with the generated [description and caveat][function-scalar-page] and [description alone][function-object-page].

---

## Formatting

<a name="docs-fmt-001"></a>

### DOCS-FMT-001: Canonical section intro lines
- Under `## Arguments Reference`: `The following arguments are supported:`
- Under `## Attributes Reference`: `In addition to the Arguments listed above - the following Attributes are exported:`
- Under `## Argument Reference` for list-resource docs: `This list resource supports the following arguments:`
- Under `## Argument Reference` for ephemeral-resource docs: `The following arguments are supported:`
- Under `## Attributes Reference` for ephemeral-resource docs: `The following attributes are exported:`

<a name="docs-fmt-002"></a>

### DOCS-FMT-002: Backticks for arguments and values
- **Rule**: Always use backticks around argument/attribute names (for example `resource_group_name`).
- **Rule**: Always use backticks around specific values/enums (for example `Standard`, `Premium`).

<a name="docs-fmt-003"></a>

### DOCS-FMT-003: Use the most specific code fence language
- **Rule**: Code fences should use the most specific language that matches the snippet.
- **Rule**: Terraform configuration snippets MUST use `hcl` fences except for generated function examples, which use `terraform` under `DOCS-EX-025`.

<a name="docs-fmt-004"></a>

### DOCS-FMT-004: Outer fences must contain nested code fences safely
- **Rule**: A code block containing a nested triple-backtick code block MUST use four backticks for its outer opening and closing fences.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] illustrate four-backtick Markdown wrappers around documentation containing HCL. The exact outer length is toolkit policy, not a requirement on standalone HCL fences.

---

## Import (resources)

<a name="docs-imp-001"></a>

### DOCS-IMP-001: Import example correctness
- **Scope**: resources only.
- **Rule**: The ID in `terraform import` must match the string accepted by the managed resource's effective importer in the target checkout. Structured Resource Identity fields and the ID stored after import are not by themselves proof of the CLI input format.
- **Rule**: If the import ID shape cannot be proven from code, do not guess (see DOCS-EVID-001).

<a name="docs-imp-002"></a>

### DOCS-IMP-002: Import section must include standard wording and example
- **Scope**: resources only.
- **Rule**: Import section MUST include a resource-specific sentence of the form:
  - `A <Resource Name> can be imported using the `resource id`, e.g.`
  - Use `An` instead of `A` when `<Resource Name>` starts with a vowel.
  - `<Resource Name>` should match the resource name used in the page’s summary sentence (see `DOCS-WORD-003`) and should be singular.
- **Rule**: Import section MUST include a `shell` fenced block containing a `terraform import <resource_address> <resource_id>` example.

<a name="docs-imp-003"></a>

### DOCS-IMP-003: Import example determinism (stubs and placeholders)
- **Scope**: resources only.
- **Rule**: The import command MUST use the `.example` instance name, for example: `terraform import azurerm_<type>.example <resource_id>`.
- **Rule**: The subscription ID in the example resource ID MUST be the all-zeros stub: `00000000-0000-0000-0000-000000000000`.
- **Rule**: Name-like placeholder segments in the example resource ID MUST be mechanically derived from the preceding path key to avoid AI-invented values.
  - **Algorithm**:
    1) when an ARM ID path includes a key/value pair like `.../<key>/<value>...`, set `<value>` to `<singular(key)>1`
    2) `singular(key)` is `key` with a trailing `s` removed when present
    3) preserve the key's casing in the derived name (for example `customDomains` -> `customDomain1`)
  - **Special-cases**:
    - `resourceGroups/<value>` MUST use `resourceGroup1`

---

## Schema shape parity

<a name="docs-shape-001"></a>

### DOCS-SHAPE-001: Block vs inline vs map parity
- **Rule**: Docs must match the schema's structural shape.
- **Rule**: Match singleton versus repeated blocks and list versus set access in examples. Verify that a referenced child is returned for that configuration before assuming it exists at index zero. Do not index a set.
- If schema defines a nested block (commonly `TypeList`/`TypeSet` with `Elem: &Resource{Schema: ...}` and `MaxItems: 1`), docs must describe a `${block}` block and list nested fields under a "A `${block}` block supports the following:" section.
- If schema defines a scalar/inline field (`TypeString`/`TypeBool`/`TypeInt`/etc.), docs must not describe it as a block and must not document nested subfields.
- If schema defines a map (`TypeMap`), docs must describe it as a map (not a block).

<a name="docs-shape-005"></a>

### DOCS-SHAPE-005: Primitive list/set parity
- **Rule**: If schema defines a list/set of primitives (for example `TypeList`/`TypeSet` with `Elem: &schema.Schema{Type: schema.TypeString}` or other primitive types), docs must describe it as a list/set of values.
- **Rule**: Docs must not describe a primitive list/set as a nested block with named subfields.

<a name="docs-shape-002"></a>

### DOCS-SHAPE-002: Block placement and phrasing by section
- **Rule**: Block arguments belong under `## Arguments Reference`.
  - Bullet: ``* `<block>` - (Optional) A `<block>` block as defined below.`` (use `(Required)` when required)
  - Subsection heading: `A `<block>` block supports the following:`
- **Rule**: Block attributes belong under `## Attributes Reference`.
  - Bullet: ``* `<block>` - A `<block>` block as defined below.``
  - Subsection heading: `A `<block>` block exports the following:`

<a name="docs-shape-003"></a>

### DOCS-SHAPE-003: Indefinite article for block headings
- **Rule**: Use `An` when the block name starts with `a`, `e`, `i`, `o`, or `u` (after stripping backticks); otherwise use `A`.

<a name="docs-shape-004"></a>

### DOCS-SHAPE-004: Block subsections placement and ordering
- **Rule**: Block subsections must appear after all top-level bullets for their section.
- **Rule**: When multiple block subsections exist within a section, they must be ordered alphabetically by block name.

<a name="docs-shape-006"></a>

### DOCS-SHAPE-006: Nested block argument ordering (Arguments Reference)
- **Scope**: nested field bullets inside a block subsection under `## Arguments Reference` (i.e. under `A `<block>` block supports the following:`).
- **Rule**: In each block, list required arguments alphabetically, then optional arguments alphabetically. Do not apply top-level ID, `location`, or `tags` exceptions inside a block.
- **Rule**: Required vs optional MUST be derived from the nested schema (do not guess).
- **Rule**: Any note blocks that apply to a nested field MUST remain directly attached to that field when reordering.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Block Arguments` specifies two alphabetical groups.

<a name="docs-shape-007"></a>

### DOCS-SHAPE-007: Directional block references must match subsection position
- **Scope**: block references inside block subsections (for example nested bullets that describe another documented block subsection in the same page section).
- **Rule**: When directional wording is used for a referenced block subsection in the same section, `as defined above` MUST be used when the referenced block subsection appears earlier in that section, and `as defined below` MUST be used when the referenced block subsection appears later in that section.
- **Rule**: This does not change the canonical top-level block bullet pattern under `## Arguments Reference` or `## Attributes Reference`, which continues to use `as defined below`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to make subsection cross-references deterministic after block reordering
  - Enforced by this repository's docs contract rather than a clearly codified upstream wording rule

<a name="docs-shape-008"></a>

### DOCS-SHAPE-008: Block subsection separators
- **Scope**: `## Arguments Reference` and `## Attributes Reference`.
- **Rule**: Insert `---` immediately before the first block subsection heading that follows the top-level bullet list.
- **Rule**: Insert `---` between adjacent block subsections.
- **Rule**: Do not insert `---` between ordinary top-level argument or attribute bullets.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to keep nested block sections visually stable and patch-ready during audits
  - Companion guidance and audits in this repository rely on this separator pattern for consistent rewrites

---

## Examples

<a name="docs-ex-000"></a>

### DOCS-EX-000: Examples must be functional
- **Rule**: Examples MUST be functional for their intended scenario.
- **Rule**: Apply `DOCS-EX-003` to resource setup and `DOCS-EX-022` to data source lookups and their results. Select by page type, not by an auxiliary block in the example.
- **Rule**: List-resource examples must be functional for a list query scenario and use Terraform `list` blocks rather than `resource` or `data` blocks for the primary example.
- **Rule**: Ephemeral-resource examples must be functional for an ephemeral read scenario and use Terraform `ephemeral` blocks rather than `resource` or `data` blocks for the primary documented object.
- **Rule**: Function examples must be functional for a provider-defined function scenario and call the documented function through `provider::azurerm::<name>(...)`.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples`
  - The `Resources` and `Data Sources` subsections distinguish a clean resource plan from an existing-object lookup. Other page types follow `DOCS-EX-023` through `DOCS-EX-025`.

<a name="docs-ex-001"></a>

### DOCS-EX-001: Terraform configuration fences in examples
- **Scope**: fenced Terraform configuration blocks under headings that start with `Example` (e.g. `## Example Usage`, `## Example ...`).
- **Rule**: Apply `DOCS-FMT-003` to configuration examples. The generated function exception does not apply to handwritten pages.
- **Out of scope**: code blocks outside `Example*` headings.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Code Fences`
  - That guidance specifies `hcl` for resources and data sources and explicitly excludes functions. See `DOCS-EX-025` for the generated convention.

<a name="docs-ex-002"></a>

### DOCS-EX-002: Example Terraform CLI fences must be `shell` or `shell-session`
- **Scope**: fenced CLI blocks under headings that start with `Example`.
- **Rule**: CLI examples MUST use `shell` (single command) or `shell-session` (prompt/output transcript).

<a name="docs-ex-003"></a>

### DOCS-EX-003: Resource examples must be self-contained
- **Scope**: resource docs under `website/docs/r/**`.
- **Rule**: `Example Usage` must plan cleanly as copied. Include the functional setup of the resource's basic acceptance scenario, including its dependencies. Follow the actual configuration and helpers, not just a test name. Keep required inputs and prerequisites, not test harness setup, template substitutions, or unrelated optional features (`DOCS-EX-006`, `DOCS-EX-008`).
- **Rule**: Resolve every Terraform reference in that configuration. Additional examples may reuse explicitly shared setup from `Example Usage`, not declarations from unrelated alternatives or tests. Repair missing declarations transitively under `DOCS-EX-020` without deleting the example or inventing literals.
- **Auditor behavior**: Identify the missing prerequisite or broken reference. Accept equivalent working setup; a different label, a missing test, or an optional argument appearing in a test alone does not prove a defect. Apply `DOCS-EVID-001` to unverified requirements.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples` → `Resources` requires a clean plan, all references declared, and the basic test setup including dependencies. [`guide-new-resource.md`][guide-new-resource] illustrates adapting the test configuration for publication.

<a name="docs-ex-020"></a>

### DOCS-EX-020: Example self-containedness must be transitive
- **Scope**: resource Example Terraform configuration blocks (`## Example*`) in `website/docs/r/**`.
- **Rule**: When you add missing `resource`/`data`/`module` declarations to satisfy `DOCS-EX-003`, you MUST ensure the resulting Example is fully runnable:
  - Newly added declarations MUST include all schema-required arguments/blocks for those objects (see `DOCS-EX-011`).
  - Resolve references introduced by newly added declarations in the same example or its shared setup (`DOCS-EX-003`).
  - Repeat until there are no undeclared references (transitive closure).
- **Rule**: Do not stop after fixing only the first-level missing reference if doing so leaves the Example non-functional.
- **Guardrail**: if you cannot complete transitive self-containedness without guessing due to missing workspace evidence, record an Observation and cite `DOCS-EVID-001`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to prevent partial self-containedness fixes that still leave Example blocks unrunnable
  - Enforced for deterministic docs audits in this repository

<a name="docs-ex-021"></a>

### DOCS-EX-021: Preserve reference semantics in examples
- **Scope**: resource Example Terraform configuration blocks (`## Example*`) in `website/docs/r/**`.
- **Rule**: Do not change an argument value from a Terraform reference to a literal (or from a literal to a reference) as a convenience workaround unless schema/implementation evidence proves the replacement is correct and intended.
  - Examples of Terraform references: `azurerm_*.example.*`, `data.*.*`, `module.*`.
  - Examples of problematic "convenience" rewrites: replacing a reference with a plausible-looking hostname/domain string, or removing a reference entirely.
- **Default behavior**: preserve the original reference intent and make the Example self-contained by declaring the referenced object(s) per `DOCS-EX-003`/`DOCS-EX-020`.
- **Guardrail**: if evidence is insufficient to justify switching between a reference and a literal, do not guess; record an Observation per `DOCS-EVID-001`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to stop Example repairs from inventing plausible-looking literal values that drift from real provider behavior
  - Works with `DOCS-EVID-001` to keep example rewrites evidence-based

<a name="docs-ex-019"></a>

### DOCS-EX-019: Do not replace Terraform references with invented literals
- **Scope**: resource Example Terraform configuration blocks (`## Example*`) in `website/docs/r/**`.
- **Rule**: When fixing Example self-containedness or undeclared references, you MUST NOT replace Terraform references (for example `azurerm_*.example.*`, `data.*.*`, `module.*`) with invented literal string values (for example `"example.foo.azure.com"`) as a shortcut.
- **Required remediation**: declare the missing referenced `resource`/`data`/`module` blocks on the same doc page (see `DOCS-EX-003`).
- **Exception**: you may replace a reference with a literal only when schema/implementation evidence proves the literal value form and constraints deterministically and the Example is explicitly teaching a literal value scenario (see `DOCS-EX-010`/`DOCS-EX-016`). Otherwise record an Observation per `DOCS-EVID-001`.
- **Independence**: this rule is independent of `DOCS-EX-004`/`DOCS-EX-018`; preserving existing required `depends_on` and example-adjacent notes remains mandatory.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added after repeated docs-audit failure modes where undeclared references were replaced with invented strings instead of real declarations
  - Reinforces `DOCS-EX-003` and `DOCS-EX-021` with a concrete prohibited shortcut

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

<a name="docs-ex-006"></a>

### DOCS-EX-006: Example minimalism
- **Rule**: Examples should include only required arguments by default.
- **Exception**: include optional arguments only when required for validity (schema/diff-time constraints) or to demonstrate the example’s stated scenario.

<a name="docs-ex-007"></a>

### DOCS-EX-007: Example naming convention (nit-level)
- **Rule**: Use `example-` for literal object names in resource and data source examples where field validation allows it, including names used to locate an existing object. Otherwise use a simple valid value (`DOCS-EX-015`/`DOCS-EX-016`). Terraform block labels are covered separately by `DOCS-EX-013`.
- **Auditor behavior**: A valid literal differing only in prefix or type-derived suffix is an Observation, not an Issue or a failed validity check. Suggest the preferred value only if valid for that field and scenario. If the literal violates an actual constraint, report the violation under `DOCS-EX-016` instead, without a second naming nit. Apply `DOCS-EVID-001` to uncertain values.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples` → `Resources` and `Data Sources` uses the same prefix for created and looked-up objects. The nit severity and deterministic suffix are local review policy.

<a name="docs-ex-008"></a>

### DOCS-EX-008: Examples must not include `terraform` or `provider` blocks
- **Scope**: resource docs under `website/docs/r/**`, data source docs under `website/docs/d/**`, list-resource docs under `website/docs/list-resources/**`, and ephemeral-resource docs under `website/docs/ephemeral-resources/**`.
- **Rule**: Example Terraform configuration blocks for those doc types must not include a `terraform { ... }` block or a `provider { ... }` block.
- **Rule**: Function docs under `website/docs/functions/**` may include a `provider "azurerm"` block when needed to make the provider-defined function example runnable.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples`
  - That guidance says resource and data source examples should not define a `terraform` or `provider` block

<a name="docs-ex-009"></a>

### DOCS-EX-009: Example HCL must be syntactically valid
- **Rule**: Example Terraform configuration blocks must be valid HCL (balanced braces, correct block structure, no obvious truncation).

<a name="docs-ex-010"></a>

### DOCS-EX-010: Example values must satisfy schema/implementation constraints
- **Rule**: Example values must satisfy naming/value constraints expressed by schema validations (`ValidateFunc`, enum validations like `validation.StringInSlice`, etc.) and any clearly enforceable diff-time rules.
- **Rule**: When local implementation-backed or acceptance-test-backed example evidence exists for an Example's field names, object keys, map keys, casing, or literal shape, the docs Example MUST preserve that proven spelling/casing/shape rather than inventing an alternative derived from SDK or API naming.
- **Rule**: For map or object literals shown in docs Examples, treat acceptance-test-backed HCL and implementation-backed example HCL as authoritative evidence for user-facing key casing when those examples are present in the current review or writing scope.
- **Rule**: When the docs Example and local acceptance-test-backed or implementation-backed HCL both demonstrate the same user-facing Terraform argument as a map or object literal, compare the keys directly for spelling and casing parity. A mismatch such as `FooBar` versus `fooBar` on that same argument is invalid even when both spellings might look plausible in isolation.
- **Rule**: For this parity check, acceptance-test-backed HCL is sufficient evidence of the intended user-facing key names for the same argument; do not require separate API-layer proof before treating the docs mismatch as invalid.
- **Rule**: If validity cannot be proven from schema/implementation evidence, do not guess compliant values (see DOCS-EVID-001).

<a name="docs-ex-011"></a>

### DOCS-EX-011: Examples must include all schema required arguments
- **Rule**: Each Example Terraform configuration block for the primary object being documented must include all schema required arguments/blocks for that object.
- **Rationale**: examples must be copy/pasteable and should not fail due to missing required inputs.

<a name="docs-ex-012"></a>

### DOCS-EX-012: Example sections must remain copy/pasteable Terraform
- **Rule**: Do not delete or convert "Example …" Terraform configuration blocks into prose. An `Example*` section must contain copy/pasteable Terraform configuration.
- **Rule**: Do not remove an `Example*` section (or its fenced Terraform configuration block) as a remediation for self-containedness or other example failures.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to prevent audits from resolving broken examples by collapsing them into prose
  - Keeps `Example*` sections aligned with the repository's copy/pasteable-example expectation

<a name="docs-ex-013"></a>

### DOCS-EX-013: Example instance name convention (style)
- **Rule**: Generally, the resource/data source/list-resource/ephemeral-resource instance name in examples should be `example`.
- **Severity**: deviations are typically style-level and should not, by themselves, make a page invalid.

<a name="docs-ex-014"></a>

### DOCS-EX-014: Avoid multiple examples when possible
- **Rule**: Avoid multiple examples unless a specific configuration is particularly difficult to configure.
- **Rule**: If many complex examples are needed, prefer using the repository `examples/` folder instead of expanding the docs page.
- **Rule**: List-resource docs may use multiple examples when they are showing distinct query scopes such as subscription-wide and narrowed query configurations.
- **Rule**: For distinct function scenarios, follow `DOCS-EX-025`.

<a name="docs-ex-022"></a>

### DOCS-EX-022: Data source examples must show the lookup result
- **Scope**: data source docs under `website/docs/d/**`.
- **Rule**: Look up an existing object using only the inputs needed for the selected lookup. Do not create the target. Include a Terraform `output` whose `value` shows a result of that documented `data` instance.
- **Rule**: Trace the expression, including any local values, to the lookup. A literal, an unrelated instance, or an output that only repeats a configured selector does not demonstrate a result. Accept any suitable returned value, not just `id`. Verify the field, collection access, and sensitivity under `DOCS-EVID-002`, `DOCS-SHAPE-001`, and `DOCS-SEC-001`.
- **Auditor behavior**: Report a missing or demonstrably unrelated result as an Issue even if the lookup inputs are valid. The complete example alone can prove an absent output (`DOCS-EVID-001`). For a correction, use a verified non-sensitive result from the actual instance. If no such field can be established, identify the missing evidence rather than guessing an attribute or exposing a secret.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples` → `Data Sources` requires lookup arguments plus an output showing the result. [`guide-new-data-source.md`][guide-new-data-source] creates the target for testing but uses an existing name and returns the ID in the reference example.

<a name="docs-ex-023"></a>

### DOCS-EX-023: List-resource examples must demonstrate list queries
- **Scope**: list-resource docs under `website/docs/list-resources/**`.
- **Rule**: The primary example blocks in list-resource docs MUST use Terraform `list "azurerm_<name>" "example"` syntax for the documented list resource.
- **Rule**: List-resource examples should demonstrate the intended query scopes of the list resource, such as the default subscription-wide query and any supported narrowed query configuration.
- **Rule**: Do not model the primary example as a `resource` or `data` block when the page is documenting a list resource.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] under `Add documentation for this List Resource`
  - The upstream example there uses `list "azurerm_network_profile" "example"` blocks and shows multiple query-scope examples for the list resource

<a name="docs-ex-024"></a>

### DOCS-EX-024: Ephemeral-resource examples must demonstrate ephemeral reads
- **Scope**: ephemeral-resource docs under `website/docs/ephemeral-resources/**`.
- **Rule**: The primary example blocks in ephemeral-resource docs MUST use Terraform `ephemeral "azurerm_<name>" "example"` syntax for the documented ephemeral resource.
- **Rule**: Ephemeral-resource examples may include resource and data source blocks needed to source the ephemeral query inputs, but the primary documented object must remain an `ephemeral` block.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The tracked upstream contributor docs do not currently expose a dedicated contributor topic for ephemeral-resource reference pages
  - Upstream provider docs under `hashicorp/terraform-provider-azurerm/website/docs/ephemeral-resources/key_vault_secret.html.markdown`
  - Upstream provider docs under `hashicorp/terraform-provider-azurerm/website/docs/ephemeral-resources/key_vault_certificate.html.markdown`

<a name="docs-ex-025"></a>

### DOCS-EX-025: Function examples must call provider-defined functions
- **Scope**: function docs under `website/docs/functions/**`.
- **Rule**: Function examples MUST call the documented function using `provider::azurerm::<name>(...)` syntax. Check the inputs in declaration order and verify any result comments, outputs, or attribute access against the public result.
- **Rule**: On generated revisions require a corresponding `.tf` input for each example and a `terraform` fenced example for each input. Keep copyright headers out of these inputs. Compare the Terraform content separately from heading directives: `#> ## Example - Import` supplies a heading outside the fence, not a Terraform comment inside it.
- **Rule**: Function docs may include additional example sections such as import-oriented examples when the function is specifically useful there.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The [example header exclusion][function-example-policy] applies to direct inputs. Compare the [import input][function-import-input] with its [rendered heading][function-scalar-page] and the [provider and outputs][function-object-page].

<a name="docs-ex-015"></a>

### DOCS-EX-015: Deterministic example name value derivation (nit-level)
- **Scope**: Example Terraform configuration blocks (`## Example*`).
- **Rule**: When proposing or applying a rename, use the prefix from `DOCS-EX-007` and derive the suffix from the object being named. For a block's `name`, use its Terraform type without `azurerm_`, replacing underscores with hyphens. For another object's name in a lookup argument, use that object's type when established (for example `resource_group_name` → `example-resource-group`), not the type of the object being queried.
- **Clarification (mandatory)**: for `name` arguments inside Example HCL blocks, the default value MUST use the **full** owning block's Terraform type suffix (not an abbreviated last segment).
  - Do NOT truncate to the last underscore-delimited segment.
  - Synthetic example: `azurerm_foo_bar_baz` -> `example-foo-bar-baz` (not `example-baz`).
- **Clarification (mandatory)**: this applies to **all** Example blocks on the page, including auxiliary/scaffolding blocks added for self-containedness.
  - Do NOT base an auxiliary block's `name` on the primary resource's type or scenario wording.
  - Synthetic example: if an Example includes both `azurerm_foo_widget` (primary) and `azurerm_bar_dependency` (auxiliary), use `example-foo-widget` and `example-bar-dependency` respectively (not `example-foo-widget-dependency`).
- **Writer behavior**: Apply this derivation when creating or renaming literal names, including in scaffolding. Preserve references, required distinctions between objects, and lookup targets. Do not change a valid name solely because an unrelated field changed.
- **ValidateFunc-safe fallback**: if schema/implementation evidence shows the preferred value would be invalid, derive a deterministic value that satisfies all proven constraints (allowed characters, separators, casing, and length bounds).
  - Separator selection must be evidence-driven:
    - Prefer `-` when allowed.
    - Otherwise prefer `_` when allowed.
    - Otherwise use no separator when separators are forbidden.
  - Apply proven character/casing constraints:
    - Remove or replace disallowed characters using only transformations justified by evidence.
    - If evidence requires lowercase/uppercase, apply it.
  - Apply proven length constraints:
    - If a maximum length is proven, truncate from the right to fit.
    - If a minimum length is proven and the derived value is shorter, pad deterministically using only characters proven valid by evidence (prefer `1` if digits are allowed; otherwise `a` if letters are allowed).
  - Guardrail: if you cannot determine the allowed character set/separators/length bounds from schema/implementation evidence, or cannot satisfy constraints deterministically (for example a complex regex requirement), do not guess a renamed value (see DOCS-EVID-001).
- **Severity**: this is a nit-level compliance rule and must not, by itself, make a page invalid.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to make example-name fixes deterministic across `/code-review-docs` and `/docs-writer`
  - Helps avoid ad hoc renames that vary from run to run when multiple valid-looking names are possible

<a name="docs-ex-016"></a>

### DOCS-EX-016: Example values must respect ValidateFunc constraints
- **Scope**: Example Terraform configuration blocks (`## Example*`).
- **Rule**: If schema/implementation evidence constrains a string value (for example via `ValidateFunc`, regex, length bounds, charset restrictions, or an enum), any example value violating that constraint is invalid and must be fixed.
- **Example**: if evidence forbids hyphens for a field value, any example value containing `-` is invalid.

---

## Notes

<a name="docs-note-001"></a>

### DOCS-NOTE-001: Note markers must match severity
- `-> **Note:**` informational / guidance
- `~> **Note:**` important operational guidance / pitfalls
- `!> **Note:**` high-impact caution / irreversible or risky actions

<a name="docs-note-002"></a>

### DOCS-NOTE-002: Required conditional notes must be documented
- **Rule**: In resource docs, document cross-field requirements that affect valid configuration as notes. Follow schema constraints, diff-time validation, and implicit compatibility checks. Distinguish an omitted block, an empty block, and explicit `false` or `0` where the implementation treats them differently. Verify each nested condition independently. For other page types apply `DOCS-NOTE-009`.
- **Rule**: If a note claims a requirement (e.g. ordering/`depends_on`), the example must match it.

<a name="docs-note-005"></a>

### DOCS-NOTE-005: Conditional requirements must use `~> **Note:**`
- **Rule**: Notes describing conditional requirements/conflicts/compatibility rules that prevent configuration errors MUST use `~> **Note:**` (not `->`).

<a name="docs-note-006"></a>

### DOCS-NOTE-006: ForceNew guidance must use `~> **Note:**`
- **Rule**: Notes warning about ForceNew-related behavior (or guidance intended to prevent ForceNew surprises) should use `~> **Note:**`.

<a name="docs-note-003"></a>

### DOCS-NOTE-003: Note formatting
- **Rule**: Markdown note blocks must use the exact format: `(->|~>|!>) **Note:** <text>`. The plain-text YAML description under `DOCS-FM-004` is not a Markdown note block.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Notes`
  - That guidance says note blocks should follow the exact format `(->|~>|!>) **Note:**`

<a name="docs-note-004"></a>

### DOCS-NOTE-004: Note correctness
- **Rule**: Note content must not contradict schema/implementation behavior.
- **Rule**: If a note states a requirement, the schema/implementation must support it; otherwise rewrite/remove the claim.

<a name="docs-note-007"></a>

### DOCS-NOTE-007: Do not document breaking changes as notes
- **Rule**: Do not preview a breaking change in a field note. Minor-version breaking changes belong at the top of the provider changelog. On file-based revisions, follow the [provider changelog contract](./provider-changelog-compliance-contract.instructions.md); the provider catalog controls placement, not a manual edit to release history. Major-version changes follow `DOCS-DEPR-003`. A page-level warning under `DOCS-DEPR-002` is not a field note.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Notes` specifies placement. [`maintainer-merging.md`][maintainer-merging] specifies source-branch entries and the provider's `.changeloggy.hcl` orders release groups.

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
  - The [generated function page][function-scalar-page] separates the behavioral caveat from the concise parameter list.
  - Added to keep `/code-review-docs` and `/docs-writer` deterministic and prevent drift toward over-explained non-resource docs

---

## Arguments Reference

<a name="docs-arg-001"></a>

### DOCS-ARG-001: Schema parity (no invented or missing fields)
- **Rule**: Use exact public keys in arguments, blocks, nested fields, attributes, references, and examples. Keep shipped abbreviations and use the actual spelling of new keys. Never expand a key in HCL to satisfy a naming preference. Apply `DOCS-DEPR-*` to proven transitions, not abbreviations or package moves.
- **Rule**: Docs must cover schema-exposed arguments/blocks that materially affect configuration validity.

<a name="docs-arg-002"></a>

### DOCS-ARG-002: Required vs optional ordering
- **Scope**: Top-level Arguments Reference on resource and data source pages, typed or untyped. A child object has its own top-level list. Use `DOCS-SHAPE-006` inside blocks.
- **Rule**: After resolving `DOCS-DEPR-*`, list each configurable argument or block except `tags` once, in the first applicable group. Keep attached notes with their bullets. Exclude computed-only outputs.
  1) arguments that form this resource or data source's own ID, as verified under `DOCS-ARG-010`. List the argument supplying the last user-specified ID segment first (for example, `name` then `resource_group_name`, or `name` then `parent_resource_id`).
  2) `location`, if it is an argument and was not already listed
  3) remaining required arguments (alphabetical)
  4) optional arguments (alphabetical)
- **Rule**: When `tags` is an argument, list it last in the Arguments Reference.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` -> `Ordering`
  - That guidance defines ID-segment ordering, `location`, required arguments, then optional arguments with `tags` last

<a name="docs-arg-012"></a>

### DOCS-ARG-012: List-resource query arguments should be ordered alphabetically
- **Scope**: list-resource docs under `website/docs/list-resources/**`.
- **Rule**: Query arguments in list-resource docs should be ordered alphabetically.
- **Rule**: If the list-resource config schema marks an argument as required, keep required arguments first and then order within required and optional groups alphabetically.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] shows `resource_group_name` before `subscription_id` in the list-resource `Argument Reference`
  - List-resource query config documents filters rather than resource identity fields, so the resource/data-source ID ordering pattern does not apply directly

<a name="docs-arg-013"></a>

### DOCS-ARG-013: Match the function signature, arguments, and result
- **Scope**: function docs under `website/docs/functions/**`.
- **Rule**: `## Signature` must show the unqualified name, parameter names and types in declaration order, and actual return type in a `text` fence. Under `## Arguments`, list each parameter once in that order as a numbered item with its name, type, and concise description.
- **Rule**: For a generated object result, `## Return Type` must list exactly the declared attributes and their types, including collection element types. Do not apply resource attribute ordering. A scalar result needs no separate section. For other shapes verify the result against `Definition` without inventing a section format.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Compare the [string definition][function-scalar] and [string page][function-scalar-page] with the [object definition][function-object] and [object page][function-object-page].

<a name="docs-arg-003"></a>

### DOCS-ARG-003: ForceNew behavior must be documented
- **Rule**: For `ForceNew: true` arguments, include the standard ForceNew sentence (see DOCS-WORD-001).
- **Rule**: For conditional replacement only, describe the proven transition and direction in a resource note (`DOCS-NOTE-006`), not as unconditional replacement. A test that permits replacement does not prove what triggers it.

<a name="docs-arg-010"></a>

### DOCS-ARG-010: ID-segment ordering must be evidence-based
- **Rule**: Trace the registered object's Create, Read, or importer to the ID path and the arguments supplying it. Distinguish a parent ID from an unrelated reference or filter. Skip fixed segments and provider-supplied values. Treat a composite parent ID as one argument; do not unpack it into invented inputs.
- **Rule**: Put the argument supplying the last user-specified segment first (often `name`), then the remaining distinct ID arguments in path order from the root toward the child. Use this order on new and existing pages. With no user-supplied ID segments, start at the next applicable group in `DOCS-ARG-002`. Do not promote fields by spelling alone.
- **Auditor behavior**: For an incorrect order, cite the implementation mapping and give the exact corrected sequence. If the mapping is unresolved, identify the evidence gap under `DOCS-EVID-001`, not an ordering Issue.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] specifies the last user-supplied segment first. Ordering the remaining arguments by ID path is the toolkit tie-break, not an additional upstream requirement.

<a name="docs-arg-008"></a>

### DOCS-ARG-008: Argument descriptions must be concise
- **Rule**: Argument descriptions should be concise and avoid excessive detail or external links.
- **Rule**: In resource docs, if more detail is needed, use a note block under the argument.
- **Rule**: In data source docs, keep the bullet short and limited to explaining what the field is; do not add field-level note blocks or extended caveats.
- **Rule**: Core argument semantics should remain in the bullet when they read cleanly, including the field definition, `Possible values are ...`, and `Defaults to ...` when applicable.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Companion guidance in `.github/instructions/documentation-guidelines.instructions.md`
  - Contract rule `DOCS-NOTE-009` for data source field-level note prohibition

<a name="docs-arg-011"></a>

### DOCS-ARG-011: Argument bullet concision is semantic, not numeric
- **Rule**: Each argument bullet description MUST remain concise and field-definitional, but sentence count alone is not a compliance criterion.
- **Rule**: Keep core argument semantics in the bullet when applicable: the field definition, `Possible values are ...`, `Defaults to ...`, and the standard ForceNew sentence. These required standard sentences do not make a bullet non-compliant merely because their combined count exceeds two sentences.
- **Rule**: In resource docs, supplemental caveats, conditional requirements, setup instructions, rationale, examples, external guidance, or multi-paragraph explanations MUST be moved into an inline note under the argument (see DOCS-ARG-008 and DOCS-NOTE-003).
- **Rule**: In data source docs, field-level note blocks are prohibited (see DOCS-NOTE-009); keep the bullet concise, short, and focused on what the field is.
- **Auditor behavior**: Do not emit an Issue based only on the number of sentences. A `DOCS-ARG-011` Issue MUST identify the specific non-core content that makes the bullet excessive and should move to a note or be removed.
- **Placement**: In resource docs, the note block MUST appear immediately under the argument bullet it applies to (do not move this content into a separate “Notes” section, and do not leave it embedded in the bullet).
- **Marker**: In resource docs, use `-> **Note:**` for informational setup/background. Use `~> **Note:**` when the note describes a conditional requirement/conflict that affects valid configuration.

Example (rewrite long bullet to bullet + note):
- Before (non-compliant):
  - ``* `foo_id` - (Optional) The ID of the related resource. If you are using a managed DNS service ...``
- After (compliant):
  - ``* `foo_id` - (Optional) The ID of the related resource.``
  - `-> **Note:** If you are using a managed DNS service, you may need to delegate your DNS zone; otherwise validate by creating the required DNS records manually.`
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` -> `Descriptions` requires concise descriptions and directs additional detail into notes
  - That same guidance requires standard sentences for constrained possible values, defaults, and ForceNew behavior, and its examples show multiple required semantic sentences remaining in argument bullets
  - Companion guidance in `.github/instructions/documentation-guidelines.instructions.md` keeps core semantics in the bullet and moves only supplemental caveats into notes

<a name="docs-arg-009"></a>

### DOCS-ARG-009: ForceNew sentence placement
- **Scope**: resources only.
- **Rule**: When present, the ForceNew sentence must appear at the end of the argument description.

<a name="docs-arg-006"></a>

### DOCS-ARG-006: ForceNew sentence scope (resources vs data sources)
- **Rule**: Resource docs must use the ForceNew sentence for `ForceNew: true` fields.
- **Rule**: Data source docs must not use ForceNew wording (data sources do not create resources).
- **Rule**: List-resource docs must not use ForceNew wording (list resources do not create resources).
- **Rule**: Ephemeral-resource docs must not use ForceNew wording (ephemeral resources do not create managed resources).
- **Rule**: Function docs must not use ForceNew wording (functions do not create managed resources).

<a name="docs-arg-007"></a>

### DOCS-ARG-007: Required arguments must be documented
- **Rule**: All schema required arguments/blocks must be documented in Arguments Reference.

<a name="docs-arg-004"></a>

### DOCS-ARG-004: Defaults must be documented
- **Rule**: Use `Defaults to ...` for the effective schema default, including `false` and `0`. Qualify conditional defaults. A child default does not enable an omitted block. Do not present an API-only default, a Read result, or prior state as a schema default.
- **Rule**: Check removal separately from initial omission. For a reset, retention, or clearing claim, trace the plan with prior state when only that input is removed, then any resulting update and Read. `Optional` + `Computed` alone proves none of these outcomes. Do not substitute an explicit empty collection or an unrelated update for removal.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Descriptions` specifies default wording. [`best-practices.md`][best-practices] under `Setting Properties to Optional + Computed` distinguishes API defaults and explicit clearing. The isolated removal check is a local safeguard.

<a name="docs-arg-005"></a>

### DOCS-ARG-005: Validations must be documented (when constraining user input)
- **Rule**: Describe the accepted Terraform inputs in their public units using `DOCS-WORD-002`. Resolve validator helpers and conversions. Preserve discrete choices, bounds, and exclusions. State only a proven limit when just one bound is known.
- **Rule**: List the supported subset, not every SDK constant. Include `None` if selectable, not when it only represents omission in the API or a computed result. Apply `DOCS-ATTR-003` to outputs.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Descriptions` distinguishes lists, single values, and ranges and shows units with the validated input.

<a name="docs-sec-001"></a>

### DOCS-SEC-001: Distinguish sensitive and write-only values
- **Rule**: `Sensitive` redacts normal Terraform display. It does not by itself encrypt data or exclude it from plans or state. Do not describe ordinary sensitive inputs or computed results as write-only.
- **Rule**: For a write-only resource argument, include `Write-Only` inside the required/optional parentheses. Its value is not persisted in resource state. Do not extend that guarantee to its ordinary version argument or other copies. Write-only arguments require Terraform 1.11 or later.
- **Rule**: Document the actual update trigger and how to change it. Apply `DOCS-ARG-005` to its allowed values and `DOCS-NOTE-002` to pairing and conflicts. Check examples under `DOCS-EX-005` and `DOCS-EX-010` without reproducing secrets.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] shows the label, version requirement, trigger, and update behavior. Distinguishing display from storage in documentation claims is a local safeguard.

---

## Attributes Reference

<a name="docs-attr-001"></a>

### DOCS-ATTR-001: Attributes ordering
- **Rule**: At the top level, list `id` first when exported, then all other attributes alphabetically. For block contents use `DOCS-ATTR-005`.

<a name="docs-attr-002"></a>

### DOCS-ATTR-002: Computed attribute coverage
- **Rule**: Computed attributes surfaced by the schema should be documented.

<a name="docs-attr-003"></a>

### DOCS-ATTR-003: Attribute descriptions must not include defaults/enums
- **Rule**: Attribute descriptions should be concise and must not include possible values or default values (those belong in Arguments Reference).
- **Rule**: Attribute descriptions must not use lifecycle, mutation, or import wording (for example `Creates`, `Updates`, `Deletes`, `Import`, or ForceNew wording); they should describe exported data only.

<a name="docs-attr-004"></a>

### DOCS-ATTR-004: Do not special-case common fields in Attributes Reference
- **Rule**: Do not special-case `name`, `resource_group_name`, `location`, or `tags` under `## Attributes Reference`.
- **Rule**: Apply `DOCS-ATTR-001` to top-level bullets and `DOCS-ATTR-005` independently within each block.

<a name="docs-attr-005"></a>

### DOCS-ATTR-005: Nested block attribute ordering (Attributes Reference)
- **Scope**: nested attribute bullets inside a block subsection under `## Attributes Reference` (i.e. under `A `<block>` block exports the following:`).
- **Rule**: Sort all nested attributes alphabetically within each block, including `id`.
- **Rule**: Any note blocks that apply to a nested attribute MUST remain directly attached to that attribute when reordering.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Block Attributes` orders each subsection independently of the top-level list.

---

## Wording

<a name="docs-word-003"></a>

### DOCS-WORD-003: Resource vs data source summary sentence
- **Rule**: Resource docs should start with an action verb (prefer `Manages ...`).
- **Rule**: Data source docs should start with a retrieval verb (prefer `Gets information about ...`).
- **Rule**: List-resource docs should start with a list verb (prefer `Lists ... resources.`).
- **Rule**: Ephemeral-resource docs should start with `Use this to access information about an existing ...`.
- **Rule**: Function docs should start with an implementation-backed behavior sentence (prefer `Takes ...` for input-transforming functions).
- **Rule**: Data source summary sentences must not use resource-only wording (for example `Manages`, `Creates`, or ForceNew wording).
- **Rule**: List-resource summary sentences must not use resource-only or data-source-only wording (for example `Manages`, `Creates`, or `Gets information about ...`).
- **Rule**: Ephemeral-resource summary sentences must not use managed-resource wording such as `Manages` or `Creates`.
- **Rule**: Function summary sentences must not use resource/data source wording such as `Manages`, `Creates`, or `Gets information about an existing ...`.

<a name="docs-word-004"></a>

### DOCS-WORD-004: `*_enabled` field phrasing
- **Rule**: In resource docs, for boolean fields ending in `_enabled`, prefer: `Whether <thing> is enabled.`
- **Rule**: Apply `DOCS-ARG-004` for the separate default sentence.
- **Rule**: In data source docs, prefer: `Whether <thing> is enabled.`
- **Rule**: Derive `<thing>` from the field name by removing the trailing `_enabled`, replacing underscores with spaces, and wrapping the result in backticks.

<a name="docs-word-001"></a>

### DOCS-WORD-001: ForceNew sentence
- **Rule**: The ForceNew sentence MUST be exactly: `Changing this forces a new resource to be created.`
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` -> `Descriptions`
  - That guidance says ForceNew argument descriptions must end with `Changing this forces a new resource to be created.`

<a name="docs-word-002"></a>

### DOCS-WORD-002: Enum wording
- **Rule**: Use `Possible values are ...`.
- **Single-value case**: use `The only possible value is ...`.
- **Range case**: use `Possible values range between `x` and `y`.` when the validation defines a numeric range.
- **Rule (mandatory rewrite):** replace legacy enum phrasing with the canonical phrasing.
  - Replace `Valid options are` with `Possible values are`.
  - Replace `Valid values are` with `Possible values are`.
  - Replace `Possible values include` with `Possible values are`.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` -> `Descriptions`
  - That guidance defines the canonical wording for enums, single-value constraints, and numeric ranges

<a name="docs-word-005"></a>

### DOCS-WORD-005: Oxford comma for lists
- **Rule**: In reference documentation prose, including enum lists, put a comma before the final `and` or `or` in a series of three or more items. Do not insert a serial comma for two items or apply this prose rule to code syntax.
- **Auditor behavior**: Report a missing Oxford comma as an Issue under `DOCS-EVID-001`. Identify where to insert it without changing the list's values or meaning.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` shows the serial comma in the required three-value wording. This toolkit applies it to prose lists throughout the page.

<a name="docs-word-006"></a>

### DOCS-WORD-006: Use the canonical resource name in section prose
- **Scope**: resource docs under `website/docs/r/**`.
- **Rule**: In `## Attributes Reference`, `## Timeouts`, and `## Import`, prose that refers to the documented resource object MUST use the page's canonical resource name from the summary sentence, not a broader generic service object name.
- **Rule**: The canonical resource name is the singular resource noun phrase used in the summary sentence (for example, from `Manages an Orchestrated Virtual Machine Scale Set ...`, use `Orchestrated Virtual Machine Scale Set`).
- **Rule**: This applies to descriptive phrases such as attribute descriptions, timeout action lines, and import lead-in sentences.
- **Examples**:
  - Prefer `The ID of the Orchestrated Virtual Machine Scale Set.` over `The ID of the Virtual Machine Scale Set.`
  - Prefer `Used when creating the Orchestrated Virtual Machine Scale Set.` over `Used when creating the Virtual Machine Scale Set.`
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to prevent generic service-object wording drift in `Attributes Reference`, `Timeouts`, and `Import`
  - Enforced through this repository's docs contract rather than a clearly codified upstream wording rule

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

---

## Timeouts

<a name="docs-timeout-001"></a>

### DOCS-TIMEOUT-001: Duration readability
- **Rule**: Match the configurable default exactly. For positive whole-minute durations, use hours when divisible by 60, starting at `1 hour`. Otherwise keep minutes. Do not round, use decimal hours, or mix units.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The provider's `internal/tools/document-fmt/data/timeout.go` formats whole hours, including one. `internal/tools/document-fmt/rule/rule_s002_timeouts_section.go` checks the full line against that format. The linter's suggested fix and scaffold text are not the formatting rule.
- **Example rewrites**:
  - `(Defaults to 720 minutes)` → `(Defaults to 12 hours)`
  - `(Defaults to 1440 minutes)` → `(Defaults to 24 hours)`

<a name="docs-timeout-002"></a>

### DOCS-TIMEOUT-002: Timeouts link format
- **Rule**: For new resources, use `https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts`.
- **Rule**: For existing resources, keep the legacy `https://www.terraform.io/language/resources/syntax#operation-timeouts` link to maintain consistency unless updating the section.

<a name="docs-timeout-003"></a>

### DOCS-TIMEOUT-003: New vs existing timeouts link enforcement
- **Rule**: If a documentation page is newly added, any Timeouts section must use the new developer.hashicorp.com link (see DOCS-TIMEOUT-002).
- **Auditor behavior**:
  - If you can determine the docs page is newly added from the available git context, treat a legacy link as an Issue.
  - If the page is existing/modified, treat a legacy link as allowed (no Issue).
  - If you cannot determine new vs existing from available context, record an Observation (not an Issue).

---

## Language

<a name="docs-lang-001"></a>

### DOCS-LANG-001: Fix obvious typos and grammar
- **Rule**: Obvious typos and grammar mistakes in documentation must be fixed.
- **Auditor behavior**: only raise an Issue when the fix is unambiguous and can be provided as an exact patch-ready replacement.

---

## Links

<a name="docs-link-001"></a>

### DOCS-LINK-001: Locale-neutral Microsoft Learn links
- **Rule**: Avoid locale segments like `/en-us/` in documentation URLs unless required.

---

## Deprecations (vNext)

<a name="docs-depr-001"></a>

### DOCS-DEPR-001: Next-major deprecations
- **Rule**: Compare current and target-major behavior on the same registered object and field path. For a soft rename with a replacement supported today, remove the old entry and document the replacement once in its correct order. Update nested descriptions, notes, cross-references, example inputs, and output expressions using that field. Preserve example intent and unrelated keys with the same spelling.
- **Rule**: Keep migration instructions in the upgrade guide. Do not publish a future-only field, default, or behavior as current or preview it in a note. A future-only replacement does not make a still-required current input obsolete today.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] contrasts the replacement name with a future default in the same example.

<a name="docs-depr-002"></a>

### DOCS-DEPR-002: Legacy (non-vNext) fields must not be documented
- **Rule**: Omit a deprecated compatibility-only field from the current reference page even if still accepted. Without a replacement, remove obsolete uses and keep examples valid without inventing a substitute. Report stale uses or a missing supported replacement as an Issue. A version guard alone does not prove deprecation.
- **Rule**: For deprecation of an entire resource or data source, retain its current page while supported. Add a page-level `~> **Note:**` identifying the deprecation, verified reason, removal version, and replacement if any. Do not strip its fields as though each were a deprecated alias.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] distinguishes removing whole objects from soft property deprecations.

<a name="docs-depr-003"></a>

### DOCS-DEPR-003: Decide when an upgrade guide entry is required
- **Rule**: Require coverage in the target major's upgrade guide for each deprecation or major-version breaking change. Include resource and data source removals, property removals and renames, newly required inputs, loss of computed behavior, type changes, stricter validation, and changed defaults or behavior that invalidate existing configurations or change their plans. Include changes affecting only new deployments with previously valid configuration.
- **Rule**: Check the actual public transition, not just a feature flag or a file name. An SDK-only rename, compatible addition, refactor, or post-release cleanup with no new transition does not require a new entry. After release, align the reference with effective behavior. Evaluate provider changelog eligibility separately; a deprecation-only exemption does not waive the guide.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] describes breaking schema changes, object removals, and post-release cleanup.
  - [`maintainer-merging.md`][maintainer-merging] requires an upgrade guide entry instead of a changelog entry for deprecations.

<a name="docs-depr-004"></a>

### DOCS-DEPR-004: Verify the version, section, and migration
- **Rule**: Resolve `{{MAJOR}}` for the affected transition from the reviewed revision's `contributing/topics/guide-breaking-changes.md` and applicable release flags. Never select the highest numbered guide or assume the current major for an older transition.
- **Lookup (local safeguard)**: Use the checkout's explicit guide path for that major when provided. Otherwise check `website/docs/{{MAJOR}}.0-upgrade-guide.html.markdown` first, then `website/docs/guides/{{MAJOR}}.0-upgrade-guide.html.markdown` if the first path is absent. Verify the guide's title or contents against the target release in the same snapshot. Do not switch guides because an entry is missing.
- **Rule**: Identify the expected path when the guide is confirmed absent. If the version, authoritative path, or snapshot cannot be established, disclose the gap under `DOCS-EVID-001` rather than guessing or reporting a missing entry.
- **Rule**: Use the guide's corresponding `Removed Resources` or `Removed Data Sources` section for whole objects, and `Breaking Changes in Resources` or `Breaking Changes in Data Sources` for property or behavior changes. Reuse the exact Terraform type heading in that section or insert it alphabetically by full name. Ignore fenced examples and the contents list. A same-name heading in another section does not count.
- **Rule**: Cover each distinct change once in the guide's format. Identify the affected field path and old and new names for a rename, removal with or without replacement, or the new constraint, default, or behavior and any required user action. An existing accurate entry suffices. Do not duplicate it or require unrelated reordering.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] specifies the versioned guide, appropriate section, entries for separate changes, and alphabetical object order. The target guide supplies the section names and format.

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[function-docs-transition]: https://github.com/hashicorp/terraform-provider-azurerm/commit/832bf7518263a420313c77512ad59d424c297140
[function-example-policy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/.licenserc.yaml#L32
[function-handwritten]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/website/docs/functions/normalise_resource_id.html.markdown
[function-import-input]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/internal/provider/function/normalise_resource_id/documentation/examples/function_02_import.tf
[function-object]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/internal/provider/function/parse_resource_id.go
[function-object-page]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/website/docs/functions/parse_resource_id.html.markdown
[function-registry]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/internal/provider/framework/provider.go
[function-scalar]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/internal/provider/function/normalise_resource_id.go
[function-scalar-page]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/website/docs/functions/normalise_resource_id.html.markdown
[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-new-write-only-attribute]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md
[maintainer-merging]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/maintainer-merging.md
[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-CONTRACT-EOF -->
