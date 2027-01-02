# Testing Compliance Contract

This file is the single source of truth for test implementation compliance in this repository.

## Consumers

Testing consumers MUST follow this contract:

- Consumer: `.github/skills/resource-implementation/SKILL.md`
  - Role: Implementer selecting coverage for provider changes
  - Requires EOF Load: yes

- Consumer: `.github/skills/resource-migration/SKILL.md`
  - Role: Managed resource migration executor preserving coverage and verifying test execution
  - Requires EOF Load: yes

- Consumer: `.github/skills/acceptance-testing/SKILL.md`
  - Role: Implementer
  - Requires EOF Load: yes
  - Goal: write or troubleshoot acceptance tests under `internal/**/*_test.go` while applying `TEST-*` rules.

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Test auditor under [REVIEW-SCOPE-005]
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Test auditor under [REVIEW-SCOPE-005]
  - Requires EOF Load: yes

- Consumer: `.github/skills/unit-testing/SKILL.md`
  - Role: Select, write, and troubleshoot provider unit tests
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- Current workspace contributor guidance
  - `.github/copilot-instructions.md`
  - The provider checkout's applicable `AGENTS.md`, especially `Tests`
- This contract
  - Authoritative for testing compliance, precedence, and core `TEST-*` rules in this repository.
- Target-provider contributor guidance, when present in the workspace or explicitly fetched as evidence
  - `contributing/README.md`
  - `contributing/topics/**/*.md`

Conflict resolution:

- This contract is authoritative for test implementation compliance in this repository.
- Current workspace contributor guidance is authoritative for repo-specific expectations that affect test behavior or execution safety.
- Target-provider contributor guidance is the baseline reference when workspace evidence is insufficient, but this contract may be stricter to reduce drift and ambiguity.
- If target-provider contributor guidance adds or tightens a testing standard, update this contract so coverage is preserved.
- If a companion testing guide differs from this contract, follow this contract and update the companion guide to re-align.

## Detailed companion guidance

Apply every relevant rule against the checkout. Keep explicit workflow requirements. Otherwise, select a linked example only when the scenario, runner or assertion needs clarification. A link alone does not select another guide. For example, a polling helper can need the callback example without a feature change or a release comparison.

Read each selected companion to EOF and verify its final marker before use, including when new evidence changes the selection. An example cannot supply missing provider evidence.

These files provide worked examples, testing patterns, and specialized heuristics. They are companion guidance, not an independent compliance layer:

- `.github/companions/testing/testing-guidelines.md`
- `.github/companions/testing/testing-cleanup.md`
- `.github/companions/testing/testing-client-setup.md`
- `.github/companions/testing/testing-create.md`
- `.github/companions/testing/testing-detachment.md`
- `.github/companions/testing/testing-features.md`
- `.github/companions/testing/testing-fixtures.md`
- `.github/companions/testing/testing-identity.md`
- `.github/companions/testing/testing-import.md`
- `.github/companions/testing/testing-lookup.md`
- `.github/companions/testing/testing-plans.md`
- `.github/companions/testing/testing-prerequisites.md`
- `.github/companions/testing/testing-regression.md`
- `.github/companions/testing/testing-runners.md`
- `.github/companions/testing/testing-scenarios.md`
- `.github/companions/testing/testing-sequential.md`
- `.github/companions/testing/testing-specialized.md`
- `.github/companions/testing/testing-unit.md`
- `.github/companions/testing/testing-update.md`
- `.github/companions/testing/testing-write-only.md`

## Rule IDs

Rules are identified by stable IDs so the skill and routing layer can reference the same requirements without drifting.

ID format:
- `TEST-<AREA>-<NNN>`

Areas:
- `EVID` = evidence and verification guardrails
- `WF` = testing workflow expectations
- `RUN` = safe test execution guidance
- `PATTERN` = test selection, patterns and assertions

## Rule provenance

Some rules in this contract come from published upstream standards, while others are inferred from repeated provider testing patterns or added locally to reduce drift.

Use the following provenance labels when a rule needs extra source clarity:

