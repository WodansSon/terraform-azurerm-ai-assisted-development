Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-006-EOF` as the final marker.

<a name="test-pattern-006"></a>

### TEST-PATTERN-006: Add acctests for CustomizeDiff logic so validation behavior is not left untested
- Rule: Add acceptance-test coverage for CustomizeDiff logic that enforces invalid field combinations, Azure-specific cross-field constraints, or other provider validation behavior that would otherwise be untested.
- Rule: Use targeted `ExpectError` acceptance scenarios for invalid CustomizeDiff paths, while relying on the broader `basic`, `update`, `complete`, and import scenarios for the corresponding success paths unless extra assertions are needed.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A single-field validator cannot exercise a [cross-field plan decision][tests-diff]. A successful apply alone cannot distinguish an in-place change from replacement ([TEST-PATTERN-002]).

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ./TEST-PATTERN-002.md#test-pattern-002

<!-- Cross-Document Section Anchors -->

[tests-diff]: ../../companions/testing/testing-plans.md#tests-diff

<!-- TEST-PATTERN-006-EOF -->
