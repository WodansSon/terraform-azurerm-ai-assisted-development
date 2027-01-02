Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-CLASS-001C-EOF` as the final marker.

<a name="review-class-001c"></a>

### REVIEW-CLASS-001C: Provider-induced optional-state drift is blocking
- Rule: For `optional-state-drift`, establish [field ownership][impl-read-ownership] under [IMPL-SCHEMA-001]. Trace the remote result through Read or import to final state and the next plan. Report a blocking Issue when the change demonstrably hides a managed addition, edit or deletion, loses recoverable managed values, or exposes internal metadata as user-managed input. Show the affected key or property and the incorrect state or plan.
- Rule: Do not flag accurate refresh of external changes. With a fully managed map, planning removal of an externally added key absent from configuration is expected unless ignored. Distinguish this from repeatedly planning removal of a service-owned key that the service recreates. A computed value absent from configuration is not by itself a defect.
- Rule: An import exclusion triggers inspection, not a finding by itself. Check what the ignored paths cover, what a fresh import can recover and what an ordinary refresh must retain. Apply [REVIEW-TEST-007] to justified exclusions. Missing ownership evidence alone is not a finding.

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ../implementation/IMPL-SCHEMA-001.md#impl-schema-001
[REVIEW-TEST-007]: ./REVIEW-TEST-007.md#review-test-007

<!-- Cross-Document Section Anchors -->

[impl-read-ownership]: ../../companions/implementation/implementation-read.md#impl-read-ownership

<!-- REVIEW-CLASS-001C-EOF -->