- `Published upstream standard`: explicitly documented by upstream contributor or provider testing guidance.
- `Inferred maintainer convention`: not clearly codified upstream, but supported by repeated provider test patterns or accepted maintainer guidance.
- `Local safeguard`: a repository-local rule added to reduce ambiguity, drift, or under-specified test coverage.

Provenance rollout is incremental. New rules and touched ambiguous rules should include provenance notes first; older rules may be backfilled over time.

## Evidence hierarchy

When a testing claim affects required test shape, execution safety, or assertion strategy, use this evidence order:

1. Current workspace contributor guidance and this contract
2. Existing nearby `_test.go` implementations under `internal/**`, especially same-service tests
3. Provider implementation behavior under test when assertion strategy depends on schema or CRUD behavior
4. Target-provider contributor guidance when present

If evidence is missing for a behavior-changing testing claim, do not guess.

For a workaround or a limitation of a shared helper, runner or SDK in an acceptance or unit test, apply [IMPL-EVID-002] to the test and its dependency. Read that rule and its applicable dependencies directly without starting implementation work.

---

# Contract Rules

Read this entire index. Select rules by the behavior under test, affected callers and evidence, including missing coverage and changes without a test diff. If applicability is uncertain, read the rule to decide. Recheck selection when the scope changes. A family link points to the section listing its individual rules, not a requirement to load every member.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment). Recover truncated sections before proceeding. If a required read or marker cannot be verified, use the calling workflow's preflight stop. Reuse verified reads within this run. Links alone do not satisfy a read or replace required companions.

Follow dependencies when their conditions apply. For a new data source select [TEST-WF-002] and [TEST-PATTERN-015], plus [TEST-PATTERN-009] for managed setup. For pinned state migrations select both [TEST-PATTERN-013] and [TEST-PATTERN-018]. A rolling comparison alone needs only the latter of that pair.

Apply [TEST-RUN-001] before running or rerunning acceptance tests or any test that may access Azure. Selection does not authorize execution.

<a name="test-evid-rules"></a>

## Evidence and verification

- [TEST-EVID-001] - Same-service evidence and the host package for acceptance tests

<a name="test-wf-rules"></a>

## Workflow

- [TEST-WF-001] - Focused maintenance coverage, fixture cost, ordering and synthetic passwords
- [TEST-WF-002] - Managed lifecycle scenarios, exceptions and minimum data source lookup inputs
- [TEST-WF-002A] - Use resource-specific `preCheck` helpers for optional prerequisites
- [TEST-WF-003] - Base List queries, identity and filtering for new resources and retrofits
- [TEST-WF-004] - Framework ephemeral resource tests and result checks
- [TEST-WF-005] - Framework unit tests for provider-defined functions
- [TEST-WF-006] - Justify each new unit test by the provider behavior it protects
- [TEST-WF-007] - Local provider startup, runner wrappers and additional provider factories
- [TEST-WF-008] - Sequential execution, shared suite registration and generated tests

<a name="test-run-rules"></a>

## Execution safety

- [TEST-RUN-001] - Permission, prerequisites, narrow test selectors, skipped tests and teardown failures

<a name="test-pattern-rules"></a>

## Test patterns

- [TEST-PATTERN-001] - Minimum valid managed configuration and Azure existence checks
- [TEST-PATTERN-002] - Per-step existence, import, associations, replacement, in-place updates, resets and refresh
- [TEST-PATTERN-003] - Exercise the full compatible configuration during Create
- [TEST-PATTERN-004] - Prove that duplicate Create requires import
- [TEST-PATTERN-005] - Select validator coverage by what the provider implements
- [TEST-PATTERN-006] - Acceptance coverage for `CustomizeDiff` validation and expected errors
- [TEST-PATTERN-007] - Inline one-use helper arguments in fmt.Sprintf-based config builders
- [TEST-PATTERN-008] - Acctest helper struct names must stay canonical across all test variants
- [TEST-PATTERN-009] - Managed setup for data source tests, including narrower fixtures
- [TEST-PATTERN-010] - Embedded Terraform in acceptance tests must use repository-valid indentation
- [TEST-PATTERN-011] - Test the behavior changed by a provider feature
- [TEST-PATTERN-012] - Azure polling deadlines and cancellation in setup callbacks, including helper-only changes
- [TEST-PATTERN-013] - Cover each state migration path with a regression test
- [TEST-PATTERN-014] - Keep coverage for the supported side of a next-major transition
- [TEST-PATTERN-015] - Data source assertions, newly exposed properties and expected lookup failures
- [TEST-PATTERN-016] - Identify who cleans up each acceptance-test object
- [TEST-PATTERN-017] - Exercise write-only creation, rotation and source changes
- [TEST-PATTERN-018] - Distinguish rolling regression checks from pinned migrations
- [TEST-PATTERN-019] - Verify generated Resource Identity tests against the runtime keys

