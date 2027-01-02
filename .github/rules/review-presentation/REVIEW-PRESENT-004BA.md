Part of the [owning contract](../../contracts/review-presentation.md). Read this rule to EOF and verify `REVIEW-PRESENT-004BA-EOF` as the final marker.

<a name="review-present-004ba"></a>

### REVIEW-PRESENT-004BA: Structured strengths preserve the expanded positive-feedback card format
- Rule: When a finding item in `strengths` is a structured finding object from `.github/instructions/review-presentation-input.schema.json`, render it in this exact shape instead of the normal plain-bullet form:

```markdown
#### ${reviewTypeEmoji} ${reviewTypeLabel}: ${summary}
* **Priority**: ${priorityEmoji}
* **File**: ${file}
* **Evidence**: ${evidence}
* **Impact**: ${impact}
```

- Rule: Structured strengths must not render `Suggested Change`, `Current Code`, or `Suggested Code` blocks.
- Rule: Plain-string strengths remain allowed when the payload intentionally uses simple strength bullets.

<!-- REVIEW-PRESENT-004BA-EOF -->
