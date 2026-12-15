---
applyTo: "website/docs/**/*.html.markdown"
description: Guidance for AzureRM resource, data source, list resource, ephemeral resource, and provider-defined function documentation.
---

# Documentation Guidelines


This document outlines the standards and guidelines for writing documentation for Terraform resources, data sources, list resources, ephemeral resources, and provider-defined functions in the AzureRM provider.






<a id="canonical-sources"></a>

## Canonical sources (must follow)

This guide is a companion to the [documentation contract](./documentation-compliance-contract.instructions.md).

When selected, read this guide to EOF and verify `DOCUMENTATION-GUIDELINES-EOF` as the final marker. Stop if either check fails.

Rules:
- Treat `contributing/topics/reference-documentation-standards.md` (in the target `hashicorp/terraform-provider-azurerm` repo) as the baseline reference.
- Use this instruction file for authoring guidance, worked examples, and AzureRM-specific heuristics.
- Do not treat this file as a second compliance source.
- If this instruction file conflicts with the docs compliance contract, follow the contract and update this file to re-align.

Practical split:
- Contract: defines what is compliant.
- This file: explains how to produce compliant docs efficiently.
- Skills: define workflow and output behavior while consuming the contract.

## Optional AI docs review (recommended)

<a id="optional-ai-docs-review"></a>

To audit the active docs page for standards and schema parity, run <a href="../skills/code-review-docs/SKILL.md"><code>/code-review-docs</code></a>.

This audit is optional and user-invoked (no CI enforcement).

Workflow note:

- the `docs-writer` skill owns the normal docs-writing workflow
- the `code-review-docs` entry-point skill handles explicitly requested formal audits

## AI docs checks (migrated from docs-writer skill)

<a id="ai-docs-checks"></a>

When using AI assistance to write or review docs, treat canonical sources + precedence as defined by `.github/instructions/documentation-compliance-contract.instructions.md`.

Use the contract for exact compliance requirements:
- `DOCS-FM-*`: frontmatter
- `DOCS-STRUCT-*`: required sections, section order, title shape, timeouts presence
- `DOCS-FMT-*`: canonical intro lines, backticks, formatting conventions
- `DOCS-EX-*`: examples, fences, self-containedness, secrets, `depends_on`, determinism
- `DOCS-IMP-*`: import wording and importer-derived example shapes
- `DOCS-SHAPE-*`: block vs inline vs map parity, block placement, nested ordering
- `DOCS-ARG-*` and `DOCS-ATTR-*`: coverage and ordering
- `DOCS-NOTE-*`: note markers, placement, de-duplication
- `DOCS-WORD-*`, `DOCS-TIMEOUT-*`, `DOCS-LINK-*`, `DOCS-SEC-*`, and `DOCS-EVID-*`: wording, timeouts, link hygiene, secrets, and evidence guardrails

Use this file for companion guidance:
- how to gather schema evidence
- how to choose or structure examples
- AzureRM-specific documentation heuristics
- illustrative templates and snippets

Use the `docs-writer` skill for workflow behavior such as preflight, note-categorization discipline, and post-edit validation.

Practical authoring reminders:
- Preserve the resource vs data source vs list-resource vs ephemeral-resource vs function distinction in tone and examples.
- Repeat the short summary sentence immediately below the top-level heading; for the exact requirement, see `DOCS-STRUCT-005` and `DOCS-WORD-003` in the contract.
- In resource docs, keep argument descriptions short, then move caveats or conditions into notes.
- In data source docs, keep field descriptions short and limited to explaining what the field is; do not use field-level note blocks.
- In list-resource docs, keep query-argument descriptions short and limited to explaining what the field is; do not use field-level note blocks.
- In ephemeral-resource docs, keep query arguments and exported attributes short and field-definitional; use only the top-level Terraform-version support note, not field-level note blocks.
- In function docs, keep the `Arguments` section short and parameter-focused; use only the top-level runtime-support note, not field-level note blocks.
- Prefer shared example dependencies in the primary `## Example Usage` block.
- For list-resource pages, prefer query examples that use Terraform `list` blocks and show the supported query scopes instead of resource or data examples.
- For ephemeral-resource pages, prefer primary examples that use Terraform `ephemeral` blocks and source any needed IDs from nearby resource/data examples.
- For function pages, prefer examples that call `provider::azurerm::<name>(...)` directly and add provider/output/import scaffolding only when needed to make the example runnable.
- When a rule needs exact wording or ordering, look up the contract instead of relying on memory.

## 🧾 List Resource Documentation Guidance

List-resource documentation is written manually under `website/docs/list-resources/`.

Companion guidance:
- Use the title shape `# List resource: azurerm_<name>`.
- Use a short summary sentence that starts with `Lists ... resources.`.
- Use `## Example Usage` followed by `## Argument Reference` for the default structure.
- Use the intro line `This list resource supports the following arguments:`.
- Model primary examples with Terraform `list "azurerm_<name>" "example"` blocks.
- Query arguments such as `resource_group_name` and `subscription_id` should be concise and field-definitional, similar to data source query inputs.
- Do not add an `Import` section for list-resource docs.
- List-resource docs are manual and should not rely on the standard website scaffold flow.

## ⚡ Ephemeral Resource Documentation Guidance

Ephemeral-resource documentation is written manually under `website/docs/ephemeral-resources/`.

