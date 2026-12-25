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
- **ForceNew Fields**: Not shown in this fixture
- **Cross-field Constraints**: Not shown in this fixture
- **Diff-time Constraints**: Not shown in this fixture
- **Implicit Behavior Constraints**: Not shown in this fixture

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Not shown in this fixture
- **Section Order**: Not shown in this fixture
- **Argument Ordering**: Not shown in this fixture
- **Argument Bullet Conciseness**: Fail: the default is detached from the field.
- **Nested Block Field Ordering**: Not shown in this fixture
- **Schema Shape**: Not shown in this fixture
- **Attributes Coverage**: Not shown in this fixture
- **ForceNew Wording**: Not shown in this fixture
- **Conditional Notes**: Not shown in this fixture
- **Note Notation**: Not shown in this fixture
- **Note Accuracy**: Fail: the note contains the field default.
- **Timeouts Readability**: Not shown in this fixture
- **Import Text**: Not shown in this fixture
- **Import Example**: Not shown in this fixture
- **Link Locales**: Not shown in this fixture
- **Examples**: Not shown in this fixture
- **Example Invariants**: Not shown in this fixture
- **Example `name` Values**: Not shown in this fixture

## 🟢 **STRENGTHS**
- The example identifies the two SKU values and the default.

## 🔵 **OBSERVATIONS**
- Scope: only the supplied synthetic excerpt is assessed.
- Notes: The fixture establishes wording and placement only.
- Required notes coverage: One misplaced default; no conditional note is shown.

## 🔴 **ISSUES** (only actual problems)
### 🔵 SKU Values Use Nonstandard Wording
- ⚠️ **Impact**: Readers scanning for the standard phrase `Possible values are` will not find the supported SKUs.
- 🔍 **Evidence**: `sku_name` — The argument introduces `Standard` and `Premium` with `Valid values are`. (`DOCS-WORD-002`)
- 🔧 **Suggested Change**: Use the standard introduction. (Fix 1)

### 🔵 SKU Default Appears in a Warning
- ⚠️ **Impact**: Readers must look outside the argument description to learn which SKU applies when they omit the field.
- 🔍 **Evidence**: Note below `sku_name` — A standalone warning identifies `Standard` as the default. (`DOCS-ARG-004`, `DOCS-ARG-011`)
- 🔧 **Suggested Change**: Move the default back into the argument bullet. (Fix 2)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Correct the Enum Introduction
Replace `Valid values are` with `Possible values are` in the field bullet.

### 🔧 Fix 2: Restore the Default
Move `Defaults to Standard` after the enum sentence, preserving the inline code formatting of `Standard`, and remove the empty note.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would correct the enum introduction.
- Would put the default back in the bullet.
- Would remove the redundant note.

Correct both wording and placement without changing the listed values.

Do you want me to apply a patch?
