Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-004A-EOF` as the final marker.

<a name="review-scope-004a"></a>

### REVIEW-SCOPE-004A: Reference docs under website/docs defer to the documentation contracts
- Rule: For affected reference pages, examples, and migration checks in [REVIEW-SCOPE-004B], load `.github/contracts/documentation-shared.md`. Follow its contract selection and on-demand example policy. Return to Step 3 for newly relevant guidance before completing coverage. Apply page structure only to the documented object.
  - Schema-backed objects ([DOCS-STRUCT-006]) and migrations: `.github/contracts/documentation.md`.
  - Functions ([DOCS-FUNC-001]): `.github/contracts/function-documentation.md`.
- Rule: The `DOCS-*` rules govern these checks. Companion pages and examples in the provider snapshot are evidence, not optional toolkit guides. Inspect the relevant files even when no clarification is needed. For managed imports verify the accepted CLI input under [DOCS-IMP-001].
- Rule: Load the same guidance for changes to a function's public call, documented behavior, descriptions, or `internal/provider/function/*/documentation/examples/*.tf` even without a page diff. Resolve the registered function in the selected snapshot ([DOCS-FUNC-001]). Check [page structure][docs-functions] ([DOCS-FUNC-006]), frontmatter and introduction ([DOCS-FUNC-002], [DOCS-FUNC-003]), and signature and results ([DOCS-FUNC-005]). Check calls in both page and standalone examples under [DOCS-FUNC-004]. Report proven missing or inaccurate documentation introduced by the change as Issues against the triggering path, citing the exact `DOCS-*` rule. Request a manual correction, not regeneration. Do not flag a missing `.tf` counterpart or a difference between valid examples. Do not expand the diff or lint scope.
- Rule: Check changed prose, including enum lists, under [DOCS-WORD-005] even without a Go change. Use the page evidence specified by [DOCS-EVID-001] for punctuation. Keep separate schema or value claims subject to implementation evidence.
- Rule: For affected examples, inspect the complete example in the reviewed snapshot. Apply [DOCS-EX-003] to [resource setup][docs-resource-example] and [DOCS-EX-022] to [data source results][docs-lookup-example]. Report proven omissions as Issues even when inputs are valid. Distinguish an absent output from an unverified field under [DOCS-EVID-001]. Do not extend the lookup requirement to supporting blocks on other page types.
- Rule: Verify changed claims and examples against the reviewed revision even on a docs-only diff, without widening the diff. Apply [DOCS-FUNC-001] to function calls and [DOCS-EVID-002] to schema-backed objects, including supporting blocks. For those objects, check public keys, defaults and removal, accepted inputs, and write-only behavior under [DOCS-ARG-001], [DOCS-ARG-004], [DOCS-ARG-005], and [DOCS-SEC-001]. Distinguish example naming style ([DOCS-EX-007]) from invalid values ([DOCS-EX-016]).
- Rule: The generic code review contract continues to govern overall review flow, evidence handling, classification, and output shape.
- Rule: Neither documentation writer's footer nor the standalone documentation audit format applies to [`/aztf-code-review-local-changes`](../../skills/aztf-code-review-local-changes/SKILL.md) or [`/aztf-code-review-committed-changes`](../../skills/aztf-code-review-committed-changes/SKILL.md).
- Rule: Check affected lists under [DOCS-ARG-002] and [DOCS-ARG-010] against the actual ID path. Check block placement and nested order under [DOCS-SHAPE-004], [DOCS-SHAPE-006], and [DOCS-ATTR-005]. Do not apply reference-page rules to upgrade guides, tutorials, or other Markdown.
- Rule: For reference docs in committed or local review scope, [DOCS-DEPR-*][docs-depr-rules] remains authoritative for next-major deprecations even when implementation evidence shows a legacy non-vNext field still exists on a transitional code path.
- Rule: Do not raise a docs-parity Issue solely because a legacy field is still accepted on a non-vNext path when the docs contract and docs guidance require that field to stay out of current reference docs and place migration guidance in an upgrade guide.
- Rule: Any docs Issue raised for files under `website/docs/**/*.html.markdown` must cite at least one exact supporting `DOCS-*` rule ID.
- Rule: If no exact `DOCS-*` rule supports a proposed docs claim, do not raise it as an Issue in generic review; demote it to an Observation or omit it.

<!-- Contract Rule References -->

[DOCS-ARG-001]: ../documentation/DOCS-ARG-001.md#docs-arg-001
[DOCS-ARG-002]: ../documentation/DOCS-ARG-002.md#docs-arg-002
[DOCS-ARG-004]: ../documentation/DOCS-ARG-004.md#docs-arg-004
[DOCS-ARG-005]: ../documentation/DOCS-ARG-005.md#docs-arg-005
[DOCS-ARG-010]: ../documentation/DOCS-ARG-010.md#docs-arg-010
[DOCS-ATTR-005]: ../documentation/DOCS-ATTR.md#docs-attr-005
[DOCS-EVID-001]: ../documentation/DOCS-EVID-001.md#docs-evid-001
[DOCS-EVID-002]: ../documentation/DOCS-EVID-002.md#docs-evid-002
[DOCS-EX-003]: ../documentation/DOCS-EX-003.md#docs-ex-003
[DOCS-EX-007]: ../documentation/DOCS-EX-007.md#docs-ex-007
[DOCS-EX-016]: ../documentation/DOCS-EX-016.md#docs-ex-016
[DOCS-EX-022]: ../documentation/DOCS-EX-022.md#docs-ex-022
[DOCS-FUNC-001]: ../documentation/DOCS-FUNC.md#docs-func-001
[DOCS-FUNC-002]: ../documentation/DOCS-FUNC.md#docs-func-002
[DOCS-FUNC-003]: ../documentation/DOCS-FUNC.md#docs-func-003
[DOCS-FUNC-004]: ../documentation/DOCS-FUNC.md#docs-func-004
[DOCS-FUNC-005]: ../documentation/DOCS-FUNC.md#docs-func-005
[DOCS-FUNC-006]: ../documentation/DOCS-FUNC.md#docs-func-006
[DOCS-IMP-001]: ../documentation/DOCS-IMP.md#docs-imp-001
[DOCS-SEC-001]: ../documentation/DOCS-SEC-001.md#docs-sec-001
[DOCS-SHAPE-004]: ../documentation/DOCS-SHAPE.md#docs-shape-004
[DOCS-SHAPE-006]: ../documentation/DOCS-SHAPE.md#docs-shape-006
[DOCS-STRUCT-006]: ../documentation/DOCS-STRUCT.md#docs-struct-006
[DOCS-WORD-005]: ../documentation/DOCS-WORD-005.md#docs-word-005
[REVIEW-SCOPE-004B]: ./REVIEW-SCOPE-004B.md#review-scope-004b

<!-- Cross-Document Section Anchors -->

[docs-depr-rules]: ../../contracts/documentation.md#docs-depr-rules
[docs-functions]: ../../companions/documentation/functions.md#docs-functions
[docs-lookup-example]: ../../companions/documentation/lookup.md#docs-lookup-example
[docs-resource-example]: ../../companions/documentation/resource.md#docs-resource-example

<!-- REVIEW-SCOPE-004A-EOF -->
