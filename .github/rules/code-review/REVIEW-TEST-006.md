Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-006-EOF` as the final marker.

<a name="review-test-006"></a>

### REVIEW-TEST-006: Check who starts the local provider
- Rule: For new acceptance tests and changes to runners or provider setup, trace the call through helpers to the harness in the reviewed snapshot. Apply [TEST-WF-007] even when the test calls `BuildTestData` or uses an aliased import.
- Rule: Report a proven bypass of the applicable AzureRM wrapper or a local factory assignment it overwrites as an Issue under [REVIEW-CLASS-001A]. For the same migration, give one correction naming the scheduling-equivalent runner and preserving version gates, checks and required additional providers. Do not flag a case merely for using `resource.TestCase`.
- Rule: Exclude unchanged legacy setup, startup of a released provider instead of the local build and the harness's own calls to the underlying library. Distinguish a verified older harness from unavailable evidence ([REVIEW-EVID-001]). Do not assume a custom factory can be removed.

<!-- Contract Rule References -->

[REVIEW-CLASS-001A]: ./REVIEW-CLASS-GENERAL.md#review-class-001a
[REVIEW-EVID-001]: ./REVIEW-EVID-001.md#review-evid-001
[TEST-WF-007]: ../testing/TEST-WF-007.md#test-wf-007

<!-- REVIEW-TEST-006-EOF -->
