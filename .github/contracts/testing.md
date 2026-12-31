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

Select only guides required by the task or workflow. Read each selected companion to EOF and verify its final marker before use. A link alone does not select another guide.

These files provide worked examples, testing patterns, and specialized heuristics. They are companion guidance, not an independent compliance layer:

- `.github/companions/testing/testing-guidelines.md`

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

---

# Contract Rules

## Evidence and verification

<a name="test-evid-001"></a>

### TEST-EVID-001: Do not invent acceptance patterns
- Rule: Do not invent new acceptance-test structure when an existing provider test pattern already covers the scenario.
- Rule: Use nearby same-service tests for naming, configuration helpers and assertion style. A sibling's inputs or omissions do not establish which scenarios apply to the target.
- Rule: Put resource and data source acceptance tests in the host's external `_test` package. Use the suite host under [TEST-WF-008] when cases share a sequential suite.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Test Package` explains the import cycle. Compare the [host and fixture examples][tests-fixtures]. Checking sibling patterns without inferring applicability is a toolkit safeguard.

<a name="test-wf-rules"></a>

## Workflow

<a name="test-wf-001"></a>

### TEST-WF-001: Prefer narrow, scenario-focused test updates
- Rule: Add only the smallest set of acceptance-test scenarios needed to validate the changed behavior.
- Rule: Do not add broad or redundant test coverage when existing `basic`, `requiresImport`, `update`, or import patterns already cover the behavior acceptably.
- Rule: In new or changed [test configurations][tests-fixtures], put the resource under test last. Prefer the lowest or cheapest SKU that exercises the scenario unless a concrete reason such as provisioning time favors another. For password fixtures use a fixed synthetic value meeting the service rules unless the test exercises password generation. Never use real credentials.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Considerations` distinguishes fixture choices from the behavior being tested. Narrow maintenance scope is a toolkit safeguard.

<a name="test-wf-002"></a>

### TEST-WF-002: Determine each managed-resource scenario independently
- Rule: For a new managed resource or materially new managed mode, assess the [lifecycle scenarios][tests-scenarios] below. For maintenance, apply [TEST-WF-001] to the changed behavior and affected tests, not unrelated gaps in the existing suite.
- Rule: Use the effective schema, plan constraints, intended lifecycle, generated configurations and registered steps. Consider concrete developer explanations of service limits. Do not invent inputs, Azure behavior or exceptions. A missing implementation, lint suppression or absent test does not establish that a scenario is impossible.
  - `basic`: Require a minimum valid Create for every ordinary managed resource under [TEST-PATTERN-001].
  - `requiresImport`: Apply [TEST-PATTERN-004] when Create must reject an existing object. Verify exceptions under [IMPL-WF-002B] independently of import verification.
  - `complete`: Apply [TEST-PATTERN-003] to a broader compatible Create or a materially different supported Create path.
  - `update`: Identify a supported [in-place transition][tests-in-place], including any conditional replacement rules. Change mutable inputs across consecutive applies at the same address, keeping replacement-only inputs stable. Verify the effective transition under [TEST-PATTERN-002]. Exercise removal or disabling when supported and relevant. Assess promised `Optional` + `Computed` resets separately. Omit in-place coverage when no such transition exists.
  - Import verification: Apply [TEST-PATTERN-002] per step. Check what the importer and Read can reconstruct, not just whether an importer is registered.
- Rule: Decide each scenario separately. **Applicable** and uncovered: author it or report the demonstrated gap in review. **Already covered**: credit equivalent steps without duplication. **Not applicable**: identify the concrete reason and omit only that scenario. **Undetermined**: identify the missing fact; ask the developer before authoring that scenario, or disclose uncertainty in review without presuming a defect or an exception.
- Rule: A missing optional fixture affects execution, not applicability. Keep the scenario and apply [TEST-WF-002A]. A skip is not a pass.
- Rule: For a new data source, exercise the minimum valid [lookup inputs][tests-lookup] in `basic`, including any mandatory choice but no optional filters. Add other scenarios as warranted. Select managed setup independently under [TEST-PATTERN-009] and check results under [TEST-PATTERN-015]. Do not apply the managed-resource matrix to data sources, list queries, ephemeral resources, Actions or provider-defined functions.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] defines the minimum matrix and illustrates both broad and focused changes under `Example - Resource - Update`. Compare [`guide-new-resource.md`][guide-new-resource] Steps 8 and 9 with the focused changes in [`guide-new-fields-to-resource.md`][guide-new-fields-to-resource]. The four decisions are toolkit safeguards.
  - Compare [required replacement-only inputs][immutable-inputs] with an [optional replacement-only input][immutable-option]. The [always-present policy][policy-create] still has [import verification][policy-test].

<a name="test-wf-002a"></a>

### TEST-WF-002A: Use resource-specific `preCheck` helpers for optional prerequisites
- Rule: Identify the externally supplied inputs each scenario needs beyond the framework requirements. These can include shared infrastructure, service access or account details. Do not require an environment setting for something the test provisions itself.
- Rule: For new checks, use a [receiver method][tests-precheck] named `preCheck(t *testing.T)` on the test helper, not a package function or repeated inline checks. Call it near the start of each dependent test, before building the configuration or starting setup that needs the input.
- Rule: When a scenario needs additional inputs, give it a specialized receiver method that calls `r.preCheck(t)` for the shared prerequisites first, then checks only the extras. Call the specialized method instead of passing a scenario flag to the common helper. Do not gate independent cases on those extras.
- Rule: Check the settings the scenario actually consumes, directly or through populated fields. Use `t.Skip` or `t.Skipf` when an optional prerequisite is missing, identifying the missing input without displaying its value. Presence does not establish remote existence or access. Do not turn operational failures into skips.
- Rule: Preserve working equivalent checks during unrelated maintenance. Existing variations do not set the pattern for new helpers.
- Rule: Keep `preCheck` close to the tests that call it, commonly after the `TestAcc...` functions and before the `Exists` or `Destroy` helpers.
- Rule: Leave global authentication and location checks to the framework's `acceptance.PreCheck`. Do not repeat them in resource-specific helpers or turn a missing global requirement into a skip. See [TEST-RUN-001] for execution prerequisites.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-acceptance-testing.md`][reference-acceptance-testing] under `PreCheck Helpers`
  - Compare a [dependent test][fixture-case] and its [DNS settings][fixture-precheck] with [account inputs][account-inputs] checked on the [test receiver][account-precheck]. The [certificate scenario][certificate-case] calls a [specialized helper][certificate-precheck]. Prescribing that extension for new checks and preserving existing equivalents during maintenance are toolkit choices.

<a name="test-wf-003"></a>

