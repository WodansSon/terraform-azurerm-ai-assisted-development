Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-002-EOF` as the final marker.

<a name="review-test-002"></a>

### REVIEW-TEST-002: Verify the duplicate target and expected import conflict
- Rule: Apply [TEST-PATTERN-004] to the generated configurations. Trace the initial existence check, retained original address and second Create through the actual import guard, scope and conflict lookup. Compare the expected error with the diagnostic emitted on that path. Neither an import round trip nor the helper name proves duplicate creation.
- Rule: Flag a demonstrated mismatch, identifying which target or error the test exercises instead. Credit equivalent builders, labels and explicit matchers. Do not infer association semantics from a type name. For missing scenarios apply [REVIEW-TEST-002A] without duplicating a finding for the same defect.

<!-- Contract Rule References -->

[REVIEW-TEST-002A]: ./REVIEW-TEST-002A.md#review-test-002a
[TEST-PATTERN-004]: ../testing/TEST-PATTERN-004.md#test-pattern-004

<!-- REVIEW-TEST-002-EOF -->
