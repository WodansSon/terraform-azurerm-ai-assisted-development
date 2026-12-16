# 📋 **Code Review - Docs**: azurerm_example_item

## 📌 **COMPLIANCE RESULT**
- **Status**: Invalid
- **Doc File**: website/docs/r/example_item.html.markdown
- **Doc Type**: Resource

## 🧾 **SCHEMA SNAPSHOT**
- **Schema File(s)**: Unavailable; standards-only audit
- **Required Args**: Unverified
- **Optional Args**: Unverified
- **Next-major Deprecated Fields**: Unverified
- **Computed Attributes**: Unverified
- **ForceNew Fields**: Unverified
- **Cross-field Constraints**: Unverified
- **Diff-time Constraints**: Unverified
- **Implicit Behavior Constraints**: Unverified

## 📊 **DOC STANDARDS CHECK**
- **Frontmatter**: Not shown
- **Section Order**: Not shown
- **Argument Ordering**: Unverified
- **Argument Bullet Conciseness**: Pass: the descriptions stay focused on the fields.
- **Nested Block Field Ordering**: Not shown
- **Schema Shape**: Unverified
- **Attributes Coverage**: Unverified
- **ForceNew Wording**: Unverified
- **Conditional Notes**: Unverified
- **Note Notation**: Not shown
- **Note Accuracy**: Unverified
- **Timeouts Readability**: Not shown
- **Import Text**: Not shown
- **Import Example**: Not shown
- **Link Locales**: Not shown
- **Examples**: Not shown
- **Example Invariants**: Not shown
- **Example `name` Values**: Not shown

## 🟢 **STRENGTHS**
- The `tier` list uses a serial comma, and `strategy` correctly joins two values without one.

## 🔵 **OBSERVATIONS**
- The excerpt alone cannot establish which modes the schema accepts (`DOCS-EVID-001`).
- Notes: None shown.
- Required notes coverage: Unverified.

## 🔴 **ISSUES** (only actual problems)
### 🔵 Missing Oxford Comma in Mode Choices
- ⚠️ **Impact**: The three choices use different punctuation from the adjacent tier list.
- 🔍 **Evidence**: `mode` — “`Automatic`, `Manual` and `None`” lacks a comma before “and”. (`DOCS-WORD-005`)
- 🔧 **Suggested Change**: Insert a comma after `Manual`. (Fix 1)

### 🔵 Missing Oxford Comma in Schedule Options
- ⚠️ **Impact**: The final two intervals read as a pair rather than separate choices.
- 🔍 **Evidence**: `schedule` — “daily, weekly or monthly” lacks a comma before “or”. (`DOCS-WORD-005`)
- 🔧 **Suggested Change**: Insert a comma after “weekly”. (Fix 2)

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
### 🔧 Fix 1: Separate the Mode Choices
Insert a comma immediately after the closing backtick of `Manual`.

### 🔧 Fix 2: Separate the Schedule Options
Insert a comma after “weekly” before “or monthly”.

## 🏆 **OVERALL ASSESSMENT**
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
- Would correct the `mode` list.
- Would correct the `schedule` list.
- Would preserve all listed values and the other two bullets.

The punctuation changes need only the supplied page text. Schema parity is unverified.

Do you want me to apply a patch?
