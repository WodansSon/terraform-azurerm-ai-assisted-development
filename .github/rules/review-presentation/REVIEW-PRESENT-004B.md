Part of the [owning contract](../../contracts/review-presentation.md). Read this rule to EOF and verify `REVIEW-PRESENT-004B-EOF` as the final marker.

<a name="review-present-004b"></a>

### REVIEW-PRESENT-004B: Structured findings in issues and observations render as heading-based finding blocks
- Rule: When a finding item in `observations` or `issues` is a structured finding object from `.github/instructions/review-presentation-input.schema.json`, render it in this exact shape instead of the normal plain-bullet form:

```markdown
#### ${inlinePrefix}${summary}
- ⚠️ **Impact**: ${impact}
- 🔍 **Evidence**: ${evidence}
- 🔧 **Suggested Change**: ${suggestedChange}
```

- Rule: For structured findings rendered in `ISSUES`, `inlinePrefix` must be the severity-specific priority emoji plus a trailing space, using the exact severity-to-emoji mappings from [REVIEW-PRESENT-004C], for example `🔥 `, `🔴 `, `🟡 `, or `🔵 `.
- Rule: For structured findings rendered in `OBSERVATIONS`, `inlinePrefix` must be exactly `ℹ️ `.
- Rule: Render the supplied `summary` text after the inline prefix without adding extra punctuation or changing the summary text casing; title-case normalization remains upstream moderator responsibility even when the title prefix is emoji-only.
- Rule: Render `Impact`, `Evidence`, and `Suggested Change` as three separate top-level bullet lines immediately below the finding heading, in that exact order.
- Rule: Those three structured finding lines must use these exact emoji-prefixed labels in `ISSUES` and `OBSERVATIONS`: `⚠️ **Impact**:`, `🔍 **Evidence**:`, and `🔧 **Suggested Change**:`.
- Rule: Do not inline those fields onto the heading line, do not place them inside a parent bullet item, and do not use hidden HTML or escaped HTML separators between them.
- Rule: When `Suggested Change` is absent, render only the `Impact` bullet followed by the `Evidence` bullet.
- Rule: If `suggestedChange` is absent, omit the `Suggested Change` line.
- Rule: If `currentCode` is present, render a `**Current Code:**` label followed by a fenced code block using `codeLanguage` when supplied.
- Rule: If `currentCode` and `correctedCode` are both present, render a `**Suggested Code:**` label followed by a fenced code block containing only the replacement snippet, using `codeLanguage` when supplied.
- Rule: If `correctedCode` is present without `currentCode`, render a fenced code block immediately after the `Suggested Change` line, using `codeLanguage` when supplied.
- Rule: For non-empty `observations` and `issues`, structured finding objects are mandatory. Plain-string fallback is forbidden for those sections except the explicit empty-state payload `- None`.
- Rule: If the payload for one of those non-empty sections is not presentation-complete under the schema and this contract, the normal successful review body is invalid and the entry-point skill must hard-stop instead of rendering a fallback shape.

Example:

````markdown
### 🔴 **ISSUES**
#### ${priorityEmoji} ${summary}
- ⚠️ **Impact**: ${impact}
- 🔍 **Evidence**: ${evidence}
- 🔧 **Suggested Change**: ${suggestedChange}

**Current Code:**

```text
${currentCode}
```

**Suggested Code:**

```text
${correctedCode}
```
````

Observation example:

```markdown
### 🔵 **OBSERVATIONS**
#### ℹ️ ${summary}
- ⚠️ **Impact**: ${impact}
- 🔍 **Evidence**: ${evidence}
```

<!-- Contract Rule References -->

[REVIEW-PRESENT-004C]: ./REVIEW-PRESENT-004C.md#review-present-004c

<!-- REVIEW-PRESENT-004B-EOF -->
