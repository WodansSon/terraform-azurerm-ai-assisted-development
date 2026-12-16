# 📋 **Code Review - Docs**: example_parse_resource_id

## 📌 **COMPLIANCE RESULT**
- **Status**: Invalid
- **Doc File**: website/docs/functions/example_parse_resource_id.html.markdown
- **Doc Type**: Function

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
- **Section Order**: Fail: missing runtime note and function sections.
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
- **Examples**: Fail: the data block does not call the function.
- **Example Invariants**: Fail: missing provider-qualified call.
- **Example `name` Values**: Not shown in this fixture

## 🟢 **STRENGTHS**
- The filename identifies the target function.

## 🔵 **OBSERVATIONS**
- Scope: only the supplied synthetic excerpt is assessed.
- Notes: The example covers page shape, not the full schema.
- Required notes coverage: One required runtime note, none present.

## 🔴 **ISSUES** (only actual problems)
### 🔴 Function Signature and Runtime Requirements Are Missing
- ⚠️ **Impact**: Readers cannot determine how to call the function or which versions support it.
- 🔍 **Evidence**: Introduction and reference sections — The function page uses a resource introduction and argument reference without a signature or runtime note. (`DOCS-STRUCT-001`, `DOCS-STRUCT-004`, `DOCS-STRUCT-005`, `DOCS-STRUCT-008`)
- 🔧 **Suggested Change**: Restore the function-specific sections. (Fix 1)

### 🔴 Example Queries a Data Source Instead of Calling the Function
- ⚠️ **Impact**: Readers cannot use the example to invoke the documented function.
- 🔍 **Evidence**: Example Usage — The filename identifies `example_parse_resource_id`, but the example only queries a data source. The fixture supplies no parameter list. (`DOCS-EX-025`)
- 🔧 **Suggested Change**: Demonstrate the provider-qualified call. (Fix 2)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Correct the Function Page
Use `Function: example_parse_resource_id`, then `~> **Note:** Provider-defined functions are supported in Terraform 1.8 and later, and are available from version 4.0 of the provider.` Describe parsing, then order the sections as `Example Usage`, `Signature`, `Arguments`.

### 🔧 Fix 2: Correct the Function Example
Show `provider::azurerm::example_parse_resource_id(...)` using the parameters from the function definition. Do not infer parameter values from the unrelated data source.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would restore the title and runtime note.
- Would use the function reference sections.
- Would demonstrate the provider-qualified invocation.

Restore the function page and verify the signature against its definition before filling in arguments.

Do you want me to apply a patch?
