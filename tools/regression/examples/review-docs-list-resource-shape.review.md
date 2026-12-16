# 📋 **Code Review - Docs**: azurerm_example_network_profile

## 📌 **COMPLIANCE RESULT**
- **Status**: Invalid
- **Doc File**: website/docs/list-resources/example_network_profile.html.markdown
- **Doc Type**: List Resource

## 🧾 **SCHEMA SNAPSHOT**
- **Schema File(s)**: Not shown in this fixture
- **Required Args**: Not shown in this fixture
- **Optional Args**: Not shown in this fixture
- **Next-major Deprecated Fields**: Not shown in this fixture
- **Computed Attributes**: Not shown in this fixture
- **ForceNew Fields**: Not shown in this fixture
- **Cross-field Constraints**: Not shown in this fixture
- **Diff-time Constraints**: Not shown in this fixture
- **Implicit Behavior Constraints**: Not shown in this fixture

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Not shown in this fixture
- **Section Order**: Fail: the query section uses the managed-resource heading.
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
- **Examples**: Fail: the example declares a resource.
- **Example Invariants**: Fail: no list query.
- **Example `name` Values**: Not shown in this fixture

## 🟢 **STRENGTHS**
- The example names the documented Terraform type.

## 🔵 **OBSERVATIONS**
- Scope: only the supplied synthetic excerpt is assessed.
- Notes: The example covers page shape, not the full schema.
- Required notes coverage: No conditional note is established by this excerpt.

## 🔴 **ISSUES** (only actual problems)
### 🔴 List Resource Page Describes Resource Management
- ⚠️ **Impact**: Readers could mistake query arguments for settings that manage the resources.
- 🔍 **Evidence**: Title, summary and argument section — The path identifies a list resource, but the page describes management and uses a plural argument heading. (`DOCS-STRUCT-004`, `DOCS-STRUCT-005`, `DOCS-STRUCT-001`, `DOCS-FMT-001`)
- 🔧 **Suggested Change**: Use the query-specific page structure. (Fix 1)

### 🔴 Example Omits the List Query
- ⚠️ **Impact**: Readers cannot use the example to enumerate existing resources.
- 🔍 **Evidence**: Example Usage — The example declares a managed resource instead of the documented list query. (`DOCS-EX-023`)
- 🔧 **Suggested Change**: Show the query using a `list` block. (Fix 2)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Correct the Page Structure
Use `List resource: azurerm_example_network_profile`, a summary beginning with `Lists` and ending in `resources.`, and `Argument Reference` with `This list resource supports the following arguments:`.

### 🔧 Fix 2: Use the List Block
Use `list "azurerm_example_network_profile" "example"` instead of a managed-resource block. Do not add managed-resource scaffolding.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would correct the title and summary.
- Would use the query argument heading and introduction.
- Would demonstrate a list query.

Use the list-resource structure and a query for the documented type.

Do you want me to apply a patch?