Companion guidance:
- Use the title shape `# Ephemeral: azurerm_<name>`.
- Add the exact Terraform-version support note for Ephemeral Resources immediately below the title.
- Use a short summary sentence that starts with `Use this to access information about an existing ...`.
- Use `## Example Usage`, `## Argument Reference`, and `## Attributes Reference` as the default structure.
- Model primary examples with Terraform `ephemeral "azurerm_<name>" "example"` blocks.
- Use the intro line `The following attributes are exported:` for the attributes section.
- Do not add an `Import` section for ephemeral-resource docs.
- Ephemeral-resource docs are manual and should not rely on the standard website scaffold flow.

## 🔧 Function Documentation Guidance

Function documentation is written manually under `website/docs/functions/`.

Companion guidance:
- Use the title shape `# Function: <name>`.
- Add the exact provider-defined function runtime-support note immediately below the title.
- Use a short summary sentence that describes the function behavior, typically starting with `Takes ...` when the function transforms an input value.
- Use `## Example Usage`, any additional `## Example ...` sections, then `## Signature`, then `## Arguments`.
- Use `provider::azurerm::<name>(...)` syntax in the function examples.
- A `provider "azurerm"` block is acceptable in function examples when it makes the example runnable.
- Do not add a top-level `Import` section for function docs, though import-oriented example sections are acceptable when they are the point of the function.
- Function docs are manual and should not rely on the standard website scaffold flow.

### Mandatory HashiCorp docs style enforcement

<a id="ai-docs-style-enforcement"></a>

When you touch or update any existing documentation page, proactively enforce the upstream contributor style rules even if the user did not explicitly ask for style fixes.

For exact compliance behavior, use the contract as the source of truth:
- `DOCS-FMT-*` for canonical lines and formatting
- `DOCS-WORD-*` for wording conventions
- `DOCS-ATTR-*` and `DOCS-TIMEOUT-*` for attribute ordering and timeout presentation

At minimum, enforce these high-signal items:

- Oxford comma for 3+ values
  - Incorrect: Possible values are `Default`, `InitiatorOnly` and `ResponderOnly`.
  - Correct: Possible values are `Default`, `InitiatorOnly`, and `ResponderOnly`.
- Enum wording (provider standard)
  - Prefer: `Possible values are ...`
  - Rewrite: `Valid values are ...`, `Valid options are ...`, and `Possible values include ...`.
- ForceNew subset switching
  - Avoid "and vice versa"; use the explicit two-group wording (see `ForceNew subset-switch wording`).
- Apply style rules to the entire bullet
  - If you edit an Arguments Reference bullet, enforce enum wording and Oxford commas consistently throughout that bullet.
- Keep core semantics in the bullet when they read cleanly
  - Prefer keeping the field definition, `Possible values are ...`, and `Defaults to ...` in the argument bullet.
  - In resource docs, use notes for conditional requirements, conflicts, setup caveats, and overflow detail rather than moving basic field semantics into notes by default.
  - In data source docs, keep the bullet concise and field-definitional rather than adding field-level notes.
- Consistent value quoting
  - Enum values must be wrapped in backticks.
- Attributes Reference ordering
  - `id` first, remaining attributes alphabetical.
  - Do not bury `id` in the middle of the list.
- Timeouts duration readability
  - Defaults >60 minutes are expressed in hours.
  - Prefer: `(Defaults to 1 hour)` over `(Defaults to 60 minutes)`
  - Prefer: `(Defaults to 2 hours)` over `(Defaults to 120 minutes)`
- Timeouts link hygiene
  - Prefer the developer.hashicorp.com timeouts link when adding/standardizing the section.
  - If an existing page already uses the legacy terraform.io link and you are not touching the timeouts content, keep it unchanged for consistency.

### Timeouts and import

For timeout coverage, see `DOCS-STRUCT-003`; for formatting, imports, and evidence, see `DOCS-TIMEOUT-*`, `DOCS-IMP-*`, and `DOCS-EVID-001` in the contract.

Companion guidance:
- Use the current timeouts link for new or standardized sections.
- Express defaults greater than 60 minutes as hours for readability.
- When verifying imports, derive the shape from implementation evidence rather than example drift.

### ForceNew subset-switch wording (high-signal)

<a id="ai-docs-forcenew-subset"></a>

If ForceNew behavior is triggered when switching between subsets of values (for example between two groups inside an enum), document it explicitly and bidirectionally.

Companion guidance:
- Avoid “and vice versa” in ForceNew conditions.
- Prefer the canonical "between these two groups" wording from the contract and use it consistently when a field switches between enumerated subsets:
  - Changing this forces a new resource to be created when changing `{{FIELD_NAME}}` between these two groups: `A`, `B`, and `C`; `D`, `E`, and `F`.

This rewrite is preferred because it is bidirectional, removes “vice versa”, and makes the boundary-switch behavior unambiguous.

### Boolean `*_enabled` fields (canonical phrasing)

<a id="ai-docs-enabled-fields"></a>

For boolean fields ending in `_enabled`, use the contract for exact compliance and this file for phrasing guidance:
- In resource docs, prefer: Whether `{{THING}}` is enabled.
- When a default is known in resource docs, add a separate sentence: Defaults to `<value>`.
- In data source docs, prefer: Whether `{{THING}}` is enabled.

Derive `<thing>` from the field name:
- Remove the trailing `_enabled`.
- Replace underscores with spaces.
- Wrap the result in backticks.

