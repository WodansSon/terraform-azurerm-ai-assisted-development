Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-OUT-FREEZE-EOF` as the final marker.

<a name="review-out-005"></a>

### REVIEW-OUT-005: Successful fresh runs must emit the full current template
- Rule: If the mandatory procedure succeeds for the selected review type, emit the full current routed review template.
- Rule: When the selected review type routes [`review-presentation`](../../skills/review-presentation/SKILL.md), the final successful review body must follow `.github/contracts/review-presentation.md`.
- Rule: When the selected review type does not route [`review-presentation`](../../skills/review-presentation/SKILL.md), the final successful review body must follow the template defined by that workflow's entry-point skill.
- Rule: For routed committed and local review, a normal successful review body is valid only when both conditions hold: the evidence and findings were gathered in a fresh run under the current contracts, and the final rendered body exactly matches the current [review presentation contract](../../contracts/review-presentation.md).
- Rule: If either condition fails, the workflow must fail closed and must not emit a normal review body.
- Rule: Do not short-circuit to a previous review, a delta-only summary, or wording such as `same findings as before` or `no change from the last review`.
- Rule: This applies even when the reviewed code, linter findings, or conclusions are unchanged from an earlier invocation.
- Rule: Current routed template/layout requirements are part of the output contract and must be honored on every successful fresh run.

<a name="review-out-006"></a>

### REVIEW-OUT-006: Freeze the review before emitting final output
- Rule: Complete evidence gathering, silent verification, file coverage checks, linter classification, and finding classification before emitting the first character of the normal review output.
- Rule: Treat the findings set as frozen before writing the review body. Do not continue investigating, reopen scope, or append newly discovered findings after the normal review output has started.
- Rule: If additional verification or one more read becomes necessary while drafting, stop drafting silently, finish that verification, refreeze the findings set, and then emit one complete review body.
- Rule: Do not use user-visible self-correction or second-pass wording inside the normal review output, such as `one more thing`, `actually`, `updating this review`, `adding another issue`, or similar mid-review amendments.

<!-- REVIEW-OUT-FREEZE-EOF -->
