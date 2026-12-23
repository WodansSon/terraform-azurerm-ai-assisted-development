# 📋 **Code Review - Docs**: azurerm_example_subnet

## 📌 **COMPLIANCE RESULT**
- **Status**: Invalid
- **Doc File**: website/docs/d/example_subnet.html.markdown
- **Doc Type**: Data Source

## 🧾 **SCHEMA SNAPSHOT**
- **Schema File(s)**: Not supplied
- **Required Args**: `name`, `virtual_network_name`, `resource_group_name`
- **Optional Args**: Not supplied
- **Next-major Deprecated Fields**: Not supplied
- **Computed Attributes**: `id` is a non-sensitive result
- **ForceNew Fields**: Not applicable
- **Cross-field Constraints**: Not supplied
- **Diff-time Constraints**: Not supplied
- **Implicit Behavior Constraints**: Not supplied

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Not supplied
- **Section Order**: Not supplied
- **Argument Ordering**: Not supplied
- **Argument Bullet Conciseness**: Not supplied
- **Nested Block Field Ordering**: Not supplied
- **Schema Shape**: Not supplied
- **Attributes Coverage**: Not supplied
- **ForceNew Wording**: Not applicable
- **Conditional Notes**: Not applicable
- **Note Notation**: Not applicable
- **Note Accuracy**: Not applicable
- **Timeouts Readability**: Not supplied
- **Import Text**: Not applicable
- **Import Example**: Not applicable
- **Link Locales**: Not applicable
- **Examples**: Fail: the lookup has no result output.
- **Example Invariants**: Fail: the selectors identify the object but do not show a returned value.
- **Example `name` Values**: Pass: the names use allowed lowercase words and hyphens.

## 🟢 **STRENGTHS**
- The example identifies an existing subnet without creating it.

## 🔵 **OBSERVATIONS**
- Only the example and supplied lookup facts are available.
- Notes: None in the example.
- Required notes coverage: No conditional notes apply.

## 🔴 **ISSUES** (only actual problems)

### 🔴 Missing Lookup Output
- ⚠️ **Impact**: Readers can query the subnet but cannot see how to retrieve its ID.
- 🔍 **Evidence**: `Example Usage` — The example ends after the `data` block without an `output` showing the result. (`DOCS-EX-022`)
- 🔧 **Suggested Change**: Return the subnet ID in an output. (Fix 1)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**

### 🔧 Fix 1: Show the Subnet ID
After the lookup in the same HCL example, add an output named `subnet_id` with `value` set to `data.azurerm_example_subnet.example.id`.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- The example would retain its three lookup inputs.
- The output would reference the declared instance.
- Readers would see the returned ID without creating a subnet.

The missing output is the only defect in the supplied example.

Do you want me to apply a patch?
