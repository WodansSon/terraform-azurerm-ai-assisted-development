# 📋 **Code Review - Docs**: example_parse_resource_id

## 📌 **COMPLIANCE RESULT**
- **Status**: Invalid
- **Doc File**: website/docs/functions/example_parse_resource_id.html.markdown
- **Doc Type**: Function

## 🧾 **SCHEMA SNAPSHOT**
- **Schema File(s)**: `internal/provider/framework/provider.go`, `internal/provider/function/legacy.go`
- **Required Args**: `id` (String)
- **Optional Args**: None
- **Next-major Deprecated Fields**: Not established
- **Computed Attributes**: Not applicable; the result is an object.
- **ForceNew Fields**: Not applicable
- **Cross-field Constraints**: Not applicable
- **Diff-time Constraints**: Not applicable
- **Implicit Behavior Constraints**: `Run` returns an object for the example input.

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Fail: legacy title on a current page.
- **Section Order**: Fail: missing `Return Type` after `Arguments`.
- **Argument Ordering**: Pass: `id` is the sole parameter.
- **Argument Bullet Conciseness**: Pass
- **Nested Block Field Ordering**: Not applicable
- **Schema Shape**: Fail: the signature claims a string.
- **Attributes Coverage**: Fail: both object members are absent.
- **ForceNew Wording**: Not applicable
- **Conditional Notes**: Not applicable
- **Note Notation**: Not applicable
- **Note Accuracy**: Not applicable
- **Timeouts Readability**: Not applicable
- **Import Text**: Not applicable
- **Import Example**: Not applicable
- **Link Locales**: Not applicable
- **Examples**: Fail: unqualified function call.
- **Example Invariants**: Fail: the page example cannot invoke the provider function.
- **Example `name` Values**: Not applicable

## 🟢 **STRENGTHS**
- The page filename matches `Metadata`, and the numbered parameter matches `Definition`.

## 🔵 **OBSERVATIONS**
- Notes: The `terraform` fence and provider block are valid here.
- Required notes coverage: No runtime note is required in the current format.

## 🔴 **ISSUES** (only actual problems)
### 🔴 Titles Misidentify the Function
- ⚠️ **Impact**: The page presents a function as a resource.
- 🔍 **Evidence**: Frontmatter and heading — The title uses `Azure Resource Manager:` and the heading prefixes the name with `azurerm_`, unlike the name in `Metadata` in `legacy.go`. (`DOCS-FM-010`, `DOCS-STRUCT-004`)
- 🔧 **Suggested Change**: Use the current function titles. (Fix 1)

### 🔴 Example Omits the Provider Qualifier
- ⚠️ **Impact**: Terraform cannot resolve the call as an AzureRM function.
- 🔍 **Evidence**: Example Usage — The page calls `example_parse_resource_id` without `provider::azurerm::`. (`DOCS-EVID-003`, `DOCS-EX-025`)
- 🔧 **Suggested Change**: Qualify the call on the page. (Fix 2)

### 🔴 Signature Hides the Object Result
- ⚠️ **Impact**: Readers cannot tell which attributes they can access.
- 🔍 **Evidence**: Signature and end of page — The signature returns `string` and the page ends after `Arguments`, but `Definition` in `legacy.go` declares an object with `labels` and `name`. (`DOCS-ARG-013`, `DOCS-STRUCT-002`)
- 🔧 **Suggested Change**: Correct the signature and describe the object attributes. (Fix 3)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Correct the Function Titles
Use the registered name to produce `Function: example_parse_resource_id` for both `page_title` and the top-level heading.

### 🔧 Fix 2: Correct the Function Example
Use `provider::azurerm::example_parse_resource_id("item/blue")` in the page example.

### 🔧 Fix 3: Show the Object Result
The signature must read `example_parse_resource_id(id string) object`. Follow `Arguments` with `Return Type` listing `labels` (Map of Strings) and `name` (String).

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would identify the function in both titles.
- Would demonstrate the provider-qualified invocation.
- Would document both object members.

Only the page needs correction. `Metadata` and `Definition` already supply the correct name and return shape.

Do you want me to apply a patch?
