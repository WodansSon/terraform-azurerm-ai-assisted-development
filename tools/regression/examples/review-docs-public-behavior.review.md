# 📋 **Code Review - Docs**: azurerm_example_worker

## 📌 **COMPLIANCE RESULT**
- **Status**: Valid
- **Doc File**: website/docs/r/example_worker.html.markdown
- **Doc Type**: Resource

## 🧾 **SCHEMA SNAPSHOT**
- **Schema File(s)**: `internal/services/example/resources/example_worker/r_schema.go`
- **Required Args**: `name`
- **Optional Args**: `archiving_enabled`, `attempts`, `interval_in_minutes`, `mode`, `settings`, `token`, `token_wo`, `token_wo_version`, `virtual_machine_limit`, `vm_count`
- **Next-major Deprecated Fields**: `enable_archiving` is compatibility-only.
- **Computed Attributes**: `mode` is optional and computed.
- **ForceNew Fields**: Not shown
- **Cross-field Constraints**: `settings` needs at least one child. `token_wo` requires its version and conflicts with `token`.
- **Diff-time Constraints**: Removing only `mode` preserves its prior value.
- **Implicit Behavior Constraints**: The service selects the initial mode when omitted.

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Not shown
- **Section Order**: Not shown
- **Argument Ordering**: Not shown
- **Argument Bullet Conciseness**: Not shown
- **Nested Block Field Ordering**: Not shown
- **Schema Shape**: Pass: one `settings` block.
- **Attributes Coverage**: Not shown
- **ForceNew Wording**: Not shown
- **Conditional Notes**: Not shown
- **Note Notation**: Not shown
- **Note Accuracy**: Not shown
- **Timeouts Readability**: Pass: `1 hour`, `90 minutes`, and `2 hours` match `DOCS-TIMEOUT-001`.
- **Import Text**: Not shown
- **Import Example**: Not shown
- **Link Locales**: Not shown
- **Examples**: Pass: `false` and `0` are configured values.
- **Example Invariants**: Pass: `depends_on` references the declared grant (`DOCS-EX-017`).
- **Example `name` Values**: Pass: `example-primary` uses only lowercase words and a hyphen.

## 🟢 **STRENGTHS**
- The worker depends on the grant without inventing a grant ID argument.

## 🔵 **OBSERVATIONS**
- `example-example-worker` would follow the type-derived convention. The supplied name is valid (`DOCS-EX-007`, `DOCS-EX-015`).
- Notes: The excerpt shows only the example and timeouts.
- Required notes coverage: The fixture stipulates compliant argument documentation outside the excerpt.

## 🔴 **ISSUES** (only actual problems)
- None

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
- No changes required.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Pass

The example and timeout lines match the supplied behavior. The naming suggestion is optional.
