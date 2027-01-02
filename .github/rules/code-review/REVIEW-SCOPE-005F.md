Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005F-EOF` as the final marker.

<a name="review-scope-005f"></a>

### REVIEW-SCOPE-005F: Update must not skip or undo changes in the same plan
- Rule: Under [IMPL-PATCH-002], establish which changes can reach Update together, including removals and switches between conflicting inputs. Trace [combined changes][impl-update-sequence] through guards, helpers, successful exits and the serialized requests in execution order. Check what remains after the last write, not just whether each field was assigned.
- Rule: Report a proven skipped change, later overwrite or ordering violation that prevents a supported transition as a blocking Issue. Show the triggering plan, the responsible branch or request and the lost effect. Apply [IMPL-WF-009] to prerequisites. A propagated failure is not a successful early exit.
- Rule: Credit a branch that already satisfies all affected changes, including through child recreation, and an exit with no remaining work. Do not flag `else if`, a special-case PUT or PATCH, multiple calls, or reuse of a sufficient payload by itself. Require evidence for service-specific ordering, not another resource's sequence.

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ../implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-WF-009]: ../implementation/IMPL-WF-009.md#impl-wf-009

<!-- Cross-Document Section Anchors -->

[impl-update-sequence]: ../../companions/implementation/implementation-update.md#impl-update-sequence

<!-- REVIEW-SCOPE-005F-EOF -->
