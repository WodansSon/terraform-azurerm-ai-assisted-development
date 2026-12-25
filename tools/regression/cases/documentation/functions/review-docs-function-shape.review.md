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
- **Examples**: Fail: unqualified function call, nonexistent result attribute and incorrect configuration fence.
- **Example Invariants**: Fail: the page example cannot invoke the provider function.
- **Example `name` Values**: Not applicable

## 🟢 **STRENGTHS**
- The page filename matches `Metadata`, and the numbered parameter matches `Definition`.

## 🔵 **OBSERVATIONS**
- Notes: The provider block and `text` signature fence are valid here.
- Required notes coverage: No runtime note is required in the current format.

## 🔴 **ISSUES** (only actual problems)
### 🔴 Titles Misidentify the Function
- ⚠️ **Impact**: The page presents a function as a resource.
- 🔍 **Evidence**: Frontmatter and heading — The title uses `Azure Resource Manager:` and the heading prefixes the name with `azurerm_`, unlike the name in `Metadata` in `legacy.go`. (`DOCS-FUNC-002`, `DOCS-FUNC-006`)
- 🔧 **Suggested Change**: Use the current function titles. (Fix 1)

### 🔴 Example Omits the Provider Qualifier
- ⚠️ **Impact**: Terraform cannot resolve the call as an AzureRM function.
- 🔍 **Evidence**: Example Usage — The page calls `example_parse_resource_id` without `provider::azurerm::`. (`DOCS-FUNC-001`, `DOCS-FUNC-004`)
- 🔧 **Suggested Change**: Qualify the call on the page. (Fix 2)

### 🔴 Signature Hides the Object Result
- ⚠️ **Impact**: Readers cannot tell which attributes they can access.
- 🔍 **Evidence**: Signature and end of page — The signature returns `string` and the page ends after `Arguments`, but `Definition` in `legacy.go` declares an object with `labels` and `name`. (`DOCS-FUNC-005`, `DOCS-FUNC-006`)
- 🔧 **Suggested Change**: Correct the signature and describe the object attributes. (Fix 3)

### 🔴 Output Selects a Missing Result Attribute
- ⚠️ **Impact**: Terraform rejects the `parsed_name` expression even though the qualified call is valid.
- 🔍 **Evidence**: Example Usage — The output selects `.label`, but `Definition` and `Run` in `legacy.go` expose only `name` and `labels`. (`DOCS-FUNC-001`, `DOCS-FUNC-004`)
- 🔧 **Suggested Change**: Select the string member `name`. (Fix 4)

### 🔵 Configuration Fence Uses the Wrong Label
- ⚠️ **Impact**: The example does not follow the toolkit's configuration formatting rule.
- 🔍 **Evidence**: Example Usage — The opening fence uses `terraform`. The toolkit requires `hcl` on function pages even though the published resource and data source standard excludes functions. (`DOCS-EX-001`, `DOCS-FMT-003`)
- 🔧 **Suggested Change**: Relabel the configuration fence. (Fix 5)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Correct the Function Titles
Use the registered name to produce `Function: example_parse_resource_id` for both `page_title` and the top-level heading.

### 🔧 Fix 2: Correct the Function Example
Use `provider::azurerm::example_parse_resource_id("item/blue")` in the page example.

### 🔧 Fix 3: Show the Object Result
The signature must read `example_parse_resource_id(id string) object`. Follow `Arguments` with `Return Type` listing `labels` (Map of Strings) and `name` (String).

### 🔧 Fix 4: Select the Returned Name
In `parsed_name`, change only `.label` to `.name` after the qualified call.

### 🔧 Fix 5: Correct the Configuration Fence
Change the opening fence label under `Example Usage` from `terraform` to `hcl`.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would identify the function in both titles.
- Would demonstrate the provider-qualified invocation and select the returned name.
- Would document both object members.
- Would use the shared configuration fence.

Only the page needs correction. `Metadata` and `Definition` already supply the correct name and return shape.

Do you want me to apply a patch?