<!-- Contract Rule References -->

[IMPL-EVID-002]: ../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[REVIEW-SCOPE-005]: ../rules/code-review/REVIEW-SCOPE-005.md#review-scope-005
[TEST-EVID-001]: ../rules/testing/TEST-EVID-001.md#test-evid-001
[TEST-PATTERN-001]: ../rules/testing/TEST-PATTERN-001.md#test-pattern-001
[TEST-PATTERN-002]: ../rules/testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-003]: ../rules/testing/TEST-PATTERN-003.md#test-pattern-003
[TEST-PATTERN-004]: ../rules/testing/TEST-PATTERN-004.md#test-pattern-004
[TEST-PATTERN-005]: ../rules/testing/TEST-PATTERN-005.md#test-pattern-005
[TEST-PATTERN-006]: ../rules/testing/TEST-PATTERN-006.md#test-pattern-006
[TEST-PATTERN-007]: ../rules/testing/TEST-PATTERN-007.md#test-pattern-007
[TEST-PATTERN-008]: ../rules/testing/TEST-PATTERN-008.md#test-pattern-008
[TEST-PATTERN-009]: ../rules/testing/TEST-PATTERN-009.md#test-pattern-009
[TEST-PATTERN-010]: ../rules/testing/TEST-PATTERN-010.md#test-pattern-010
[TEST-PATTERN-011]: ../rules/testing/TEST-PATTERN-011.md#test-pattern-011
[TEST-PATTERN-012]: ../rules/testing/TEST-PATTERN-012.md#test-pattern-012
[TEST-PATTERN-013]: ../rules/testing/TEST-PATTERN-013.md#test-pattern-013
[TEST-PATTERN-014]: ../rules/testing/TEST-PATTERN-014.md#test-pattern-014
[TEST-PATTERN-015]: ../rules/testing/TEST-PATTERN-015.md#test-pattern-015
[TEST-PATTERN-016]: ../rules/testing/TEST-PATTERN-016.md#test-pattern-016
[TEST-PATTERN-017]: ../rules/testing/TEST-PATTERN-017.md#test-pattern-017
[TEST-PATTERN-018]: ../rules/testing/TEST-PATTERN-018.md#test-pattern-018
[TEST-PATTERN-019]: ../rules/testing/TEST-PATTERN-019.md#test-pattern-019
[TEST-RUN-001]: ../rules/testing/TEST-RUN-001.md#test-run-001
[TEST-WF-001]: ../rules/testing/TEST-WF-001.md#test-wf-001
[TEST-WF-002]: ../rules/testing/TEST-WF-002.md#test-wf-002
[TEST-WF-002A]: ../rules/testing/TEST-WF-002A.md#test-wf-002a
[TEST-WF-003]: ../rules/testing/TEST-WF-003.md#test-wf-003
[TEST-WF-004]: ../rules/testing/TEST-WF-004.md#test-wf-004
[TEST-WF-005]: ../rules/testing/TEST-WF-005.md#test-wf-005
[TEST-WF-006]: ../rules/testing/TEST-WF-006.md#test-wf-006
[TEST-WF-007]: ../rules/testing/TEST-WF-007.md#test-wf-007
[TEST-WF-008]: ../rules/testing/TEST-WF-008.md#test-wf-008

<!-- TESTING-CONTRACT-EOF -->
