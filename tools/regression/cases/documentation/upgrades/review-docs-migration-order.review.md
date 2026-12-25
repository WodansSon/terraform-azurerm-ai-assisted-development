# 📋 **Code Review - Docs**: azurerm_example_worker

## 📌 **COMPLIANCE RESULT**
- **Status**: Invalid
- **Doc File**: website/docs/d/example_worker.html.markdown
- **Doc Type**: Data Source

## 🧾 **SCHEMA SNAPSHOT**
- **Schema File(s)**: `internal/services/example/resources/example_worker/data_source.go`
- **Required Args**: `name`, `resource_group_name`, `parent_name`
- **Optional Args**: None
- **Next-major Deprecated Fields**: `legacy_code` is removed in 6.0 without replacement.
- **Computed Attributes**: `id`, `details`, `location`, and compatibility-only `legacy_code`
- **ForceNew Fields**: Not applicable
- **Cross-field Constraints**: None
- **Diff-time Constraints**: None
- **Implicit Behavior Constraints**: None

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Not shown
- **Section Order**: Not shown
- **Argument Ordering**: Fail: the parent name precedes the Resource Group.
- **Argument Bullet Conciseness**: Not shown
- **Nested Block Field Ordering**: Pass: `address`, `id`, `zone` are alphabetical.
- **Schema Shape**: Pass: the lookup uses three required inputs.
- **Attributes Coverage**: Pass: `legacy_code` is correctly omitted under `DOCS-DEPR-002`.
- **ForceNew Wording**: Not applicable
- **Conditional Notes**: Not applicable
- **Note Notation**: Not shown
- **Note Accuracy**: Not shown
- **Timeouts Readability**: Not shown
- **Import Text**: Not applicable
- **Import Example**: Not applicable
- **Link Locales**: Not shown
- **Examples**: Not shown
- **Example Invariants**: Not shown
- **Example `name` Values**: Not shown

## 🟢 **STRENGTHS**
- The page lists computed `location` only in Attributes Reference.

## 🔵 **OBSERVATIONS**
- Notes: None shown.
- Required notes coverage: No page-level warning is needed for a single output removal.

## 🔴 **ISSUES** (only actual problems)
### 🔴 Missing Data Source Output Migration
- ⚠️ **Impact**: Users upgrading to 6.0 have no warning that references to the removed output will fail.
- 🔍 **Evidence**: `website/docs/6.0-upgrade-guide.html.markdown` — Only the resource entry covers `legacy_code`. The data source schema drops that output in 6.0 too. (`DOCS-DEPR-003`, `DOCS-DEPR-004`)
- 🔧 **Suggested Change**: Add the removal to the existing data source entry. (Fix 1)

### 🔵 Reversed Parent Inputs
- ⚠️ **Impact**: The lookup lists parent inputs in the opposite order from the ID path.
- 🔍 **Evidence**: Arguments Reference — `data_source.go` builds `resourceGroups/{resource_group_name}/parents/{parent_name}/workers/{name}` in Read, but the page puts `parent_name` before `resource_group_name` after the leaf. (`DOCS-ARG-002`, `DOCS-ARG-010`)
- 🔧 **Suggested Change**: Move `resource_group_name` immediately after `name`. (Fix 2)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Document the Output Removal
Under Breaking Changes in Data Sources, append “The deprecated `legacy_code` property has been removed without replacement.” as a bullet under the existing `azurerm_example_worker` heading.

### 🔧 Fix 2: Order the Lookup Inputs
Order the three argument bullets `name`, `resource_group_name`, `parent_name`.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would document the output removal in the correct section.
- Would retain the separate resource entry.
- Would put the lookup inputs in the expected order.

The reference page needs a reorder, not a restored output. The migration belongs in the 6.0 guide.

Do you want me to apply a patch?
