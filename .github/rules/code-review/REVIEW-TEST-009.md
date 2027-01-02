Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-009-EOF` as the final marker.

<a name="review-test-009"></a>

### REVIEW-TEST-009: Check the release, setup state and local verification
- Rule: For changed regression tests, runners or configurations they consume, apply [TEST-PATTERN-018] to the effective steps. Identify the release selector and failing phase before crediting a skip. Flag a proven masked failure, displaced verification step or ineffective assertion. Do not require ordinary import steps, a frozen copy of a rolling configuration or a rolling test solely because a resource is new.
- Rule: For new or changed state migrations, trace the registered transition under [IMPL-SCHEMA-018] and each supported path under [TEST-PATTERN-013] in the reviewed snapshot, even without a test diff. Check the release rationale, generated old state and local result. Report proven missing or ineffective coverage as an Issue on the responsible changed path. A layout move alone is not a state migration. Disclose unverifiable release behavior under [REVIEW-EVID-001] rather than guessing a version.
- Rule: For a historical import-only path, trace the persisted state into the upgrader and the guard to the final address. An assertion on an isolated import does not prove the local step consumed it. Credit equivalent persistent setup; do not change ordinary import verification or duplicate Create tests to satisfy a migration requirement.

<!-- Contract Rule References -->

[IMPL-SCHEMA-018]: ../implementation/IMPL-SCHEMA-018.md#impl-schema-018
[REVIEW-EVID-001]: ./REVIEW-EVID-001.md#review-evid-001
[TEST-PATTERN-013]: ../testing/TEST-PATTERN-013.md#test-pattern-013
[TEST-PATTERN-018]: ../testing/TEST-PATTERN-018.md#test-pattern-018

<!-- REVIEW-TEST-009-EOF -->
