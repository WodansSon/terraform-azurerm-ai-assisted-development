# 📋 **Code Review - Docs**: azurerm_example_gateway

## 📌 **COMPLIANCE RESULT**
- **Status**: Invalid
- **Doc File**: website/docs/r/example_gateway.html.markdown
- **Doc Type**: Resource

## 🧾 **SCHEMA SNAPSHOT**
- **Schema File(s)**: Not shown in this fixture
- **Required Args**: Not shown in this fixture
- **Optional Args**: `sku_name`
- **Next-major Deprecated Fields**: Not shown in this fixture
- **Computed Attributes**: Not shown in this fixture
- **ForceNew Fields**: `sku_name`
- **Cross-field Constraints**: Not shown in this fixture
- **Diff-time Constraints**: Not shown in this fixture
- **Implicit Behavior Constraints**: Not shown in this fixture

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Not shown in this fixture
- **Section Order**: Not shown in this fixture
- **Argument Ordering**: Not shown in this fixture
- **Argument Bullet Conciseness**: Fail: the last sentence is operational advice.
- **Nested Block Field Ordering**: Not shown in this fixture
- **Schema Shape**: Not shown in this fixture
- **Attributes Coverage**: Not shown in this fixture
- **ForceNew Wording**: Pass: the standard sentence follows the default.
- **Conditional Notes**: Not shown in this fixture
- **Note Notation**: Not shown in this fixture
- **Note Accuracy**: Not shown in this fixture
- **Timeouts Readability**: Not shown in this fixture
- **Import Text**: Not shown in this fixture
- **Import Example**: Not shown in this fixture
- **Link Locales**: Not shown in this fixture
- **Examples**: Not shown in this fixture
- **Example Invariants**: Not shown in this fixture
- **Example `name` Values**: Not shown in this fixture

## 🟢 **STRENGTHS**
- The definition, `Possible values are`, `Defaults to` and `Changing this forces a new resource to be created.` belong together.

## 🔵 **OBSERVATIONS**
- Scope: only the supplied synthetic excerpt is assessed.
- Notes: The number of sentences alone is not a defect.
- Required notes coverage: One supplemental caveat, no adjacent informational note.

## 🔴 **ISSUES** (only actual problems)
### 🟡 Regional Capacity Advice Blurs the SKU Definition
- ⚠️ **Impact**: Readers could mistake operational advice for a restriction on which SKU they can select.
- 🔍 **Evidence**: `sku_name` — The final sentence advises when to choose a SKU. The fixture establishes the allowed values, default and replacement behavior, not a regional capacity constraint. (`DOCS-ARG-011`, `DOCS-NOTE-003`)
- 🔧 **Suggested Change**: Move only the capacity advice to a note. (Fix 1)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Separate Operational Advice
Move the sentence beginning `Choose the SKU` to an adjacent `-> **Note:**`. Keep all four standard sentences in the bullet.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would retain the field definition and enum.
- Would keep the default and replacement text inline.
- Would move the regional-capacity guidance into a note.

The field needs one note split, not a rewrite based on sentence count.

Do you want me to apply a patch?
