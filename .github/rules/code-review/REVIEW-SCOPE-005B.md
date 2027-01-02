Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005B-EOF` as the final marker.

<a name="review-scope-005b"></a>

### REVIEW-SCOPE-005B: Ephemeral resources, Actions and provider-defined functions must include their companions
- Rule: Identify new ephemeral resources from the available interface, factory or `Open` evidence under [IMPL-WF-001A], not a filename suffix. Check `EphemeralResources()` registration and docs under [IMPL-WF-004] even if the service entry is missing. Verify Terraform 1.10-gated coverage under [TEST-WF-004]. Report proven missing docs or tests as Issues.
- Rule: In both modes compare the declaring packages across revisions under [IMPL-WF-004] and [TEST-WF-004], including test-only additions. Respect shared suite ownership under [TEST-WF-008]. Report newly introduced flat implementations or misplaced tests as blocking toolkit policy Issues under [REVIEW-CLASS-001A]. A misplaced test is not also missing. Do not flag unchanged historical placement, service-root registration or a different filename alone. If ownership is unclear, report the evidence gap, not a layout violation.
- Rule: Identify a new Action from its interface, factory or `Invoke` evidence even without a registration diff. Check [IMPL-WF-004A] under `companion-completeness`. Verify the invocation tests, their feature-specific Terraform gate and the Action page against the intended public type in the reviewed snapshot, not a filename match. Report proven missing invocation coverage or documentation as Issues.
- Rule: For a new Action, compare the directory and Go package with the intended type under [IMPL-WF-004A]. If either differs from the [toolkit naming convention][impl-actions], give one non-blocking Observation. In `RECOMMENDATIONS`, suggest the matching package name, not a public type change. Do not flag existing package names during maintenance or infer a wrong public type from a package mismatch.
- Rule: For a new provider-defined function, check [IMPL-WF-005] under `companion-completeness` even if the factory was not registered. Verify the function page and Terraform 1.8-gated unit tests under [TEST-WF-005] against the intended public call in the reviewed snapshot. Report proven missing documentation or unit coverage as Issues.
- Rule: If only the new implementation filename differs from the [function naming convention][impl-functions], give a non-blocking Observation and recommend the matching filename in `RECOMMENDATIONS`. Never infer a public rename from a filename. Do not flag an existing filename during maintenance.

<!-- Contract Rule References -->

[IMPL-WF-001A]: ../implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-004]: ../implementation/IMPL-WF-004.md#impl-wf-004
[IMPL-WF-004A]: ../implementation/IMPL-WF-004A.md#impl-wf-004a
[IMPL-WF-005]: ../implementation/IMPL-WF-005.md#impl-wf-005
[REVIEW-CLASS-001A]: ./REVIEW-CLASS-GENERAL.md#review-class-001a
[TEST-WF-004]: ../testing/TEST-WF-004.md#test-wf-004
[TEST-WF-005]: ../testing/TEST-WF-005.md#test-wf-005
[TEST-WF-008]: ../testing/TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[impl-actions]: ../../companions/implementation/implementation-actions.md#impl-actions
[impl-functions]: ../../companions/implementation/implementation-functions.md#impl-functions

<!-- REVIEW-SCOPE-005B-EOF -->
