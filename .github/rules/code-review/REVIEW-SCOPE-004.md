Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-004-EOF` as the final marker.

<a name="review-scope-004"></a>

### REVIEW-SCOPE-004: Prompt, instruction, and skill changes must review determinism and alignment
- Rule: When `.github/prompts/**`, `.github/instructions/**`, `.github/contracts/**`, `.github/rules/**`, `.github/companions/**`, `.github/skills/**`, or related customization files change, review for determinism, source precedence, and rule alignment.
- Rule: Check for duplicated normative rules when a shared contract exists, stale embedded policy that can drift, broken recursion-prevention logic, and unstable or contradictory output-shape requirements.
- Rule: Exact hard-stop text, verification markers, and other deliberately stable user-facing strings must be preserved unless there is an intentional reason to change them.

<!-- REVIEW-SCOPE-004-EOF -->
