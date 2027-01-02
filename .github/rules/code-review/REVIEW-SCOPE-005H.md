Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005H-EOF` as the final marker.

<a name="review-scope-005h"></a>

### REVIEW-SCOPE-005H: Verify coverage of the changed provider feature
- Rule: Apply [IMPL-TEST-003] and [TEST-PATTERN-011] even on implementation-only changes. For new settings, check provider configuration tests and resource behavior separately. For changed behavior, identify the non-default outcome, what existing coverage proves and how the harness could safely distinguish it before reporting a gap.
- Rule: Trace the setup, effective setting, operation and assertion. Credit equivalent lifecycle, retry or client setup and shared coverage that reaches the changed path. Do not infer a remote object from an error alone or credit a test that would pass unchanged on the default path.
- Rule: Do not request a feature-specific test solely for standard guard or callback use, or infer feasibility from a sibling test. Verify the implementation under [REVIEW-SCOPE-005G] regardless of whether a separate acceptance test is warranted.

<!-- Contract Rule References -->

[IMPL-TEST-003]: ../implementation/IMPL-TEST-003.md#impl-test-003
[REVIEW-SCOPE-005G]: ./REVIEW-SCOPE-005G.md#review-scope-005g
[TEST-PATTERN-011]: ../testing/TEST-PATTERN-011.md#test-pattern-011

<!-- REVIEW-SCOPE-005H-EOF -->
