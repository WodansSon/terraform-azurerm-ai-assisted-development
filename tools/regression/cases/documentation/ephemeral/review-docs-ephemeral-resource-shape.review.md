# 📋 **Code Review - Docs**: azurerm_example_secret

## 📌 **COMPLIANCE RESULT**
- **Status**: Invalid
- **Doc File**: website/docs/ephemeral-resources/example_secret.html.markdown
- **Doc Type**: Ephemeral Resource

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
- **Section Order**: Fail: no runtime note beneath the title.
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
- **Examples**: Fail: managed resource instead of ephemeral read.
- **Example Invariants**: Fail: no ephemeral block.
- **Example `name` Values**: Not shown in this fixture

## 🟢 **STRENGTHS**
- The example uses the documented type name.

## 🔵 **OBSERVATIONS**
- Scope: only the supplied synthetic excerpt is assessed.
- Notes: The example covers page shape, not the full schema.
- Required notes coverage: One required runtime note, none present.

## 🔴 **ISSUES** (only actual problems)
### 🔴 Introduction Omits Ephemeral Resource Requirements
- ⚠️ **Impact**: The introduction promises resource management instead of a temporary read and omits the Terraform 1.10 minimum.
- 🔍 **Evidence**: Title, support note and summary — The page is in the ephemeral-resources directory but uses a managed-resource introduction without a runtime note. (`DOCS-STRUCT-004`, `DOCS-STRUCT-007`, `DOCS-STRUCT-005`)
- 🔧 **Suggested Change**: Identify the ephemeral resource and include the runtime note. (Fix 1)

### 🔴 Example Declares a Managed Resource
- ⚠️ **Impact**: Copying the example would not perform the documented ephemeral read.
- 🔍 **Evidence**: Example Usage — The example declares a `resource` block instead of an `ephemeral` block. (`DOCS-EX-024`)
- 🔧 **Suggested Change**: Use the ephemeral block. (Fix 2)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Restore the Runtime Note
Use `Ephemeral: azurerm_example_secret`, followed immediately by `~> **Note:** Ephemeral Resources are supported in Terraform 1.10 and later.` and a summary describing access to an existing secret.

### 🔧 Fix 2: Correct the Example
Change the primary declaration to `ephemeral "azurerm_example_secret" "example"`. Do not add an Import section.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would identify the ephemeral resource.
- Would document Terraform 1.10 support above the summary.
- Would demonstrate an ephemeral read.

The introduction and example need to describe the ephemeral surface.

Do you want me to apply a patch?
