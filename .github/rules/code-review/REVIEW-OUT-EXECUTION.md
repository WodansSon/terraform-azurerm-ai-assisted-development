Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-OUT-EXECUTION-EOF` as the final marker.

<a name="review-out-007"></a>

### REVIEW-OUT-007: Skill verification footer is allowed when skills were actually used
- Rule: For normal successful routed committed and local review, the final review output must append a verification footer after the entry-point skill's last review section.
- Rule: That verification footer is part of the normal successful output contract, not extra narration.
- Rule: For routed committed and local review, the verification footer must contain `Preflight complete: yes` followed by one `Skill used: <name>` line for each actually used skill.
- Rule: A render-only presentation skill may own footer rendering without adding its own `Skill used:` line, as long as it preserves the actual routed review-skill set supplied by the entry-point skill.
- Rule: Do not infer skill use from file type alone or from loading contracts or instruction files; emit `Skill used:` lines only for skills that were actually loaded and used.
- Rule: If the review body states that a skill was loaded or used, the verification footer should include the matching `Skill used:` line.

<a name="review-out-007a"></a>

### REVIEW-OUT-007A: Normal successful routed reviews use one canonical stage sequence
- Rule: For routed committed and local review, the normal successful stage sequence is `review-coordinator`, `review-reviewer`, `review-architect`, `review-skeptic`, `review-advocate`, `review-moderator`, then `review-presentation`, in that exact order.
- Rule: After preflight succeeds, the entry-point skill must invoke those stages in that exact order and must not skip a later stage merely because an earlier stage appears to have no findings or no visible delta.
- Rule: When a routed stage has no findings or no additional work, the entry-point skill must still invoke it with the appropriate explicit empty or no-op payload for that stage rather than skipping the stage.
- Rule: Preflight hard-stops remain allowed before the routed stage sequence begins; once the normal successful routed path starts, missing stages are invalid.

<a name="review-out-007b"></a>

### REVIEW-OUT-007B: Verification footer must be backed by an execution ledger
- Rule: When a routed review emits a verification footer, the workflow must maintain a current-run execution ledger containing `requiredStages` and `executedStages`.
- Rule: For the normal successful routed path, `requiredStages` and `executedStages` must match exactly in content and order before the final review body may be emitted.
- Rule: `verificationFooter.skillsUsed` must be derived mechanically from `executedStages`, preserving order and excluding only the render-only `review-presentation` stage.
- Rule: If `requiredStages` and `executedStages` do not match exactly, the workflow must hard-stop instead of emitting a normal review body.

<!-- REVIEW-OUT-EXECUTION-EOF -->