### TEST-WF-003: Exercise the supported List queries
- Rule: Determine List applicability under [IMPL-WF-002] for new resources and [IMPL-WF-002A] for retrofits. Do not decide an exception independently or invent tests for an unsupported List.
- Rule: For either addition, use [Terraform 1.14 query tests][tests-specialized] under [TEST-WF-007] ([TEST-WF-008] for a sequential suite). Provision multiple objects and check the base query with all required scope inputs. When the List supports further filtering, also check at least one narrowed query. A required parent is part of the base query, not an optional filter.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-list-resource.md`][guide-list-resource] under `Add Acceptance Tests for this List Resource` specifies multiple objects and illustrates both queries. Requiring the narrowed path when supported is a toolkit safeguard: the base query can bypass the [filtered operation][list-operations].

<a name="test-wf-004"></a>

### TEST-WF-004: Ephemeral resource tests should use the framework ephemeral test pattern
- Rule: Follow the service's `EphemeralResources()` factory to the receiver. Keep [ephemeral tests][tests-specialized] in its resource directory unless a [shared sequential suite][tests-sequential] owns the cases under [TEST-WF-008]. Use `ephemeral_test.go` for a new file. Never place tests at the service root. For a verified flat implementation, stop test authoring for that target and explain the exclusion.
- Rule: Use `acceptance.BuildTestData(t, "ephemeral.azurerm_<name>", ...)`.
- Rule: Gate ephemeral-resource acceptance tests on Terraform 1.10 support. Select the runner and any additional provider factories under [TEST-WF-007].
- Rule: When the test needs to assert the ephemeral result payload, prefer the [`echo` provider pattern][tests-specialized] with config-state checks rather than inventing a custom assertion mechanism.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The provider's [secret tests][secret-tests] and [certificate tests][certificate-tests] both use `ephemeral_test.go` in their respective resource directories. The toolkit excludes service-root tests because the [single-package test command][running-the-tests] does not discover them.

<a name="test-wf-005"></a>

### TEST-WF-005: Provider-defined functions should use focused framework unit tests
- Rule: Provider-defined function tests should live under `internal/provider/function/*_test.go` and use `resource.UnitTest` with framework provider factories.
- Rule: Provider-defined function tests should gate on Terraform 1.8 support and [prove outputs][tests-specialized] from `provider::azurerm::<name>(...)` calls rather than inventing a resource-style lifecycle harness.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/provider/function/parse_resource_id_test.go`
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/provider/function/normalise_resource_id_test.go`

<a name="test-wf-006"></a>

### TEST-WF-006: Justify each new unit test by the provider behavior it protects
- Rule: Before adding tests, consult the checkout's acceptance testing reference. Identify the provider decision that could regress and what existing tests already prove. Use real Terraform scenarios for resource and data source behavior. Keep the framework unit tests required by [TEST-WF-005] for provider-defined functions.
- Rule: Do not add unit tests that merely repeat schema declarations, verify SDK functions or their diagnostics, or exercise CRUD or expand/flatten with mocked clients and hardcoded API request or response bodies. A justification comment cannot make such a test useful.
- Rule: For each new unit test, include a comment in the unit test file explaining why that coverage is needed. Name the provider behavior or regression, not just what the test calls. A descriptive test name or a PR explanation alone does not satisfy this requirement.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - The provider's [AGENTS.md, Tests][provider-test-guidance] requires the rationale and identifies rejected tests. [`reference-acceptance-testing.md`][reference-acceptance-testing] illustrates Terraform scenarios for resources and data sources.

<a name="test-wf-007"></a>

### TEST-WF-007: Let the acceptance framework start the local provider
- Rule: Trace the test to the runner that starts AzureRM. Keep applicable `TestData` runners such as `data.ResourceTest` and `data.DataSourceTest`. Calling `acceptance.BuildTestData` alone does not run a test. Provider-defined function unit tests follow [TEST-WF-005].
- Rule: For a [hand-built `resource.TestCase`][tests-runners] against the local provider, check `internal/acceptance` in the target revision. Where supported, use `acceptance.ParallelTest` for a parallel case and `acceptance.Test` for a non-parallel case instead of calling `resource.ParallelTest` or `resource.Test` directly. Preserve the scheduling constraint, Terraform version checks, steps and assertions.
- Rule: Do not supply the local AzureRM `ProtoV5ProviderFactories` on a case the wrapper configures. It assigns that map rather than merging it. Preserve required additional providers, such as `ProtoV6ProviderFactories: acceptance.EchoProviderFactories()` for an ephemeral result check. If another factory would be overwritten, establish how the checkout supports it before migrating; do not silently drop it.
- Rule: For a revision without the wrappers, follow its own harness. If the runner, provider under test or factory behavior cannot be established, state what is missing. Do not infer support from a sibling test or apply this rule to the framework's own delegation calls.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] under `Adding Tests` uses the parallel wrapper. [`guide-list-resource.md`][guide-list-resource] uses the non-parallel wrapper. [The framework change][framework-change] updated both examples and the corresponding tests.
  - [The wrappers][framework-wrappers] configure refresh after apply, recorder cleanup when enabled, and test-specific local factories. [An ephemeral test][ephemeral-test] also needs `echo`.

<a name="test-wf-008"></a>

### TEST-WF-008: Preserve sequential execution across the intended suite
- Rule: Respect the developer's choice to serialize tests. Preserve existing or requested sequential execution without requiring a documented Azure limit. Leave unrelated tests on their existing schedules. A shared service name, a transient failure or a sibling's schedule alone does not establish contention or independence.
- Rule: Use one [sequential suite][tests-sequential] with `acceptance.RunTestsInSequence` under `TestAcc{{RESOURCE_NAME}}_sequential` for cases intended to run together in sequence. When a verified singleton, quota, shared parent or rate limit prevents concurrent execution, include all competing tests, including setup for lookups, queries and generated tests.
- Rule: In a per-resource layout, put the suite in the constrained resource's `resource_test.go`. When several resources compete, keep the affected tests together in the package that owns the bottleneck. Do not create independent sibling suites or substitute command-line parallelism limits. Separate jobs using the same quota still need coordination.
- Rule: Register each affected case once as an unexported `testAcc...` function or inline subtest. Do not rely on map order. Trace through helpers to a non-parallel runner: `ResourceSequentialTest`, `DataSourceTestInSequence`, `ResourceSequentialRegressionTest`, `DataSourceSequentialRegressionTest` or the appropriate non-parallel equivalent in the checkout. Do not reintroduce `t.Parallel` inside the suite. Preserve effective plan checks, setup, provider dependencies and teardown under [TEST-WF-007], [TEST-PATTERN-002] and [TEST-PATTERN-016].
- Rule: For generated Resource Identity coverage in a sequence, use `-test-sequential` and, for a child hosted in a parent resource package, `-parent-resource {{PARENT_RESOURCE_SLUG}}`. Verify the emitted package, helper and registration in the suite under [TEST-PATTERN-008]. Generation alone does not invoke an unexported test.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Sequential / Serialized Tests` and [`guide-resource-identity.md`][guide-resource-identity] under `Resource Identity Tests` describe suite ownership and generation. Compare the [shared suite][shared-suite] and [nested subtests][nested-subtests]. Preserving the developer's scheduling choice without demanding a rationale is a toolkit safeguard.

## Execution safety

<a name="test-run-001"></a>

### TEST-RUN-001: Treat acceptance tests as real Azure activity
- Rule: Acceptance tests create real Azure resources and may incur cost. Obtain permission before running or rerunning them and use the narrowest applicable `-run` scope.
- Rule: Before an authorized run, compare the checkout's test instructions with its global `acceptance.PreCheck`. Check required settings for presence and nonempty values in the execution environment. Report missing names only. Presence does not prove authentication or authorization. Do not invent credential formats, casing rules, or minimum secret lengths. Distinguish [optional test prerequisites][security-environment] under [TEST-WF-002A] from global requirements.
- Rule: Locate the test declaration and use the checkout's test target for its actual package. For one named test, anchor the full name so a suffix variant cannot run by accident. Use a recursive service target only for an authorized scope that needs it. If the package or selector is uncertain, resolve it before running rather than widening the scope.
- Rule: For a single case under [TEST-WF-008], select the suite's package and anchor each component of the actual Go subtest path (entry point, group and case). Verify the selector survives Make and shell expansion and the intended leaf ran, not just its parent.
- Rule: Verify that the requested test ran and passed. A successful build, a package with no matching tests or a skipped test is not a pass for that scenario. In diagnostics, identify the package, test and failing step without printing generated configurations or credential values.
- Rule: On a dangling-resource warning, identify whether state retrieval, Terraform destroy or post-destroy verification failed. Report the underlying error and any unresolved objects before a rerun. The warning alone proves neither a leak nor successful cleanup. Apply [TEST-PATTERN-016] before proposing a change.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`running-the-tests.md`][running-the-tests] lists the required environment variables. The [global pre-check][global-precheck] checks for empty values and identifies the missing variable by name. This is not a general provider authentication policy.
  - The provider's [test instructions][provider-test-guidance] require permission and narrow execution. The [deferred teardown][deferred-teardown] reports state retrieval failures separately but uses the same post-test warning for destroy and verification errors.
  - [`running-the-tests.md`][running-the-tests] and the [provider make targets][make-targets] distinguish package selection from service discovery. Exact matching for one requested test is a toolkit safeguard. [`reference-acceptance-testing.md`][reference-acceptance-testing] notes that test configurations can contain passwords.

## Test patterns

<a name="test-pattern-001"></a>

### TEST-PATTERN-001: Prove existence with the minimum valid resource configuration
- Rule: In `basic`, configure only required arguments and blocks, recursively. Include a schema-optional input only when a constraint or verified service requirement makes it mandatory for the minimum valid configuration. For `ExactlyOneOf` or another mandatory choice, supply only the minimum valid alternative. Omit optional tags, descriptions, blocks and explicit defaults.
- Rule: Do not opt into extra features in `basic` and then treat their dependencies as required. Exercise optional behavior in `complete` or a focused scenario. Apply the minimum to the resource under test, not to unrelated setup or the number of assertions.
- Rule: Apply [TEST-PATTERN-002] to `basic` as to other managed-resource scenarios. Minimal configuration does not waive the Azure existence check.
- Rule: For typed and untyped resources alike, implement the checkout's `types.TestResource` interface on the test helper. Its current `Exists` method takes `context.Context`, `sdk.ClientProvider` and `*pluginsdk.InstanceState` and returns `(*bool, error)`. A concrete `*clients.Client` parameter does not satisfy it.
- Rule: Parse the Terraform state ID for the resource under test and use the supplied context and service client accessor for the lookup. Return a non-nil boolean pointer on success. Only report absence when the lookup confirms it; propagate parsing errors and other lookup failures.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] specifies the minimum possible configuration under `Example - Resource - Basic` and shows `ExistsInAzure(r)`. [`guide-new-resource.md`][guide-new-resource] shows the helper implementation.
  - The [test interface][test-interface] and [existence check][existence-check] apply to both [typed][typed-test] and [untyped][untyped-test] examples in the same [service registration][network-registration].

<a name="test-pattern-002"></a>

### TEST-PATTERN-002: Select checks by Terraform surface and test step
- Rule: Distinguish ordinary lifecycle tests from release comparisons ([TEST-PATTERN-018], [TEST-PATTERN-013]) and generated Resource Identity tests ([TEST-PATTERN-019]). Use those runners' own checks rather than inserting ordinary apply/import steps.
- Rule: Identify the object under test from the configuration and assertion address, not the setup helper. For a read-only data source use [TEST-PATTERN-015] instead of the managed-resource checks below.
- Rule: For an association, distinguish [what Create validates][tests-scenarios] from what the test proves. Verify the binding in Azure or find the exact member in the Azure API response for the parent. Neither endpoint existence nor the parent's Terraform state proves the link. This check does not require a parent schema field. A parent-only edit can demonstrate preservation when the link is checked before and after, not an in-place Update of the association. Decide duplicate creation and import comparison independently under [TEST-WF-002].
- Rule: When testing [independent removal][tests-detach], establish the initial Azure condition below, then apply a configuration that removes only the association or standalone configuration resource. Before teardown or reapplying it, verify that its address is absent from Terraform state, the same parent remains in state and Azure and the intended Azure outcome holds. A missing parent, failed lookup or incomplete result cannot prove removal. Credit equivalent checks by the runner or test. Do not require an extra scenario for every resource or apply this rule to ordinary teardown ([TEST-PATTERN-016]).
  - Detachment: establish the link, then verify the exact binding or member is gone and unrelated memberships remain.
  - Configuration reset: establish a distinguishable non-default setting, then verify the underlying object survives with the promised default or inheritance and unrelated settings intact. If an explicit value can match the inherited value, verify inheritance rather than numeric equality alone. Do not expect a reset for intentional state-only release.
- Rule: For each successful apply that leaves the managed resource under test present, require `check.That(data.ResourceName).ExistsInAzure(r)` directly or through a helper such as `data.ApplyStep`. A state key's `Exists()` is not an Azure lookup. Follow the apply with `data.ImportStep()` when import is supported and meaningful state can be compared. Credit equivalent verification of the same resource with `ImportState` and `ImportStateVerify` enabled.
- Rule: Distinguish a verified inability to reconstruct any comparable state from a broken importer or Read. One non-returned input does not excuse omitting verification of the rest. An import exception does not waive the existence check.
- Rule: Evaluate each step separately. Do not require the pair on plan-only, expected-error or destroy steps. In `requiresImport`, check existence after the initial apply, then exercise duplicate creation under [TEST-PATTERN-004] instead of inserting an import round trip. For other omissions, identify the specific check that cannot apply and why.
- Rule: When a test claims a particular change forces replacement, isolate that transition at the same resource address. Verify that the runner preserves a check for replacement of that address on the plan being tested. For a [replacement apply][schema-removal], use `ResourceTestIgnoreRecreate` with `plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionReplace)` in `ConfigPlanChecks.PreApply` or an equivalent effective check. Allowing recreation, `ExpectNonEmptyPlan`, and matching final state do not prove the action.
- Rule: Credit [Update coverage][tests-in-place] only for the in-place change the tested object actually undergoes. Compare the generated inputs with prior state and applicable planning rules. A no-op, a change only to setup or a fresh Create does not exercise Update. If another input triggers Update, verify that the claimed change also takes effect. A suppressed change is not covered by an Update action alone. Do not assume that removal, explicit disablement, and the reverse transition have the same effect.
- Rule: For ordinary updates with a demonstrated mutable change, keep the runner's no-replacement guard. Do not require an explicit action assertion or a separate test per field. When the runner permits replacement, require an effective in-place action check on the tested address and step. Verify which checks survive the runner, not just what the test declares.
- Rule: Account for the checkout's comparison filters and ignore semantics. Ignore only attributes that demonstrably cannot round-trip, not merely because they are sensitive. Check which other keys an ignore prefix would exclude before using it.
- Rule: Do not repeat routine field checks alongside import verification. For a value under test that could be wrong in both states or is excluded from comparison, use a focused AzureRM `check.That(...).Key(...)` assertion at the phase that must establish the result.
- Rule: When testing [standalone refresh][tests-refresh], verify the expected state at the same address after refresh with unchanged configuration, before another write can mask a failure. Distinguish retaining a creation-only value from reconstructing a recoverable value. For retention, establish the value before refresh too. Credit equivalent coverage; otherwise use a `RefreshState` step with a focused `Check` before applicable import verification. Do not add a refresh step by default or require one solely because a field is excluded from import or is `Optional` + `Computed`.
- Rule: For an [Optional + Computed transition][schema-optional-computed], establish the intended outcome under [IMPL-SCHEMA-001]. Check the configured value and the expected result after omission: retention, reset, or absence. Do not infer it from the Create default or from import agreement. Distinguish an explicit clear from omission.
- Rule: When a change introduces or materially changes a promised in-place reset of an `Optional` + `Computed` argument, author a [focused acceptance test][tests-update] unless equivalent coverage exists. Assert the effective default on initial omission, an explicit non-default value, a second distinct non-default value when supported, then the restored default after removing only that argument. Keep the ordinary existence, applicable import and no-replacement checks. Do not require a duplicate test or a reset for intentional retention.
- Rule: To prove argument removal alone works, start from a distinguishable non-default value. Compare the generated configurations at the same address, keep prerequisites valid, and isolate removal from other changes that could trigger the write or mask the result. Check whether the plan actually reaches Update before crediting in-place reset coverage.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] demonstrates the basic, update and requires-import sequences. [ApplyStep][apply-step] explains why it checks only existence. Requiring evidence for deviations is a toolkit safeguard.
  - The [runners][acceptance-runners] differ in whether they overwrite plan checks. The [ordinary guard][update-guard] excludes replacement, not a no-op. Compare an [ordinary update][update-ordinary] with a [mixed-action test][update-mixed] that preserves [positive action checks][update-action]. Checking the intended input as well as the action is a toolkit safeguard.
  - The [vendored apply sequence][apply-sequence] checks the saved plan before apply and [plan emptiness after refresh][refresh-plan]. A [conditional replacement test][replacement-test] checks one direction; a [release-dependent test][release-test] distinguishes omission from addition.
  - The [reset test][reset-test] checks each transition in addition to import verification. Compare its [omitted and explicit configurations][reset-configs]. For the applicable tier, [CustomizeDiff][customize-diff] plans the default and [Update][update] sends it. Requiring focused coverage for that behavior is a toolkit safeguard.
  - [ImportStepFor][import-step] enables verification and rejects data source addresses. The [vendored comparison][import-comparison] skips zero collection counts, removes ignored key prefixes and timeout attributes from both sides, then compares the remaining attributes.
  - The [apply check][refresh-apply-check] precedes the [conditional refresh-only apply][refresh-automatic]. [Import reads the current state][refresh-baseline], so it can agree with an already incorrect refresh. A [refresh step][refresh-check] passes refreshed state to `Check`.
  - Compare a [creation-only output test][refresh-output] with its [Read mapping][refresh-preservation]. A [provider helper][refresh-step] inserts refresh before import. Requiring an assertion that proves the specific refresh result is a toolkit safeguard, not a universal extra step.
  - Compare [checking a membership across a parent edit][association-preservation] with the [membership lookup][association-exists]. In a different [link test][fixture-case], the [custom importer][link-import] and [Read][link-read] check the parent without reconstructing the configured relationships.
  - A [removal step][association-removal] uses the surviving parent's address to [check for non-default settings][reset-lookup]. Another [Delete restores inheritance][reset-inheritance] rather than deleting the underlying object. The [client callback][association-callback] needs an address still in state. The [runner][refresh-apply-check] passes post-apply state to an ordinary `Check` but pre-destroy state to a destroy `Check`. Requiring both state removal and Azure detachment or reset before parent teardown is a toolkit safeguard.

<a name="test-pattern-003"></a>

### TEST-PATTERN-003: Exercise the full compatible configuration during Create
- Rule: Author a dedicated [complete Create][tests-complete] by default when more than `basic` is meaningful. Configure the maximum compatible required and optional inputs, including applicable blocks. Respect mutually exclusive alternatives. Do not duplicate `basic` when it already exercises the full supported shape and there is no distinct Create path to cover.
- Rule: Credit an equivalent full Create in another registered lifecycle test, including the initial apply of an `update` test, with the checks in [TEST-PATTERN-002]. A later in-place update to the full configuration, a builder alone or several narrow variants do not prove that Create accepts the broader configuration.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] describes the maximum compatible configuration under `Example - Resource - Complete`. Compare [alternative inputs][choice-inputs] and [their tests][choice-tests] with an [update test starting with complete][complete-first].

<a name="test-pattern-004"></a>

### TEST-PATTERN-004: Prove that duplicate Create requires import
- Rule: Include [duplicate creation][tests-requires-import] by default for managed resources. Omit it only when the resource's behavior makes it demonstrably inapplicable. After the initial apply and existence check under [TEST-PATTERN-002], keep the original address managed and add a distinct Terraform address that attempts Create with import protection enabled.
- Rule: Target the same Azure object, including its effective scope and any parent, as determined by Create's conflict check. For an association, identify what must already be associated to trigger that check. Do not require identical values for unrelated arguments.
- Rule: Expect the specific import conflict emitted by Create. Use `data.RequiresImportErrorStep` with a dedicated builder for the ordinary diagnostic and `data.RequiresImportAssociationErrorStep` for the association diagnostic. Accept equivalent explicit `ExpectError` steps and custom builders. Neither the resource name nor a matching error alone establishes the target.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Which Tests are Required?` and `Example - Resource - Requires Import` specifies the second creation attempt. Compare the builder in [`guide-new-resource.md`][guide-new-resource] and a [parent-scoped duplicate][scoped-duplicate].
  - The [step helpers][import-conflict-steps] select [diagnostic matchers][import-conflict-matchers] that check the Terraform type but not the Azure ID. Compare the [association check][association-conflict] with its [test][association-test]. Checking the target separately is a toolkit safeguard.

<a name="test-pattern-005"></a>

### TEST-PATTERN-005: Select validator coverage by what the provider implements
- Rule: Trace the field's validator and any helpers under [IMPL-SCHEMA-005]. For an unchanged shared validator, SDK helper or readable inline composition, do not add or require a wrapper, unit test or acceptance test just to prove the helper works.
- Rule: A short inline check does not by itself warrant extraction or a unit test. For genuinely complex service-local validation, require focused unit coverage of the provider's own decisions, including valid input and the failure boundary. Apply [TEST-WF-006]. Do not repeat adequate validator coverage in an acceptance test.
- Rule: If the change affects a Terraform plan, lifecycle or Azure interaction, cover that distinct outcome even when the field uses an SDK helper. Apply [TEST-PATTERN-006] to cross-field `CustomizeDiff` logic. If the behavior or existing coverage cannot be established, state the gap instead of assuming a missing test.
- Rule: Choose unit assertions only after establishing the need for the test. Follow nearby unit tests and verify dependencies in the checkout. Neither mandate nor prohibit Testify by name; do not add an assertion dependency just to follow an example.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [Maintainer feedback on duplicate coverage][duplicate-coverage-review] concerned an already tested validator, not a requirement to unit test every property.
  - [Review of an unnecessary custom validator and test][validator-review] and the [merged change][validator-merge] distinguish inline composition from acceptance coverage of the corrected behavior.
  - The provider's [range validator][range-validator] and [unit cases][range-tests] distinguish numeric ordering from format checks.

<a name="test-pattern-006"></a>

### TEST-PATTERN-006: Add acctests for CustomizeDiff logic so validation behavior is not left untested
- Rule: Add acceptance-test coverage for CustomizeDiff logic that enforces invalid field combinations, Azure-specific cross-field constraints, or other provider validation behavior that would otherwise be untested.
- Rule: Use targeted `ExpectError` acceptance scenarios for invalid CustomizeDiff paths, while relying on the broader `basic`, `update`, `complete`, and import scenarios for the corresponding success paths unless extra assertions are needed.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A single-field validator cannot exercise a [cross-field plan decision][tests-diff]. A successful apply alone cannot distinguish an in-place change from replacement ([TEST-PATTERN-002]).

<a name="test-pattern-007"></a>

### TEST-PATTERN-007: Inline one-use helper arguments in fmt.Sprintf-based config builders
- Rule: In acceptance configuration builders, pass a one-use helper call directly to `fmt.Sprintf` instead of assigning a local just to forward it. Keep a [local result][tests-fixtures] when it is reused, transformed or materially improves readability.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Example - Data Source - Basic` explicitly describes the one-use case. The exceptions distinguish meaningful locals from forwarding.

<a name="test-pattern-008"></a>

### TEST-PATTERN-008: Acctest helper struct names must stay canonical across all test variants
- Rule: Reuse one [canonical helper][tests-helpers] per Terraform resource or data source across all acceptance variants, including List and generated identity tests. Preserve an established helper. For a new surface prefer `ToCamel(x)Resource` or `ToCamel(x)DataSource` from the Terraform slug.
- Rule: For a new resource with identity, run narrow generation under [TEST-PATTERN-019] before finalizing the name. Match the emitted casing exactly, not product branding. In review compare the directive, generated output and handwritten uses in the selected snapshot without generating.
- Rule: Resolve drift at the source so regeneration uses the same type directly and produces no further diff. Align handwritten uses with the generator unless intentionally changing the shared generator. Never hand-edit generated tests or bridge a mismatch with variant types, aliases, adapters or wrappers.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [identity template][generated-checks] constructs the helper by name. A casing mismatch can break compilation or Generation Check (hashicorp/terraform-provider-azurerm#32194). Older helper suffixes vary; a suffix alone is not a mismatch.

<a name="test-pattern-009"></a>

### TEST-PATTERN-009: Data source tests should prefer the associated resource complete config by default
- Rule: When a data source test needs managed resources as setup, prefer the associated resource's `complete(data)` helper so optional values are available to check.
- Rule: Use `basic(data)` or a scenario-specific helper when `complete(data)` is unavailable, the test is intentionally narrow, or the fuller setup introduces unrelated dependencies. Keep the fuller setup when the assertions depend on it.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] recommends `complete` under `Example - Data Source - Basic`. The [provider's lookup tests][lookup-tests] illustrate the narrower setup exception.

<a name="test-pattern-010"></a>

### TEST-PATTERN-010: Embedded Terraform in acceptance tests must use repository-valid indentation
- Rule: Preserve repository formatting in embedded Terraform configurations in `*_test.go` strings. Indent two spaces per nesting level, never tabs or mixed indentation. Inspect the Terraform itself; Go indentation, lint and test execution do not establish compliance.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Repository acceptance-test formatting checks can reject embedded Terraform heredocs in `*_test.go` files even when the Go code itself passes `golangci-lint`.
  - Local CI failure analysis showed tab-indented Terraform configuration lines causing `make tflint` to fail on acceptance-test formatting, so the durable rule is two-space indentation and no tabs inside embedded Terraform config blocks.

<a name="test-pattern-011"></a>

### TEST-PATTERN-011: Test the behavior changed by a provider feature
- Rule: For a new provider `features` setting, cover its default and supported permutations in `TestExpandFeatures` and the applicable service tests, update the Framework configuration tests, and exercise the new behavior in a resource acceptance test. [Configuration and resource tests][tests-feature-flags] prove different things.
- Rule: For a material change to an existing feature's resource behavior, cover the changed non-default path when the harness can safely and reliably distinguish it from the default. Trace the effective setting, prerequisite, operation and observable result. Reuse one focused test for genuinely shared behavior; cover materially different paths separately.
- Rule: Routine use of an unchanged shared guard or callback does not require another feature-specific test per resource. Keep the ordinary matrix under [TEST-WF-002]. A successful Create and import cannot establish when the ID was set. Do not manufacture a deployment failure to test standard callback wiring.
- Rule: Use setup that establishes the required condition, including ordinary lifecycle steps, an established failure and retry, or direct client setup. For overwrite, verify that the same remote target already exists outside the tested address's state and that the next apply reaches Create, not Update. An expected failure alone does not establish remote existence. Do not give two managed addresses ownership of one object merely to trigger overwrite.
- Rule: Apply [TEST-PATTERN-012] to polling setup callbacks and [TEST-PATTERN-016] to cleanup, including objects left by failed setup or retry.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-feature.md`][guide-new-feature] requires provider and resource tests for a new feature. Compare [expansion tests][feature-tests] and [Framework configuration tests][framework-feature-tests]. The distinction between changing and reusing existing behavior is a toolkit safeguard.
  - Compare [lifecycle setup][feature-recovery], [retry with overwrite][feature-retry] and [client setup][nested-object-test]. The [ID callback][feature-callback] is conditional; the [Create operation][feature-create] also sets the ID on success.

<a name="test-pattern-012"></a>

### TEST-PATTERN-012: Callback-based Azure pollers need explicit deadlines in acceptance setup helpers
- Rule: In a `CheckWithClientForResource`, `CheckWithClientWithoutResource`, or `CheckWithClient` callback that starts and polls an Azure operation, derive a child context from the supplied `ctx` with `context.WithTimeout` or `context.WithDeadline`. Choose a bound appropriate to the operation, `defer cancel()`, and pass the child to the polling helper. Do not detach the operation from provider cancellation.
- Rule: Diagnose quota exhaustion separately from a missing polling deadline. For competing tests apply [TEST-WF-008]. `go test -parallel=1` limits parallel tests within one test binary, not across packages or independent runs.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `internal/acceptance/steps.go` passes `client.ClientStopContext()` and an `sdk.ClientProvider` to `ClientCheckFunc`; `CheckWithClient` delegates to `CheckWithClientForResource`. The stop context has no guaranteed deadline.
  - The provider's vendored `go-azure-sdk/sdk/client/resourcemanager/client.go` checks `ctx.Deadline()` in `NewRequest`; `sdk/client/pollers/poller.go` also checks it in `PollUntilDone`.
  - `internal/services/resource/resources/resource_group/resource_test.go` (`createNetworkOutsideTerraform`) obtains the service client via `networkclient.From(clients)` and passes a timeout child of the callback context to `CreateOrUpdateThenPoll`.
  - `go help testflag` distinguishes `-parallel` within a test binary from `-p` across packages in one `go test` invocation.

<a name="test-pattern-013"></a>

### TEST-PATTERN-013: Cover each state migration path with a regression test
- Rule: Trace each supported path through the registered upgrader and the old state it consumes. Use a separate [pinned migration test][tests-migrations] for each distinct path, including fallbacks. Pin the last functional provider release that can produce that path's input, not the schema number or a rolling version. Verify the release and old behavior; if unknown, state what needs confirmation rather than inventing a pin.
- Rule: Follow the checkout's layout and migration naming convention. Include the schema transition and previous provider version without dots in the test name. Explain in a comment what path the test covers and why that version was selected. Distinguish paths sharing a pin. Apply [TEST-WF-008] to constrained tests.
- Rule: Under [TEST-PATTERN-018], supply setup valid for the pin and check the distinguishing old state. Use a dedicated setup builder if the shared configuration no longer works on that release. Verify the same object's expected migrated state and Azure existence with the local build, without replacement. A rolling comparison, a fresh create or a manual check cannot substitute for this test.
- Rule: For an [import-only historical path][tests-migrations], verify the released import persists the distinguishing state that reaches the upgrader. An ordinary `ImportStep` checks a separate state by default. Follow the final address through the runner's replacement guard and local assertions. Do not credit a result that only Read or another write produced.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-state-migrations.md`][guide-state-migrations] under `Testing` shows naming, rationale, setup and result checks. The [split-package tests][migration-tests] use different releases and configurations for distinct paths through the same schema transition.
  - The persistence check is a toolkit safeguard. Compare [import working directories][import-state-directory] with the [released setup and local guard][migration-runner]. The guard checks only `data.ResourceName`.

<a name="test-pattern-014"></a>

### TEST-PATTERN-014: Keep coverage for the supported side of a next-major transition
- Rule: For a rename that exposes the replacement now, use the new name in normal configurations in both modes. Retain one [compatibility configuration][tests-transitions] that uses the old name in current-major mode and switches to the replacement in next-major mode. Prefer switching the configuration, not the test. A skipped scenario does not exercise the replacement.
- Rule: For a resource or data source scheduled for removal, retain applicable tests outside next-major mode while the Azure API still supports provisioning. If the API can no longer provision the test object, remove the obsolete tests rather than keeping permanently skipped coverage.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] describes test handling under `Breaking Schema Changes and Deprecations` and `Removing Resources or Data Sources`.

<a name="test-pattern-015"></a>

### TEST-PATTERN-015: Prove the data source's own lookup result
- Rule: For new ordinary lookup tests, pass `data.azurerm_{{DATA_SOURCE_SLUG}}` and the data block's label to `acceptance.BuildTestData`. Use `data.DataSourceTest` or its sequential counterpart under [TEST-WF-008]. Trace the effective assertion address through helpers. Check the data source, not just its managed setup. Do not use `ExistsInAzure`, `ImportStep` or `ImportStateVerify` for the lookup. For release comparisons apply [TEST-PATTERN-018] instead.
- Rule: For a new data source, check the results of the minimum lookup ([TEST-WF-002]), not just a filtered variant. For maintenance, cover the affected behavior ([TEST-WF-001]). Identify which [explicit assertion][tests-lookup] would fail for a wrong result in each successful scenario. Credit equivalent checks across registered steps and helpers. Do not require a test per attribute or count an echoed selector as proof of a returned value.
- Rule: For a known result, use `check.That(data.ResourceName).Key(...)` with the expected value, including applicable normalization, or compare it to a known populated counterpart. Derive expectations from the setup and promised behavior, not just the current Read implementation. For generated values, check presence or the promised format when that is the behavior under test. Presence cannot prove a particular value or selected ID. Equality alone cannot prove population if both keys can be absent.
- Rule: Verify the flattened key against the schema. Check an exact count for cardinality, the expected members for membership and both when both matter. Use positions only for predictable list order, never for set membership. For an expected empty collection, account for elided zero counts. If absence and empty have different meanings, use a check that distinguishes them.
- Rule: For an expected lookup failure, exercise the failing condition and match its specific diagnostic with `ExpectError` instead of asserting successful state.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] uses complete setup and checks the exposed values under `Example - Data Source - Basic`. [`guide-new-data-source.md`][guide-new-data-source] distinguishes computed results from configured selectors. [BuildTestData][build-test-data] joins type and label literally; an [existing helper][lookup-address] adds the prefix before checking state.
  - Compare [exact values, presence and a setup comparison][lookup-values] with [a specific error case][lookup-error]. The [network lookup][network-lookup] normalizes location and exposes lists. Its [basic test][lookup-tests] checks the normalized location and single-element lists. The [vendored membership checks][set-checks] match members without assuming an index.
  - The [AzureRM helpers][lookup-checks] delegate to checks where [presence][lookup-presence] accepts the string `0`, [zero counts][lookup-count] can match missing keys and [pair comparison][lookup-pair] accepts two unset attributes. The [typed list size check][lookup-list-size] rejects null. Checking what each assertion proves is a toolkit safeguard.

<a name="test-pattern-016"></a>

### TEST-PATTERN-016: Identify who cleans up each acceptance-test object
- Rule: Trace the runner, steps and callbacks. For managed objects in Terraform state, rely on the framework's deferred destroy when usable, nonempty state is available. Do not add manual deletion or a final `Destroy: true` just to repeat teardown. Use an explicit destroy step when the scenario needs that transition, such as checking a deletion refusal or recovery.
- Rule: Distinguish destruction from verification. Normal `ResourceTest` registers `CheckDestroy` to check the tested address after successful teardown. Keep that check unless the resource's Delete semantics or the scenario explain why absence is not a valid expectation. `ResourceTestSkipCheckDestroyed` and its sequential counterpart omit that check, not Terraform destroy. `DataSourceTest` needs no absence check for the lookup; managed prerequisites still undergo teardown.
- Rule: For each object the test creates outside Terraform, establish how it is removed, including if a later step fails. Trace adoption into managed state, verified deletion with a parent or explicit test-owned cleanup. Do not assume a shared parent or a successful `CheckDestroy` covers an untracked object. Do not delete pre-existing shared infrastructure.
- Rule: Before overriding a feature, verify its effective default, test configuration, the affected Delete path and service constraints. Omission does not mean disabled. Use overrides only for a demonstrated scenario or cleanup requirement. Never recommend force deletion, purge, disabling protection or skipping verification simply to silence a failure.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] describes destruction in `Example - Resource - Basic` without a destroy step. Compare the [runners][test-runners], [post-test destroy][post-test-destroy] and [address-specific check][address-check].
  - The [nested-object test][nested-object-test] exercises refusal and parent deletion. The [policy test][policy-test] skips the absence check because [Delete leaves the policy in place][policy-delete].
  - [Feature expansion][feature-expansion] starts with [provider defaults][provider-defaults]. A [service Delete path][secret-delete] can still disallow purge.

<a name="test-pattern-017"></a>

### TEST-PATTERN-017: Exercise write-only creation, rotation and source changes
- Rule: For a new write-only input, cover Create using the write-only value and an in-place Update with a different value and an incremented positive version. When an ordinary alternative exists, cover each supported switch: ordinary to write-only and write-only back to ordinary. For maintenance, cover the affected paths. Credit existing coverage; the [two example sequences][tests-write-only] are not a required count of test functions.
- Rule: Gate cases using write-only arguments on Terraform 1.11 or later. Select the runner under [TEST-WF-007]. Prefer `acceptance.WriteOnlyKeyVaultSecretTemplate` for compatible secret-backed configurations. Compare generated HCL at the same address across applies. Select only the intended source, include the version only with the write-only input and keep replacement inputs stable. Omission of both sources is not a switch back.
- Rule: Apply [TEST-PATTERN-002] to the actual runner and each step. If a fresh import cannot recover the trigger, check its expected value after apply. Limit import exclusions to verified differences. A version assertion alone does not prove the remote value changed. Use a non-secret effect where available; never require the write-only value in state.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] under `Adding Tests` describes four paths and illustrates the Terraform gate, two cases, import exclusions and shared template. [Provider tests][provider-tests] also check the trigger and ordinary state. Apply the paths to supported inputs, not to a nonexistent alternative.

<a name="test-pattern-018"></a>

### TEST-PATTERN-018: Distinguish rolling regression checks from pinned migrations
- Rule: For a [rolling resource regression][tests-rolling], pass `""` to `data.ResourceRegressionTest` to select `version/VERSION`. Reuse `complete(data)` or `basic(data)` if there is no complete configuration. Do not freeze a copy or drop new inputs to avoid a temporary skip. Use the corresponding data source runner and shared lookup configuration for a lookup comparison. Apply [TEST-WF-008] for sequential variants. This comparison is separate from the minimum scenarios in [TEST-WF-002].
- Rule: Verify the runner in the target revision. Current standard regression helpers accept one step repeated for the local build (without repeating `PreConfig`) or two explicit steps: released setup, then local verification. For multiple released resource setup steps, `ResourceRegressionAdditionalStepsTest` uses the local build only on the last step and runs in parallel. Do not assume a sequential equivalent exists.
- Rule: The local step replaces `ConfigPlanChecks` with a no-replacement check at `data.ResourceName`. After an ownership transfer, set that address to the final target and check the released transfer on its own step ([TEST-PATTERN-013]). A configuration-only rolling comparison is valid. It does not prove individual values, ordinary lifecycle coverage or migration behavior. Do not insert `ImportStep` in place of either phase or append it to the two-step runner. Check any additional claimed result explicitly on the relevant step.
- Rule: Only treat a release-side failure as a temporary compatibility skip when the unpinned runner recognizes a newly added resource, data source or property unavailable in that release. Check the actual diagnostic and local schema. A typo, removed property, unrelated failure or local-step error is not a valid reason to skip. A pinned test does not get this automatic skip. Do not add manual skips or report skipped coverage as passing.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Example - Resource - Regression` describes the shared configuration, empty version and skip boundary. The [version resolver][version-resolver], [runner implementations][version-runners] and [skip handler][skip-handler] establish the revision-specific details.

<a name="test-pattern-019"></a>

### TEST-PATTERN-019: Verify generated Resource Identity tests against the runtime keys
- Rule: Generate [Resource Identity tests][tests-identity] for both typed and untyped resources adding identity. Place the directive below the imports in the file declaring the identity. For inference, verify the checkout's parser can resolve the ID from that file. The current parser recognizes `&pkg.ExampleId{}` in typed `Identity()` or untyped `pluginsdk.GenerateIdentitySchema`, not `new(pkg.ExampleId)`.
- Rule: Prefer no mapping flags when inference matches the runtime identity and resource state. Compare every key, including the last segment and subscription. Use `-no-subscription-id` for an ID without a subscription and `-parent-id` with the parent ID schema key for a new virtual identity. Keep [TEST-WF-008] scheduling flags independent. When inference cannot express the mapping, supply complete explicit mappings; preserve valid nonstandard ones.
- Rule: For new or changed identities, verify the helper, tested address, setup, every identity field check and imports by identity and ID. Match each value to the corresponding state field, a containing ID or a verified known value. Check suite registration when sequential. In authoring, inspect both directive and output after narrow generation under [TEST-PATTERN-008]. In review inspect the selected snapshot without generating. Do not edit generated tests by hand or count a version skip as a pass.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-resource-identity.md`][guide-resource-identity] under `Resource Identity Tests` covers directives, inference and exceptions. Compare the [file parser][file-parser], [mapping fallback][identity-fallback], [generated checks][generated-checks] and [runner][identity-runner] for this revision.

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-005]: ../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-WF-002]: ../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../rules/implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-002B]: ../rules/implementation/IMPL-WF-002B.md#impl-wf-002b
[REVIEW-SCOPE-005]: ./code-review.md#review-scope-005
[TEST-PATTERN-001]: ./testing.md#test-pattern-001
[TEST-PATTERN-002]: ./testing.md#test-pattern-002
[TEST-PATTERN-003]: ./testing.md#test-pattern-003
[TEST-PATTERN-004]: ./testing.md#test-pattern-004
[TEST-PATTERN-006]: ./testing.md#test-pattern-006
[TEST-PATTERN-008]: ./testing.md#test-pattern-008
[TEST-PATTERN-009]: ./testing.md#test-pattern-009
[TEST-PATTERN-012]: ./testing.md#test-pattern-012
[TEST-PATTERN-013]: ./testing.md#test-pattern-013
[TEST-PATTERN-015]: ./testing.md#test-pattern-015
[TEST-PATTERN-016]: ./testing.md#test-pattern-016
[TEST-PATTERN-018]: ./testing.md#test-pattern-018
[TEST-PATTERN-019]: ./testing.md#test-pattern-019
[TEST-RUN-001]: ./testing.md#test-run-001
[TEST-WF-001]: ./testing.md#test-wf-001
[TEST-WF-002]: ./testing.md#test-wf-002
[TEST-WF-002A]: ./testing.md#test-wf-002a
[TEST-WF-005]: ./testing.md#test-wf-005
[TEST-WF-006]: ./testing.md#test-wf-006
[TEST-WF-007]: ./testing.md#test-wf-007
[TEST-WF-008]: ./testing.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[schema-optional-computed]: ../companions/implementation/schema-patterns.md#schema-optional-computed
[schema-removal]: ../companions/implementation/schema-patterns.md#schema-removal
[security-environment]: ../companions/implementation/security-compliance.md#security-environment
[tests-complete]: ../companions/testing/testing-guidelines.md#tests-complete
[tests-detach]: ../companions/testing/testing-guidelines.md#tests-detach
[tests-diff]: ../companions/testing/testing-guidelines.md#tests-diff
[tests-feature-flags]: ../companions/testing/testing-guidelines.md#tests-feature-flags
[tests-fixtures]: ../companions/testing/testing-guidelines.md#tests-fixtures
[tests-helpers]: ../companions/testing/testing-guidelines.md#tests-helpers
[tests-identity]: ../companions/testing/testing-guidelines.md#tests-identity
[tests-in-place]: ../companions/testing/testing-guidelines.md#tests-in-place
[tests-lookup]: ../companions/testing/testing-guidelines.md#tests-lookup
[tests-migrations]: ../companions/testing/testing-guidelines.md#tests-migrations
[tests-precheck]: ../companions/testing/testing-guidelines.md#tests-precheck
[tests-refresh]: ../companions/testing/testing-guidelines.md#tests-refresh
[tests-requires-import]: ../companions/testing/testing-guidelines.md#tests-requires-import
[tests-rolling]: ../companions/testing/testing-guidelines.md#tests-rolling
[tests-runners]: ../companions/testing/testing-guidelines.md#tests-runners
[tests-scenarios]: ../companions/testing/testing-guidelines.md#tests-scenarios
[tests-sequential]: ../companions/testing/testing-guidelines.md#tests-sequential
[tests-specialized]: ../companions/testing/testing-guidelines.md#tests-specialized
[tests-transitions]: ../companions/testing/testing-guidelines.md#tests-transitions
[tests-update]: ../companions/testing/testing-guidelines.md#tests-update
[tests-write-only]: ../companions/testing/testing-guidelines.md#tests-write-only

<!-- External Sources and Examples -->

[acceptance-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/testcase.go#L77-L165
[account-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dynatrace/resources/dynatrace_monitor/resource_test.go#L36
[account-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dynatrace/resources/dynatrace_monitor/resource_test.go#L125
[address-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/helpers/check_destroyed.go#L17
[apply-sequence]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L135
[apply-step]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/steps.go#L20
[association-callback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/steps.go#L76-L93
[association-conflict]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/r_create.go#L100
[association-exists]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/resource_test.go#L97-L139
[association-preservation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/resource_test.go#L44-L61
[association-removal]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_network_rules/resource_test.go#L156-L183
[association-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/resource_test.go#L54
[build-test-data]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/data.go
[certificate-case]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_endpoint_custom_domain/resource_test.go#L120
[certificate-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_endpoint_custom_domain/resource_test.go#L213
[certificate-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_certificate/ephemeral_test.go
[choice-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace_policy/r_schema.go#L14
[choice-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace_policy/resource_test.go#L112
[complete-first]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/communication/resources/email_communication_service/resource_test.go#L63
[customize-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource.go#L95-L119
[deferred-teardown]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new.go#L68
[duplicate-coverage-review]: https://github.com/hashicorp/terraform-provider-azurerm/pull/31957#discussion_r3116940446
[ephemeral-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/4177a364b96bde2766b05d02f21cfe6b4d83317d/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go#L25
[existence-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/helpers/exists.go
[feature-callback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_id_callback.go#L20
[feature-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/virtual_machine_run_command/r_create.go#L78
[feature-expansion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/provider/features.go#L524
[feature-recovery]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault/resource_test.go#L307
[feature-retry]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/virtual_machine_run_command/resource_test.go#L63
[feature-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/features_test.go#L560
[file-parser]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/ast_parser.go#L46
[fixture-case]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/resource_test.go#L37
[fixture-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/resource_test.go#L113
[framework-change]: https://github.com/hashicorp/terraform-provider-azurerm/commit/4177a364b96bde2766b05d02f21cfe6b4d83317d
[framework-feature-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/framework/config_test.go#L131
[framework-wrappers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/4177a364b96bde2766b05d02f21cfe6b4d83317d/internal/acceptance/testing.go#L100
[generated-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/templates/identity_test.gotpl
[global-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testing.go#L22
[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-feature]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-feature.md
[guide-new-fields-to-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-new-write-only-attribute]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[guide-state-migrations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-state-migrations.md
[identity-fallback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/resource_identity.go#L246
[identity-runner]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L52
[immutable-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssql/resources/mssql_server_dns_alias/r_schema.go#L13
[immutable-option]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/sentinel/resources/sentinel_data_connector_iot/r_schema.go#L12
[import-comparison]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_import_state.go#L356
[import-conflict-matchers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/testing.go#L90
[import-conflict-steps]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/steps.go#L161
[import-state-directory]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_import_state.go#L154-L184
[import-step]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/steps.go#L136
[link-import]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/import.go#L17
[link-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_read.go#L19
[list-operations]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/analysisservices/resources/analysis_services_server/list.go#L49-L63
[lookup-address]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedhsm/resources/key_vault_managed_hardware_security_module/key_data_source_test.go#L16-L27
[lookup-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/check/that.go#L114-L157
[lookup-count]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing.go#L1343-L1352
[lookup-error]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_static_website/data_source_test.go#L17-L42
[lookup-list-size]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/knownvalue/list_size.go#L18-L42
[lookup-pair]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing.go#L1885-L1923
[lookup-presence]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing.go#L1206-L1212
[lookup-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/data_source_test.go
[lookup-values]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/relay/resources/relay_namespace/data_source_test.go#L16-L32
[make-targets]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/GNUmakefile
[migration-runner]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/testcase.go#L358-L395
[migration-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_queue/resource_v1_to_v2_test.go#L14
[nested-object-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/resource_test.go#L110
[nested-subtests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L578
[network-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/data_source.go
[network-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/registration.go
[policy-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/authorization/resources/role_management_policy/r_create.go#L17
[policy-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/authorization/resources/role_management_policy/r_delete.go#L13
[policy-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/authorization/resources/role_management_policy/resource_test.go#L38
[post-test-destroy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new.go#L27
[provider-defaults]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/features/defaults.go
[provider-test-guidance]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/AGENTS.md#tests
[provider-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/keyvault/resources/key_vault_secret/resource_test.go#L51
[range-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/validate/network_connection_monitor_valid_status_code_ranges_test.go
[range-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/validate/network_connection_monitor_valid_status_code_ranges.go
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[refresh-apply-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L198-L242
[refresh-automatic]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L471-L483
[refresh-baseline]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_import_state.go#L54-L65
[refresh-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_refresh_state.go#L35-L63
[refresh-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/resource_test.go#L82-L102
[refresh-plan]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L392
[refresh-preservation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_read.go#L30-L51
[refresh-step]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/orchestrated_virtual_machine_scale_set/resource_skuprofile_test.go#L17-L32
[release-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/public_ip_prefix/resource_test.go#L291
[replacement-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/recoveryservices/resources/recovery_services_vault/resource_test.go#L41
[reset-configs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource_test.go#L885-L954
[reset-inheritance]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/loganalytics/resources/log_analytics_workspace_table/r_delete.go#L30-L48
[reset-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_network_rules/resource_test.go#L186-L215
[reset-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource_test.go#L237-L278
[running-the-tests]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/running-the-tests.md
[scoped-duplicate]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/resource_test.go#L157
[secret-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/r_delete.go
[secret-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go
[set-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_sets.go#L334-L416
[shared-suite]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/network_watcher/resource_test.go#L22
[skip-handler]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L470
[test-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/types/resource.go#L13
[test-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/testcase.go#L27
[typed-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/custom_ip_prefix/resource_test.go
[untyped-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/resource_test.go
[update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_update.go#L44-L89
[update-action]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/plancheck/expect_resource_action.go#L18-L86
[update-guard]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/helpers/is_not_resource_action.go#L20-L80
[update-mixed]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_discovery_workspace/resource_test.go#L84-L137
[update-ordinary]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/resource_test.go#L74-L97
[validator-merge]: https://github.com/hashicorp/terraform-provider-azurerm/commit/e4dbe7e66af3ea58f7919b77c3d13b9da924ea97
[validator-review]: https://github.com/hashicorp/terraform-provider-azurerm/pull/33023#discussion_r3779746650
[version-resolver]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/data.go#L197
[version-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L172

<!-- TESTING-CONTRACT-EOF -->
