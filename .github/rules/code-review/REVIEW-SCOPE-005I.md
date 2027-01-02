Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005I-EOF` as the final marker.

<a name="review-scope-005i"></a>

### REVIEW-SCOPE-005I: Check lifecycle separation, selective updates and clearing
- Rule: Under [IMPL-PATCH-002], trace Create and Update from the registered callbacks through shared helpers. Report a new or newly combined ordinary lifecycle implementation as an Issue when it uses one callback for both operations or replays Create on Update. Sharing an SDK operation or equivalent transformation is not a violation. Credit verified operation-only delegation and do not demand an unrelated legacy migration.
- Rule: Trace [each independent change][impl-update-changes] through the effective plan, current remote values and serialized request. Check one field changing while a sibling is unchanged or covered by `ignore_changes`, including when the GET returns a newer value than the decoded model. Report a proven overwrite as an Issue, naming the triggering change and affected property. Credit equivalent guards and a proven sole trigger. A grouped check or missing literal `HasChange` alone is not a finding. Check skipped simultaneous changes separately under [REVIEW-SCOPE-005F].
- Rule: Apply [IMPL-PATCH-002] and [IMPL-PATCH-001] to new or materially changed update requests, including a separate property update after Create. Trace the actual HTTP verb, endpoint and API version through helpers and the generated client. Do not infer support from a method name, a sibling, or another version.
- Rule: Trace [zero values and removals][impl-update-values] from non-default prior state. Under [IMPL-SCHEMA-001], compare removal alone with an unrelated edit while omitted. Report a proven discarded change, promised reset that never plans or unintended reset of a retained setting as an Issue. Identify the failing phase. Do not flag `GetOk`, raw access or a nonzero guard by spelling alone.
- Rule: Judge the [completed payload][impl-update-payload], not the initial allocation. Check which existing values the write needs, how missing required data stops the write and what omitted, empty and populated objects mean to this endpoint. Report a proven loss of required state or unintended reset as an Issue. Credit required request stubs, optional object initialization and equivalent writable PUT models. A nullable SDK field or missing literal nil check alone does not prove an incomplete response or an unsafe write.
- Rule: Inspect the PUT read-modify-write path or, for PATCH, check the applicable exception, the explanation above the request and the serialized removal behavior independently. Report a missing required explanation, a PATCH for a property proven writable by PUT, or a proven inability to clear a removable value as an `ISSUE`. Cite the specific rule and request evidence. A comment does not override contradictory implementation evidence.
- Rule: Do not flag a conforming PUT merely because PATCH exists, a justified PATCH with adequate clearing behavior, or an untouched legacy request merely encountered during review. Apply the reviewed revision's guidance when it predates this policy. If evidence is incomplete, disclose the gap rather than assuming an available PUT works or a removal fails.

<!-- Contract Rule References -->

[IMPL-PATCH-001]: ../implementation/IMPL-PATCH-001.md#impl-patch-001
[IMPL-PATCH-002]: ../implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ../implementation/IMPL-SCHEMA-001.md#impl-schema-001
[REVIEW-SCOPE-005F]: ./REVIEW-SCOPE-005F.md#review-scope-005f

<!-- Cross-Document Section Anchors -->

[impl-update-changes]: ../../companions/implementation/implementation-update.md#impl-update-changes
[impl-update-payload]: ../../companions/implementation/implementation-update-results.md#impl-update-payload
[impl-update-values]: ../../companions/implementation/implementation-update-results.md#impl-update-values

<!-- REVIEW-SCOPE-005I-EOF -->