### Block placement and ordering (mandatory)

<a id="ai-docs-block-placement"></a>

Do not place all block subsections in one location.

For exact placement, article, separator, and ordering rules, see `DOCS-SHAPE-*` in the contract.

Rules:
- Block arguments belong under `## Arguments Reference`:
  - Example bullet:
    ```markdown
    * `identity` - (Optional) An `identity` block as defined below.
    ```
  - Example subsection heading:
    An `identity` block supports the following:
- Block attributes belong under `## Attributes Reference`:
  - Example bullet:
    ```markdown
    * `identity` - An `identity` block as defined below.
    ```
  - Example subsection heading:
    An `identity` block exports the following:
- Indefinite article rule:
  - Use `An` when the block name starts with `a`, `e`, `i`, `o`, or `u` (after stripping backticks); otherwise use `A`.
- Nested field ordering:
  - Block arguments: required first (alphabetical), then optional (alphabetical), with `tags` last when present.
  - Block attributes: `id` first (if present), then remaining attributes alphabetical.

### Attributes Reference wording restrictions

In `## Attributes Reference`, do not use argument-only phrases such as:
- `Defaults to ...`
- `Possible values are ...`

In `## Attributes Reference`, do not use lifecycle, mutation, or import wording such as:
- `Creates ...`
- `Updates ...`
- `Deletes ...`
- `Changing this forces a new resource to be created.`
- `Import ...`

Attributes should be concise and describe what is exported.

### Frontmatter and document shape

For exact frontmatter, section, and title rules, see `DOCS-FM-*` and `DOCS-STRUCT-*` in the contract.

This file's templates below are illustrative. When a template and the contract differ, update the template and follow the contract.

### TODO placeholder resolution ladder (when scaffolding)

When you encounter scaffolded `TODO` text, resolve it using verifiable sources in this order:
1) Terraform schema + provider implementation (preferred)
2) Existing provider docs for tone/phrasing
3) Official Azure docs for semantics only (write provider-style wording)
4) If still ambiguous: document only what you can verify

Do not leave `TODO` placeholders in the final documentation (do not leave `TODO` placeholders in the final doc output).

### Post-edit validation checklist (high-signal)

After editing a docs page, re-check:
- Top-level resource and data source argument order matches the ID used by the implementation (see [Field Ordering Standards](#field-ordering-standards)).
- Attributes ordering (`id` first, then alphabetical)
- Notes use correct markers (`->`/`~>`/`!>`) and placement
- Examples are fenced correctly in `Example*` sections (`hcl` for config, `shell`/`shell-session` for CLI) and contain no hard-coded secrets
- Import example ID shape matches importer/parser evidence

The docs contract defines the pass/fail criteria; run `/code-review-docs` to apply them.

### Secrets in examples (mandatory)

<a id="ai-docs-secrets"></a>

Examples must not contain hard-coded secrets (passwords, tokens, shared keys, client secrets, private keys, SAS tokens, etc.).

If you see a hard-coded secret in an example:
- Replace it with a Terraform `var.<name>` reference (for example `var.client_secret`). The `<name>` must be context-aware and match the setting being configured.
- Do not add a full `variable` block unless it materially improves the clarity of the example.

Preferred pattern (minimal):
```hcl
resource "azurerm_..." "example" {
  client_secret = var.client_secret
}
```

### Schema + docs audit (recommended)

<a id="ai-docs-audit"></a>

After writing or updating a page, run a standards + schema parity pass.

- For a deterministic audit procedure + output format, use `.github/skills/code-review-docs/SKILL.md`.
- If you cannot locate the schema under `internal/**` in the target repo, state that explicitly and perform a docs-standards-only review.

The `docs-writer` skill owns the normal post-edit workflow; this section is the pointer to the dedicated auditor, not a second workflow authority.

### Quick audit checklist (high-signal)

<a id="ai-docs-quick-audit"></a>

Use the contract rule families as the audit checklist instead of relying on this section as a second rule source:
- `DOCS-FM-*` and `DOCS-STRUCT-*`
- `DOCS-ARG-*`, `DOCS-ATTR-*`, and `DOCS-SHAPE-*`
- `DOCS-EX-*`, `DOCS-IMP-*`, and `DOCS-TIMEOUT-*`
- `DOCS-WORD-*`, `DOCS-LINK-*`, `DOCS-DEPR-*`, and `DOCS-EVID-*`

Companion reminders:
- Preserve product casing in short descriptions.
- Do not invent undocumented fields or example values.
- Prefer locale-neutral Learn links when adding external references.

### Mandatory post-edit validation (no exceptions)

<a id="ai-docs-post-edit"></a>

The `docs-writer` skill owns the mandatory post-edit workflow for ordinary docs-writing tasks.

Use this section as a companion reminder for the high-signal re-check areas:

- ordering rules for arguments, attributes, and nested blocks
- note markers and placement
- examples, including fences, secrets, self-contained references, and implementation-backed values
- import ID shape from implementation evidence when applicable

When a deterministic audit is explicitly needed, use `.github/skills/code-review-docs/SKILL.md`.

The contract remains the source of truth for what constitutes an Issue.

Do not treat fence-language choices outside headings starting with `Example` as failures for this rule.

### Patch failure rule

<a id="ai-docs-patch-failure"></a>

If an edit fails to apply, re-open the target section and retry. Do not proceed without validating the change.

### Where to get field descriptions (when not obvious)

When the wording is not already obvious from the page:
1) Prefer the Terraform schema + provider implementation (preferred)
2) Existing provider docs for tone/phrasing
3) Azure docs for semantics only (write provider-style wording)
4) If still ambiguous: document only what you can verify

