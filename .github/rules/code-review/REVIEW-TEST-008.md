Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-008-EOF` as the final marker.

<a name="review-test-008"></a>

### REVIEW-TEST-008: Verify sequential suite registration and execution
- Rule: Apply [TEST-WF-008] to new or changed sequential tests even without a documented constraint. Review how the suite enforces the chosen schedule, not why the developer chose it. Do not request justification or suggest parallel execution because a limit is undocumented or siblings run in parallel.
- Rule: Trace the suite's package, group and case registrations through the effective runner, including generated identity cases. Credit registered unexported scenarios under [REVIEW-TEST-002A]; a declaration alone does not establish execution. Check that moving a case preserves its provider dependencies, plan checks and teardown.
- Rule: Report a proven scheduling bypass or lost case as an Issue. Cite the independent entry point, parallel runner or missing registration and the intended suite. Before requiring another test to join, establish that it belongs to the sequence or competes for the same verified limit. A common service or quota warning alone is insufficient.

<!-- Contract Rule References -->

[REVIEW-TEST-002A]: ./REVIEW-TEST-002A.md#review-test-002a
[TEST-WF-008]: ../testing/TEST-WF-008.md#test-wf-008

<!-- REVIEW-TEST-008-EOF -->
