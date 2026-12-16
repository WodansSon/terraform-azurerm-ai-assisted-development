# 📋 **Code Review - Docs**: azurerm_example_subnet

## 📌 **COMPLIANCE RESULT**
- **Status**: Valid
- **Doc File**: website/docs/d/example_subnet.html.markdown
- **Doc Type**: Data Source

## 🧾 **SCHEMA SNAPSHOT**
- **Schema File(s)**: Not shown in this fixture
- **Required Args**: `name`, `virtual_network_name`, `resource_group_name`
- **Optional Args**: Not shown in this fixture
- **Next-major Deprecated Fields**: Not shown in this fixture
- **Computed Attributes**: Not shown in this fixture
- **ForceNew Fields**: Not shown in this fixture
- **Cross-field Constraints**: Not shown in this fixture
- **Diff-time Constraints**: Not shown in this fixture
- **Implicit Behavior Constraints**: Not shown in this fixture

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Not shown in this fixture
- **Section Order**: Not shown in this fixture
- **Argument Ordering**: Not shown in this fixture
- **Argument Bullet Conciseness**: Not shown in this fixture
- **Nested Block Field Ordering**: Not shown in this fixture
- **Schema Shape**: Not shown in this fixture
- **Attributes Coverage**: Not shown in this fixture
- **ForceNew Wording**: Not shown in this fixture
- **Conditional Notes**: Not shown in this fixture
- **Note Notation**: Not shown in this fixture
- **Note Accuracy**: Not shown in this fixture
- **Timeouts Readability**: Not shown in this fixture
- **Import Text**: Not shown in this fixture
- **Import Example**: Not shown in this fixture
- **Link Locales**: Not shown in this fixture
- **Examples**: Pass: the existing-object lookup uses identifying arguments.
- **Example Invariants**: Pass: `DOCS-EX-022` does not require backing resources.
- **Example `name` Values**: Pass: `DOCS-EX-007` and `DOCS-EX-015` support the example-prefixed names.

## 🟢 **STRENGTHS**
- The data block identifies the subnet and its parents. The output uses its returned ID.

## 🔵 **OBSERVATIONS**
- Scope: only the supplied synthetic excerpt is assessed.
- Notes: The fixture permits lowercase words separated by hyphens.
- Required notes coverage: No conditional notes required by this example.

## 🔴 **ISSUES** (only actual problems)
- None

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
- No changes required.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Pass

The lookup needs neither new resource blocks nor a different name prefix.