### Output expectation

<a id="ai-docs-output-expectation"></a>

- Preferred: apply the change directly to the target file (or provide a precise diff/patch).
- If the user explicitly requests the full page content, output it only when it is reasonably sized.
- For very large pages, patch the file and summarize the updated sections instead of pasting the full page.

### Common doc rules (quick checklist)

<a id="ai-docs-common-checklist"></a>

- Use Terraform names exactly (`azurerm_*`).
- Use the ordering rule for the page and section; [Field Ordering Standards](#field-ordering-standards) illustrates the top-level resource and data source case.
- Keep Attributes Reference ordered (`id` first, then alphabetical).
- Do not invent fields that are not in the schema.
- Keep examples realistic and minimal; include only required fields unless an optional field is required to demonstrate behavior.

<a id="🚨-critical-pre-implementation-requirements-🚨"></a>

## 🚨 **CRITICAL: PRE-IMPLEMENTATION REQUIREMENTS** 🚨

The `docs-writer` skill owns the pre-edit documentation workflow.

Before documentation changes:

- read the note-formatting guidance at <a href="#📋-provider-documentation-standards-note-formatting">Provider Documentation Standards (Note Formatting)</a>
- categorize note content as informational, warning, or caution before adding or changing note blocks
- use the skill and the docs contract as the workflow authority; use this file as the note-formatting and heuristics reference

High-signal mistakes to avoid:

- using informational notes (`->`) for ForceNew or conditional-requirement warnings
- using warning notes (`~>`) for simple tips or external links
- using caution notes (`!>`) for reversible configuration changes

---

<a id="📚-key-differences-resources-vs-data-sources"></a>

## 📚 Key Differences: Resources vs Data Sources

**Language Patterns:**
- **Resources**: Use action verbs - `Manages`, `Creates`, `Configures`
- **Data Sources**: Use retrieval verbs - `Gets information about`, `Use this data source to access information about`

**Argument Types:**
- **Resources**: Arguments are for configuration (Required/Optional)
- **Data Sources**: Arguments are for identification/filtering (Required for lookup)

**Attributes Reference:**
- **Resources**: Exports computed values after creation/update
- **Data Sources**: Exports all available information from existing resources

**Timeout Blocks:**
- Check the timeouts exposed by the resource or data source. If none are configurable, omit `## Timeouts`.

**Import Documentation:**
- **Resources**: Include import section with example
- **Data Sources**: Omit import section (data sources don't support import)

---

<a id="🏗️-documentation-structure"></a>

## 🏗️ Documentation Structure

For the reference pages covered by this guide, choose the directory by page type, not by service. The paths below are relative to `website/docs/` (see `DOCS-STRUCT-006` in the [docs contract](./documentation-compliance-contract.instructions.md)).

| Page type | Path |
| --- | --- |
| Resource | `r/{{TYPE_SUFFIX}}.html.markdown` |
| Data source | `d/{{TYPE_SUFFIX}}.html.markdown` |
| List resource | `list-resources/{{TYPE_SUFFIX}}.html.markdown` |
| Ephemeral resource | `ephemeral-resources/{{TYPE_SUFFIX}}.html.markdown` |
| Provider-defined function | `functions/{{FUNCTION_NAME}}.html.markdown` |

For `azurerm_service_resource`, the type suffix is `service_resource`. For `provider::azurerm::example_function(...)`, the function name is `example_function`. Provider guides and tutorials live separately under `website/docs/guides/`.

---

<a id="📄-resource-documentation-template"></a>

## 📄 Resource Documentation Template

### Standard Resource Documentation Structure

This template illustrates a resource with configurable create, read, update, and delete timeouts. Use the actual resource's operations and defaults.

````markdown
---
subcategory: "Service Name"
layout: "azurerm"
page_title: "Azure Resource Manager: azurerm_service_resource"
description: |-
  Manages a Service Resource.
---

# azurerm_service_resource

Manages a Service Resource.

## Example Usage

```hcl
resource "azurerm_resource_group" "example" {
  name     = "example-resource-group"
  location = "West Europe"
}

resource "azurerm_service_resource" "example" {
  name                = "example-service-resource"
  resource_group_name = azurerm_resource_group.example.name
  location            = azurerm_resource_group.example.location

  sku_name = "Standard"

  tags = {
    environment = "Production"
  }
}
```

## Arguments Reference

The following arguments are supported:

* `name` - (Required) The name of the Service Resource. Changing this forces a new resource to be created.

* `resource_group_name` - (Required) The name of the Resource Group where the Service Resource should exist. Changing this forces a new resource to be created.

* `location` - (Required) The Azure Region where the Service Resource should exist. Changing this forces a new resource to be created.

* `auto_scaling_enabled` - (Optional) Whether `auto scaling` is enabled. Defaults to `true`.

* `sku_name` - (Optional) The SKU name for this Service Resource. Possible values are `Standard` and `Premium`.

* `tags` - (Optional) A mapping of tags to assign to the resource.

## Attributes Reference

In addition to the Arguments listed above - the following Attributes are exported:

* `id` - The ID of the Service Resource.

* `endpoint` - The endpoint URL of the Service Resource.

## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `create` - (Defaults to 30 minutes) Used when creating the Service Resource.
* `read` - (Defaults to 5 minutes) Used when retrieving the Service Resource.
* `update` - (Defaults to 30 minutes) Used when updating the Service Resource.
* `delete` - (Defaults to 30 minutes) Used when deleting the Service Resource.

## Import

A Service Resource can be imported using the `resource id`, e.g.

```shell
terraform import azurerm_service_resource.example /subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/resourceGroup1/providers/Microsoft.Service/resources/resource1
```
````

### Example Usage Subsections

**Standard Pattern**: Use only "## Example Usage" without subsections for most resources.

**When to Add Subsections**: Only create subsections under "Example Usage" when demonstrating meaningfully different configurations:

**Valid Subsection Scenarios:**
- **Platform variations**: "### Windows Function App" vs "### Linux Function App"
- **Authentication methods**: "### (with Base64 Certificate)" vs "### (with Key Vault Certificate)"
- **Deployment modes**: "### Standard Deployment" vs "### Premium Deployment with Custom Domain"
- **Integration patterns**: "### With Virtual Network" vs "### With Private Endpoint"

**Subsection Naming Convention:**
- Use descriptive names that clearly indicate the variation: "### Windows Function App"
- Include context in parentheses when helpful: "### (with Key Vault Certificate)"
- Avoid generic terms like "Basic", "Simple", or "Advanced"

**What NOT to create subsections for:**
- Minor field variations (add to main example instead)
- Single optional field demonstrations
- Tag variations or simple property changes

---

<a id="📊-data-source-documentation-template"></a>

## 📊 Data Source Documentation Template

### Standard Data Source Documentation Structure

This template illustrates a data source with a configurable read timeout.

````markdown
---
subcategory: "Service Name"
layout: "azurerm"
page_title: "Azure Resource Manager: Data Source: azurerm_service_resource"
description: |-
  Gets information about an existing Service Resource.
---

# Data Source: azurerm_service_resource

Use this data source to access information about an existing Service Resource.

## Example Usage

```hcl
data "azurerm_service_resource" "example" {
  name                = "example-service-resource"
  resource_group_name = "example-resource-group"
}

output "service_resource_id" {
  value = data.azurerm_service_resource.example.id
}
```

## Arguments Reference

The following arguments are supported:

* `name` - (Required) The name of this Service Resource.

* `resource_group_name` - (Required) The name of the Resource Group where the Service Resource exists.

## Attributes Reference

In addition to the Arguments listed above - the following Attributes are exported:

* `id` - The ID of the Service Resource.

* `location` - The Azure Region where the Service Resource exists.

* `sku_name` - The SKU name of the Service Resource.

* `tags` - A mapping of tags assigned to the resource.

## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `read` - (Defaults to 5 minutes) Used when retrieving the Service Resource.
````

---

<a id="✍️-writing-guidelines"></a>

## ✍️ Writing Guidelines

### Language and Tone
- **Resources**: Use present tense action verbs ("manages", "creates", "configures")
- **Data Sources**: Use present tense retrieval verbs ("gets", "retrieves", "accesses")
- Be concise and clear, write for both beginners and experts

### Formatting Standards
- **Arguments**: Always use backticks around argument names: `argument_name`
- **Values**: Use backticks around specific values: `Standard`, `Premium`
- **Code blocks**:
  - Terraform configuration examples must use `hcl` fenced code blocks (for example: ```hcl)
  - Terraform CLI command examples (for example `terraform import ...`) must use `shell` fenced code blocks (for example: ```shell)

### Front Matter Requirements

Copy the opening YAML block from the [resource template](#standard-resource-documentation-structure) or the [data source template](#standard-data-source-documentation-structure). Keep only that page's summary under `description: |-`; indented `#` labels there are published as text, not treated as comments.

Replace the example `subcategory` with the service's website category. Check the target provider's `website/allowed-subcategories` and, when more than one category applies, match the service's existing docs. See `DOCS-FM-004` and `DOCS-FM-005` in the [docs contract](./documentation-compliance-contract.instructions.md).

### Nested Block Documentation
```markdown
---

A `configuration` block supports the following:

* `required_setting` - (Required) Description of the required setting.

* `optional_setting` - (Optional) Description of the optional setting. Defaults to `default_value`.
```

---

<a id="💡-example-configuration-guidelines"></a>

## 💡 Example Configuration Guidelines

### General shared rules

Rules:
- Each resource/data source page should include an example HCL configuration block that shows the end user how to use the resource/data source correctly.
- Generally the Terraform instance name should simply be `example`.
- Avoid multiple examples unless a specific configuration is difficult to demonstrate briefly.
- Do not include `terraform` or `provider` blocks in docs examples.
- All example values must satisfy schema validation and naming restrictions proven by workspace evidence.

### Resource examples

Rules:
- Resource examples must be functional and self-contained.
- If a user copies a resource example and runs `terraform plan`, it should not fail because of undeclared backing infrastructure.
- Resource examples do not need to include every argument; the basic acceptance-test shape is usually enough, including any required dependencies.

### Data source examples

Rules:
- Data source examples should demonstrate an existing-object lookup scenario.
- Data source examples may assume the looked-up object already exists and do not need to declare the backing resource in the same example.
- Data source examples should include only the arguments needed to identify the looked-up object.
- Do not add resource scaffolding solely to create the lookup target for a data source example.

### Example naming conventions (provider style)

The [docs contract](./documentation-compliance-contract.instructions.md) owns the prefix (`DOCS-EX-007`), type-derived suffix (`DOCS-EX-015`), and field-validation constraints (`DOCS-EX-016`).

- A resource group created in a resource example and one looked up by name can both be called `example-resource-group`. In the [data source template](#standard-data-source-documentation-structure), the `data` block performs the lookup; the `output` returns its result.
- When validation forbids separators and permits only lowercase letters and digits, a value such as `examplestorageaccount` can satisfy the constraint without a hyphen.

### Example `depends_on` guidance (deterministic)

Rules:
- Existing resource docs: do not remove or weaken `depends_on` entries in examples purely to make a snippet “self-contained”. If `depends_on` references resources not declared on the page, fix self-containedness by adding the missing referenced resources (prefer the primary `## Example Usage` block).
- Net-new docs: do not introduce `depends_on` unless you have concrete schema/implementation evidence that ordering is required (or the example is explicitly teaching an ordering constraint).
- If a note says `depends_on` must reference multiple resources (for example both a route and a security policy), preserve all required references.
- If you cannot reliably determine whether a page is net-new vs existing, default to preserving `depends_on` intent.

### The "None" Value Pattern in Documentation

When documenting resources that implement the "None" value pattern (where users omit optional fields instead of explicitly setting "None" values), examples should reflect this behavior:

**Example Considerations:**
- Show meaningful field access in outputs rather than fields that might be omitted due to the "None" pattern
- For log scrubbing examples, demonstrate accessing `match_variable` rather than `enabled` since `enabled` follows the "None" pattern
- Focus examples on fields that users actually configure and can reliably access

**Good Example Pattern:**
```hcl
output "{{OUTPUT_NAME}}" {
  value = data.azurerm_{{DATA_SOURCE_SLUG}}.example.{{CONFIGURED_BLOCK_NAME}}.0.{{CONFIGURED_FIELD_NAME}}
}
```

**Pattern to Avoid:**
```hcl
output "{{OUTPUT_NAME}}" {
  value = data.azurerm_{{DATA_SOURCE_SLUG}}.example.{{OPTIONAL_OR_DERIVED_FIELD_NAME}}.0.{{OPTIONAL_OR_DERIVED_ATTRIBUTE}}
}
```

### Example Configuration Strategy

When adding new fields to existing resources, follow this guidance for documentation examples:

**Do Not Update Existing Examples (Standard for Simple Fields):**
- **Simple optional fields**: Do not add to existing basic/complete examples (e.g., `auto_scaling_enabled = true`, `timeout_seconds = 300`)
- **Common configuration options**: Do not update existing examples for basic settings
- **Straightforward additions**: Fields that don't require complex explanation or setup should not clutter existing examples

**Create New Examples (Only for Complex Features):**
- **Complex nested configurations**: Features requiring significant block structures or multiple related fields
- **Advanced use cases**: Features that require specific prerequisites or detailed explanation
- **Feature-specific scenarios**: When the field represents a distinct feature that warrants its own demonstration
- **Conditional configurations**: When field usage depends on specific combinations of other settings

**Example Decision Matrix:**
- **Do not update existing**: `response_timeout_seconds = 120` (simple timeout field)
- **Do not update existing**: `auto_scaling_enabled = false` (basic boolean toggle)
- **New example needed**: Complex nested `security_policy` block with multiple sub-configurations
- **New example needed**: Advanced `custom_domain` setup requiring certificates and DNS validation

---

<a id="📁-import-documentation"></a>

## 📁 Import Documentation

### Resource Import Format

This section is companion guidance only. Use the contract for exact import wording and example determinism.
````markdown
## Import

A Service Resource can be imported using the `resource id`, e.g.

```shell
terraform import azurerm_service_resource.example /subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/resourceGroup1/providers/Microsoft.Service/resources/resource1
```
````

### Import example correctness (mandatory)

To apply `DOCS-IMP-001` in the [docs contract](./documentation-compliance-contract.instructions.md), trace the **string passed on the command line** in the target checkout:

- **Untyped resource:** Follow the registered `Importer:` helper or state callback to the parser, validator, or ID type it uses. If it validates Resource Identity, follow the branch for a non-empty ID string, not the branch for structured identity fields.
- **Typed resource (`internal/sdk`):** Follow the resource wrapper rather than looking for an `Importer:` field on the resource. The default importer calls `IDValidationFunc()`. When the wrapper selects the `ResourceWithIdentity` importer instead, the CLI parser uses the ID type returned by `Identity()`. On either path, follow `CustomImporter()` if implemented: it can further restrict the input or transform it before Read.
- **Check the example:** Use the effective parser's segments, separators, and canonical casing. Cross-check against Read and the ID formatter used in Create. If import passes the string through unchanged without validating its shape, follow it into Read. If import transforms the string, document the **input**, not the resulting state ID. When the evidence does not establish a format, report what is missing rather than inventing one.

### Data Source Import (Not Applicable)
Data sources do not support import operations, so this section should be omitted from data source documentation.

---

<a id="⏱️-timeout-documentation"></a>

## ⏱️ Timeout Documentation

### Resource Timeout Block

This resource exposes create, read, and delete timeouts but no update timeout. Contrast it with the [full resource template](#standard-resource-documentation-structure).

```markdown
## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `create` - (Defaults to 30 minutes) Used when creating the Resource.
* `read` - (Defaults to 5 minutes) Used when retrieving the Resource.
* `delete` - (Defaults to 30 minutes) Used when deleting the Resource.
```

### Timeout default readability (mandatory)

Companion guidance:
- When documenting timeout defaults greater than 60 minutes, express them in hours (for example `12 hours`, `24 hours`) rather than raw minutes.

### Data Source Timeout Block

For a data source that exposes a read timeout:

```markdown
## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `read` - (Defaults to 5 minutes) Used when retrieving the Resource.
```

---

<a id="☁️-azure-specific-documentation-patterns"></a>

## ☁️ Azure-Specific Documentation Patterns

### Resource Location Documentation
```markdown
* `location` - (Required) The Azure Region where the Resource should exist. Changing this forces a new resource to be created.
```

### Data Source Location Documentation
```markdown
* `location` - The Azure Region where the Resource exists.
```

### Resource Group Documentation
```markdown
# For Resources
* `resource_group_name` - (Required) The name of the Resource Group where the Resource should exist. Changing this forces a new resource to be created.

# For Data Sources
* `resource_group_name` - (Required) The name of the Resource Group where the Resource exists.
```

- Treat `Resource Group` as the canonical Azure object name in field prose; do not downcase it to `resource group` when referring to the Azure object.
- See `DOCS-WORD-007` in `.github/instructions/documentation-compliance-contract.instructions.md`.

### Tags Documentation
```markdown
# For Resources
* `tags` - (Optional) A mapping of tags to assign to the resource.

# For Data Sources
* `tags` - A mapping of tags assigned to the resource.
```

### SKU Documentation
```markdown
# For Resources
* `sku_name` - (Required) The SKU name for this Resource. Possible values are `Standard_S1`, `Standard_S2`, and `Premium_P1`.

# For Data Sources
* `sku_name` - The SKU name of the Resource.
```

---

<a id="📋-attributes-reference-differences"></a>

## 📋 Attributes Reference Differences

For both resources and data sources, list `id` first, then all other exported attributes alphabetically, including `location` and `tags` (`DOCS-ATTR-001` and `DOCS-ATTR-004`).

### Resource Attributes
- Focus on what becomes available after creation
- Include computed values and system-generated properties
- Show what can be referenced by other resources

```markdown
## Attributes Reference

In addition to the Arguments listed above - the following Attributes are exported:

* `id` - The ID of the Service Resource.

* `endpoint` - The endpoint URL of the Service Resource.
```

### Data Source Attributes
- Include all available information from the existing resource
- Show comprehensive details that can be used elsewhere
- Focus on what information is retrieved

```markdown
## Attributes Reference

In addition to the Arguments listed above - the following Attributes are exported:

* `id` - The ID of the Service Resource.

* `configuration` - A `configuration` block as defined below.

* `endpoint` - The endpoint URL of the Service Resource.

* `location` - The Azure Region where the Service Resource exists.

* `resource_enabled` - Whether `resource` is enabled.

* `sku_name` - The SKU name of the Service Resource.

* `tags` - A mapping of tags assigned to the resource.
```

---

<a id="📝-field-documentation-rules"></a>

## 📝 Field Documentation Rules

### Field Ordering Standards

For top-level resource and data source arguments, use `DOCS-ARG-002` for the order and `DOCS-ARG-010` for the evidence in the [docs contract](./documentation-compliance-contract.instructions.md). Trace the ID used by Create or Read back to its schema arguments. A related resource's ID is not necessarily part of this object's ID.

For example, suppose a child resource builds its ID as `{parent_resource_id}/bindings/{binding_key}`. Its schema also has optional `location`, required `capacity` and `mode`, and optional `zone_enabled` and `tags`. Its Arguments Reference reads:

- `binding_key`, `parent_resource_id` — the last user-specified ID segment first, then the parent argument.
- `location` — before the remaining required fields, even though it is optional here.
- `capacity`, `mode` — the remaining required arguments, alphabetically.
- `zone_enabled`, `tags` — `tags` goes last in the Arguments Reference, even though it sorts before `zone_enabled`.

There is no separate `resource_group_name` to document if the group is supplied only through `parent_resource_id`. If the same schema also exposes a required `resource_group_name` for a **related object**, it belongs with the remaining required arguments: `capacity`, `mode`, `resource_group_name`. It does not go before `location`. Nested block arguments, exported attributes, list queries, and function parameters use their own ordering rules.

### Note Format Standards
- **Use note blocks for conditional behavior**: When field usage depends on other field values, use note format instead of inline descriptions
- **Note syntax**: Use `~> **Note:**` format for important behavioral information
- **Clear conditional logic**: Explain exactly when fields are used vs ignored
- **Separate concerns**: Keep the main field description simple, use notes for complex conditional behavior

In this resource-group-scoped example, the ID is built from `resource_group_name` and a final `name` segment:
```markdown
## Arguments Reference

The following arguments are supported:

* `name` - (Required) The name of the Service Resource. Changing this forces a new resource to be created.

* `resource_group_name` - (Required) The name of the Resource Group where the Service Resource should exist. Changing this forces a new resource to be created.

* `location` - (Required) The Azure Region where the Service Resource should exist. Changing this forces a new resource to be created.

* `auto_scaling_enabled` - (Optional) Whether `auto scaling` is enabled. Defaults to `true`.

* `sku_name` - (Optional) The SKU name for this Service Resource. Possible values are `Standard` and `Premium`.

* `timeout_seconds` - (Optional) The timeout in seconds. Defaults to `300`.

* `tags` - (Optional) A mapping of tags to assign to the resource.
```

### Azure-Specific Documentation Standards
- **Valid values only**: Only document values that are actually supported by the provider implementation and service behavior
- **API validation**: Verify all possible values against Terraform schema evidence first, then Azure SDK constants and service documentation when appropriate
- **Cross-reference validation**: When implementing similar features across resources, ensure consistent value documentation
- **SDK alignment**: Match documentation values with Azure SDK enum constants where applicable

### Deprecation and Breaking Change Documentation

When the provider schema shows that a field is accepted only for compatibility and will be absent in the next major version, leave it out of the current reference page. Use `DOCS-DEPR-001` and `DOCS-DEPR-002` in the [docs contract](./documentation-compliance-contract.instructions.md) to determine which fields to document.

For example, suppose an optional boolean is renamed without changing its meaning or values.

**Current reference page:**

```markdown
* `archiving_enabled` - (Optional) Whether `archiving` is enabled.
```

**Version-specific upgrade guide:**

```markdown
* Rename `enable_archiving` to `archiving_enabled` in your configuration. Keep the existing boolean value.
```

For the implementation pattern, see [next-major feature flags](./schema-patterns.instructions.md#sixpointoh-feature-flag-patterns).

### Cross-Implementation Documentation Consistency

When documenting related Azure resources (like Linux and Windows VMSS), ensure consistency across implementations:

**Field Documentation Consistency:**
- **Identical descriptions**: Use the same field descriptions for shared functionality across resource variants
- **Consistent validation rules**: Document the same validation requirements for equivalent fields
- **Synchronized note blocks**: For resource docs and other note-eligible contexts, apply identical conditional logic notes to both implementations
- **Cross-reference accuracy**: When updating one variant's documentation, verify and update the related variant

**Common Mistakes to Avoid:**
- **Inconsistent rank field requirements**: Ensure both Linux and Windows VMSS document identical rank field usage patterns
- **Mismatched default value claims**: Verify that default value documentation matches actual Azure SDK behavior
- **Divergent validation patterns**: Maintain identical validation logic documentation across related resources

**Documentation Validation Checklist:**
- [ ] Field requirements match between Linux and Windows variants
- [ ] Default value claims verified against Azure SDK behavior
- [ ] Resource note blocks and other note-eligible contexts use consistent conditional logic across implementations
- [ ] Examples demonstrate the same patterns for equivalent functionality

---

<a id="📋-provider-documentation-standards-note-formatting"></a>

## 📋 Provider Documentation Standards (Note Formatting)

### Note Block Standards
All notes should follow the exact same format (`(->|~>|!>) **Note:**`) where level of importance is indicated through the different types of notes as documented below.

Applicability reminder:
- Resource docs may use field-level note blocks when the contract requires or permits them.
- Data source arguments, attributes, and nested fields must stay concise and limited to explaining what the field is; do not add field-level note blocks.
- Example-adjacent notes remain allowed when required by the contract.

Breaking changes should not be included in resource documentation notes:
- Breaking changes in a minor version should be added to the top of the changelog
- Breaking changes in a major version should be added to the upgrade guide

### Informational Note (`-> **Note:**`)
Use informational note blocks when providing additional useful information, recommendations and/or tips to the user.

**Example - Additional information on supported values:**
```markdown
* `type` - (Required) The type. Possible values are `This`, `That`, and `Other`.

-> **Note:** More information on each of the supported types can be found in [type documentation](https://docs.microsoft.com/azure/service-name/)
```

### Warning Note (`~> **Note:**`)
Use warning note blocks when providing information that the user needs to avoid certain errors, however if these errors are encountered they should not break anything or cause irreversible changes.

**Example - Conditional argument requirements:**
```markdown
* `optional_argument_enabled` - (Optional) Whether `optional argument` is enabled. Defaults to `false`.

* `optional_argument` - (Optional) An optional argument.

~> **Note:** The argument `optional_argument` is required when `optional_argument_enabled` is set to `true`.
```

### Caution Note (`!> **Note:**`)
Use caution note blocks when providing critical information on potential irreversible changes, data loss or other things that can negatively affect a user's environment.

**Example - Irreversible changes:**
```markdown
* `irreversible_argument_enabled` - (Optional) Whether `irreversible argument` is enabled. Defaults to `false`.

!> **Note:** The argument `irreversible_argument_enabled` cannot be disabled after being enabled.
```

### Note Formatting Guidelines
- **Consistent format**: Always use the exact syntax patterns shown above
- **Appropriate level**: Choose the right note type based on the severity and impact of the information
- **Clear messaging**: Provide actionable information that helps users avoid problems
- **Avoid overuse**: Use notes for important information, not obvious functionality
- **Reference linking**: Include links to external documentation when helpful
- **Data source guardrail**: Do not add note blocks under data source arguments, attributes, or nested fields; keep the field text short and focused on what the field is

## 📚 Related Implementation Guidance (On-Demand)

### **Advanced Patterns**
- 📐 **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Schema design and validation (includes deprecation patterns with SixPointOh)

### **Quality & Compliance**
- 📋 **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Comment and code quality standards

---

<!-- DOCUMENTATION-GUIDELINES-EOF -->
