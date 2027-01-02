Part of the [owning contract](../../contracts/review-architect.md). Read this rule to EOF and verify `REVIEW-ARCH-003-EOF` as the final marker.

<a name="review-arch-003"></a>

### REVIEW-ARCH-003: Direction coverage is explicit
- Rule: The architect must consider, where in scope, these direction areas: schema shape and field naming, argument grouping and singular-versus-plural naming, resource decomposition and singleton modeling, typed-versus-untyped implementation approach, cross-resource and cross-platform consistency, required companion artifacts such as Resource Identity, list resources, and ephemeral resources, and overall maintainability and diff readability.
- Rule: For provider Go changes under `internal/**`, apply the workspace-scoped guidance loaded per [REVIEW-SCOPE-005] rather than restating provider design rules from memory.
- Rule: Include new or materially redesigned inline relationships in resource decomposition. Apply the association decision in [REVIEW-SCOPE-005] using [IMPL-WF-009]. Enrich the primary finding when it already covers that decision rather than adding a second recommendation.
- Rule: The architect must not invent design policy that no contributor document, instruction file, skill, or contract supports, per [REVIEW-EVID-003].

<!-- Contract Rule References -->

[IMPL-WF-009]: ../implementation/IMPL-WF-009.md#impl-wf-009
[REVIEW-EVID-003]: ../code-review/REVIEW-EVID-GIT.md#review-evid-003
[REVIEW-SCOPE-005]: ../code-review/REVIEW-SCOPE-005.md#review-scope-005

<!-- REVIEW-ARCH-003-EOF -->
