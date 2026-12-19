---
applyTo: "internal/**/*_test.go"
description: "Shared testing compliance contract (single source of truth) used by the acceptance-testing skill and test routing."
---

# Testing Compliance Contract

This file is the single source of truth for test implementation compliance in this repository.

## Consumers

Testing consumers MUST follow this contract:

- Consumer: `.github/skills/resource-implementation/SKILL.md`
  - Role: Implementer selecting coverage for provider changes
  - Requires EOF Load: yes

- Consumer: `.github/skills/acceptance-testing/SKILL.md`
  - Role: Implementer
  - Command: `/acceptance-testing`
  - Requires EOF Load: yes
  - Goal: write or troubleshoot acceptance tests under `internal/**/*_test.go` while applying `TEST-*` rules.

- Consumer: `.github/skills/code-review-local-changes/SKILL.md`
  - Role: Test auditor under `REVIEW-SCOPE-005`
  - Requires EOF Load: yes
- Consumer: `.github/skills/code-review-committed-changes/SKILL.md`
  - Role: Test auditor under `REVIEW-SCOPE-005`
  - Requires EOF Load: yes

- Consumer: `.github/instructions/ai-skill-routing-tests.instructions.md`
  - Role: Router
  - Requires EOF Load: no
  - Goal: route test work through this contract and acceptance tests through the acceptance-testing skill.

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

- `.github/instructions/testing-guidelines.instructions.md`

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
- Rule: Use nearby same-service tests as the primary pattern source for test naming, configuration helpers, assertion style, and scenario selection.

## Workflow

<a name="test-wf-001"></a>

### TEST-WF-001: Prefer narrow, scenario-focused test updates
- Rule: Add only the smallest set of acceptance-test scenarios needed to validate the changed behavior.
- Rule: Do not add broad or redundant test coverage when existing `basic`, `requiresImport`, `update`, or import patterns already cover the behavior acceptably.

<a name="test-wf-002"></a>

### TEST-WF-002: Resource acceptance tests should cover the core lifecycle by default
- Rule: For managed resource acceptance tests, the default expected matrix is `basic`, `requiresImport`, `complete`, and `update`, plus import validation when import is supported.
- Rule: Use `TEST-PATTERN-001` for the minimum configuration and `TEST-PATTERN-003` for broader coverage. In `update`, change mutable values in place across consecutive configurations. Keep replacement-only inputs stable and exercise removal or disabling when that transition is supported and relevant.
- Rule: Only omit one of those scenarios when the resource behavior or provider pattern gives a concrete reason that the scenario is not applicable.
- Rule: A new data source needs a `basic` lookup test, with additional scenarios as warranted by its behavior. Do not apply the managed-resource matrix to data sources, list queries, ephemeral resources, Actions or provider-defined functions.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Which Tests are Required?`
  - Upstream contributor guidance in [`guide-new-resource.md`][guide-new-resource] Step 8 and Step 9 examples

<a name="test-wf-002a"></a>

### TEST-WF-002A: Use resource-specific `preCheck` helpers for optional prerequisites
- Rule: When an acceptance test has prerequisites beyond the global Azure auth and location requirements, add a receiver method named `preCheck(t *testing.T)` on the test helper struct and call it near the start of each affected `TestAcc...`.
- Rule: Use `t.Skip(...)` or `t.Skipf(...)` for optional or environment-specific prerequisites that are not universally available, rather than failing the test with `t.Fatalf(...)`.
- Rule: Keep `preCheck` close to the tests that call it, commonly after the `TestAcc...` functions and before the `Exists` or `Destroy` helpers.
- Rule: Leave global authentication and location checks to the framework's `acceptance.PreCheck`. Do not repeat them in resource-specific helpers or turn a missing global requirement into a skip. See `TEST-RUN-001` for execution prerequisites.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-acceptance-testing.md`][reference-acceptance-testing] under `PreCheck Helpers`
  - That guidance recommends receiver-based `preCheck(t *testing.T)` helpers, skipping when optional prerequisites are absent, and keeping the helper close to the tests that call it

<a name="test-wf-003"></a>

### TEST-WF-003: New resources with list resources should include list query coverage
- Rule: When adding a new resource that includes a list resource, add list-resource acceptance coverage using Terraform 1.14 query tests.
- Rule: The list-resource test should provision multiple resources, exercise the base list query, and cover at least one narrowed query path when the list configuration supports it.
- Rule: Only omit list-resource acceptance coverage when the list resource itself is legitimately omitted under the maintainer-reviewed exception path.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] under `Add Acceptance Tests for this List Resource`
  - Upstream contributor guidance there shows Terraform 1.14 query-based tests as the expected validation path for list resources added alongside new resources

<a name="test-wf-004"></a>

### TEST-WF-004: Ephemeral resource tests should use the framework ephemeral test pattern
- Rule: Place tests beside the ephemeral implementation identified by the service's `EphemeralResources()` factory, whether in the service directory or a resource subdirectory. Use `acceptance.BuildTestData(t, "ephemeral.azurerm_<name>", ...)`.
- Rule: Gate ephemeral-resource acceptance tests on Terraform 1.10 support. Select the runner and any additional provider factories under `TEST-WF-007`.
- Rule: When the test needs to assert the ephemeral result payload, prefer the `echo` provider pattern with config-state checks rather than inventing a custom assertion mechanism.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The provider's [secret tests][secret-tests] and [certificate tests][certificate-tests] both use `ephemeral_test.go` in their respective resource directories.

<a name="test-wf-005"></a>

### TEST-WF-005: Provider-defined functions should use focused framework unit tests
- Rule: Provider-defined function tests should live under `internal/provider/function/*_test.go` and use `resource.UnitTest` with framework provider factories.
- Rule: Provider-defined function tests should gate on Terraform 1.8 support and prove outputs from `provider::azurerm::<name>(...)` calls rather than inventing a resource-style lifecycle harness.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/provider/function/parse_resource_id_test.go`
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/provider/function/normalise_resource_id_test.go`

<a name="test-wf-006"></a>

### TEST-WF-006: Justify each new unit test by the provider behavior it protects
- Rule: Before adding tests, consult the checkout's acceptance testing reference. Identify the provider decision that could regress and what existing tests already prove. Use real Terraform scenarios for resource and data source behavior. Keep the framework unit tests required by `TEST-WF-005` for provider-defined functions.
- Rule: Do not add unit tests that merely repeat schema declarations, verify SDK functions or their diagnostics, or exercise CRUD or expand/flatten with mocked clients and hardcoded API request or response bodies. A justification comment cannot make such a test useful.
- Rule: For each new unit test, include a comment in the unit test file explaining why that coverage is needed. Name the provider behavior or regression, not just what the test calls. A descriptive test name or a PR explanation alone does not satisfy this requirement.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - The provider's [AGENTS.md, Tests][provider-test-guidance] requires the rationale and identifies rejected tests. [`reference-acceptance-testing.md`][reference-acceptance-testing] illustrates Terraform scenarios for resources and data sources.

<a name="test-wf-007"></a>

### TEST-WF-007: Let the acceptance framework start the local provider
- Rule: Trace the test to the runner that starts AzureRM. Keep applicable `TestData` runners such as `data.ResourceTest` and `data.DataSourceTest`. Calling `acceptance.BuildTestData` alone does not run a test. Provider-defined function unit tests follow `TEST-WF-005`.
- Rule: For a [hand-built `resource.TestCase`][tests-runners] against the local provider, check `internal/acceptance` in the target revision. Where supported, use `acceptance.ParallelTest` for a parallel case and `acceptance.Test` for a non-parallel case instead of calling `resource.ParallelTest` or `resource.Test` directly. Preserve the scheduling constraint, Terraform version checks, steps and assertions.
- Rule: Do not supply the local AzureRM `ProtoV5ProviderFactories` on a case the wrapper configures. It assigns that map rather than merging it. Preserve required additional providers, such as `ProtoV6ProviderFactories: acceptance.EchoProviderFactories()` for an ephemeral result check. If another factory would be overwritten, establish how the checkout supports it before migrating; do not silently drop it.
- Rule: For a revision without the wrappers, follow its own harness. If the runner, provider under test or factory behavior cannot be established, state what is missing. Do not infer support from a sibling test or apply this rule to the framework's own delegation calls.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] under `Adding Tests` uses the parallel wrapper. [`guide-list-resource.md`][guide-list-resource] uses the non-parallel wrapper. [The framework change][framework-change] updated both examples and the corresponding tests.
  - [The wrappers][framework-wrappers] configure refresh after apply, recorder cleanup when enabled, and test-specific local factories. [An ephemeral test][ephemeral-test] also needs `echo`.

<a name="test-wf-008"></a>

### TEST-WF-008: Serialize tests at the shared Azure constraint
- Rule: Identify the actual constraint and all tests competing for it, including setup for lookups, queries and generated tests. For a verified singleton, quota, shared parent or rate limit that prevents concurrent execution, use one [sequential suite][tests-sequential] with `acceptance.RunTestsInSequence` under `TestAcc{{RESOURCE_NAME}}_sequential`. Leave independent cases parallel. A shared service name or a transient failure alone does not establish contention.
- Rule: In a per-resource layout, put the suite in the constrained resource's `resource_test.go`. When several resources compete, keep the affected tests together in the package that owns the bottleneck. Do not create independent sibling suites or substitute command-line parallelism limits. Separate jobs using the same quota still need coordination.
- Rule: Register each affected case once as an unexported `testAcc...` function or inline subtest. Do not rely on map order. Trace through helpers to a non-parallel runner: `ResourceSequentialTest`, `DataSourceTestInSequence`, `ResourceSequentialRegressionTest`, `DataSourceSequentialRegressionTest` or the appropriate non-parallel equivalent in the checkout. Do not reintroduce `t.Parallel` inside the suite. Preserve effective plan checks, setup, provider dependencies and teardown under `TEST-WF-007`, `TEST-PATTERN-002` and `TEST-PATTERN-016`.
- Rule: For generated Resource Identity coverage in a sequence, use `-test-sequential` and, for a child hosted in a parent resource package, `-parent-resource {{PARENT_RESOURCE_SLUG}}`. Verify the emitted package, helper and registration in the suite under `TEST-PATTERN-008`. Generation alone does not invoke an unexported test.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Sequential / Serialized Tests` and [`guide-resource-identity.md`][guide-resource-identity] under `Resource Identity Tests` describe suite ownership and generation. Compare the [shared suite][shared-suite] and [nested subtests][nested-subtests].

## Execution safety

<a name="test-run-001"></a>

### TEST-RUN-001: Treat acceptance tests as real Azure activity
- Rule: Acceptance tests create real Azure resources and may incur cost. Obtain permission before running or rerunning them and use the narrowest applicable `-run` scope.
- Rule: Before an authorized run, compare the checkout's test instructions with its global `acceptance.PreCheck`. Check required settings for presence and nonempty values in the execution environment. Report missing names only. Presence does not prove authentication or authorization. Do not invent credential formats, casing rules, or minimum secret lengths. Distinguish [optional test prerequisites][security-environment] under `TEST-WF-002A` from global requirements.
- Rule: Locate the test declaration and use the checkout's test target for its actual package. For one named test, anchor the full name so a suffix variant cannot run by accident. Use a recursive service target only for an authorized scope that needs it. If the package or selector is uncertain, resolve it before running rather than widening the scope.
- Rule: For a single case under `TEST-WF-008`, select the suite's package and anchor each component of the actual Go subtest path (entry point, group and case). Verify the selector survives Make and shell expansion and the intended leaf ran, not just its parent.
- Rule: Verify that the requested test ran and passed. A successful build, a package with no matching tests or a skipped test is not a pass for that scenario. In diagnostics, identify the package, test and failing step without printing generated configurations or credential values.
- Rule: On a dangling-resource warning, identify whether state retrieval, Terraform destroy or post-destroy verification failed. Report the underlying error and any unresolved objects before a rerun. The warning alone proves neither a leak nor successful cleanup. Apply `TEST-PATTERN-016` before proposing a change.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`running-the-tests.md`][running-the-tests] lists the required environment variables. The [global pre-check][global-precheck] checks for empty values and identifies the missing variable by name. This is not a general provider authentication policy.
  - The provider's [test instructions][provider-test-guidance] require permission and narrow execution. The [deferred teardown][deferred-teardown] reports state retrieval failures separately but uses the same post-test warning for destroy and verification errors.
  - [`running-the-tests.md`][running-the-tests] and the [provider make targets][make-targets] distinguish package selection from service discovery. Exact matching for one requested test is a toolkit safeguard. [`reference-acceptance-testing.md`][reference-acceptance-testing] notes that test configurations can contain passwords.

## Test patterns

<a name="test-pattern-001"></a>

### TEST-PATTERN-001: Prove existence with the minimum valid resource configuration
- Rule: In `basic`, configure only the managed resource's required arguments and blocks, including required fields within those blocks. Include a schema-optional input only when a schema constraint or verified Azure requirement makes it necessary for a valid minimum configuration. For a required choice, supply only the minimum valid alternative.
- Rule: Leave defaults implicit. Do not opt into extra features in `basic` and then treat their dependencies as required. Exercise optional behavior in `complete` or a focused scenario. Apply the minimum to the resource under test, not to unrelated setup or the number of assertions.
- Rule: Apply `TEST-PATTERN-002` to `basic` as to other managed-resource scenarios. Minimal configuration does not waive the Azure existence check.
- Rule: For typed and untyped resources alike, implement the checkout's `types.TestResource` interface on the test helper. Its current `Exists` method takes `context.Context`, `sdk.ClientProvider` and `*pluginsdk.InstanceState` and returns `(*bool, error)`. A concrete `*clients.Client` parameter does not satisfy it.
- Rule: Parse the Terraform state ID for the resource under test and use the supplied context and service client accessor for the lookup. Return a non-nil boolean pointer on success. Only report absence when the lookup confirms it; propagate parsing errors and other lookup failures.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] specifies the minimum possible configuration under `Example - Resource - Basic` and shows `ExistsInAzure(r)`. [`guide-new-resource.md`][guide-new-resource] shows the helper implementation.
  - The [test interface][test-interface] and [existence check][existence-check] apply to both [typed][typed-test] and [untyped][untyped-test] examples in the same [service registration][network-registration].

<a name="test-pattern-002"></a>

### TEST-PATTERN-002: Select checks by Terraform surface and test step
- Rule: Distinguish ordinary lifecycle tests from release comparisons (`TEST-PATTERN-018`, `TEST-PATTERN-013`) and generated Resource Identity tests (`TEST-PATTERN-019`). Use those runners' own checks rather than inserting ordinary apply/import steps.
- Rule: Identify the object under test from the configuration and assertion address, not the setup helper. For a read-only data source use `TEST-PATTERN-015` instead of the managed-resource checks below.
- Rule: For each successful apply that leaves the managed resource under test present, require `check.That(data.ResourceName).ExistsInAzure(r)` directly or through a helper such as `data.ApplyStep`. A state key's `Exists()` is not an Azure lookup. Follow the apply with `data.ImportStep()` when import is supported. Credit equivalent verification of the same resource with `ImportState` and `ImportStateVerify` enabled.
- Rule: Evaluate each step separately. Do not require the pair on plan-only, expected-error or destroy steps. In `requiresImport`, check existence after the initial apply, then exercise duplicate creation under `TEST-PATTERN-004` instead of inserting an import round trip. For other omissions, identify the specific check that cannot apply and why.
- Rule: When a test claims a particular change forces replacement, isolate that transition at the same resource address. Verify that the runner preserves a check for replacement of that address on the plan being tested. For a [replacement apply][schema-removal], use `ResourceTestIgnoreRecreate` with `plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionReplace)` in `ConfigPlanChecks.PreApply` or an equivalent effective check. Allowing recreation, `ExpectNonEmptyPlan`, and matching final state do not prove the action.
- Rule: Keep the no-replacement guard for ordinary updates. If a scenario also claims an in-place update under a runner that permits replacement, check that step's action separately. Do not assume that removal, explicit disablement, and the reverse transition have the same effect.
- Rule: Account for the checkout's comparison filters and ignore semantics. Ignore only attributes that demonstrably cannot round-trip, not merely because they are sensitive. Check which other keys an ignore prefix would exclude before using it.
- Rule: Do not repeat routine field checks alongside import verification. Use focused AzureRM `check.That(...).Key(...)` assertions when matching states could both be wrong or the value is excluded from comparison.
- Rule: For an [Optional + Computed transition][schema-optional-computed], establish the intended outcome under `IMPL-SCHEMA-001`. Check the configured value and the expected result after omission: retention, reset, or absence. Do not infer it from the Create default or from import agreement. Distinguish an explicit clear from omission.
- Rule: To prove removal alone works, start from a distinguishable non-default value. Compare the generated configurations at the same address, keep prerequisites valid, and isolate removal from other changes that could trigger the write or mask the result. Check whether the plan actually reaches Update before crediting reset coverage.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] demonstrates the basic, update and requires-import sequences. [ApplyStep][apply-step] explains why it checks only existence. Requiring evidence for deviations is a toolkit safeguard.
  - The [runners][acceptance-runners] differ in whether they overwrite plan checks. The [vendored apply sequence][apply-sequence] checks the saved plan before apply and [plan emptiness after refresh][refresh-plan]. A [conditional replacement test][replacement-test] checks one direction; a [release-dependent test][release-test] distinguishes omission from addition.
  - The [reset test][reset-test] checks the restored value in addition to import verification. For the applicable tier, [CustomizeDiff][customize-diff] plans the default and [Update][update] sends it. The schema flags do not supply that behavior.
  - [ImportStepFor][import-step] enables verification and rejects data source addresses. The [vendored comparison][import-comparison] skips zero collection counts, removes ignored key prefixes and timeout attributes from both sides, then compares the remaining attributes.

<a name="test-pattern-003"></a>

### TEST-PATTERN-003: Exercise the full compatible configuration in complete
- Rule: In `complete`, configure the required and optional arguments and blocks that can be set together. Do not combine mutually exclusive inputs or count a narrow variant test as full coverage when the resource supports a broader configuration.
- Rule: Omit a distinct `complete` scenario only when the resource shape demonstrably does not warrant one, for example when `basic` already covers every configurable input.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] describes the maximum configuration possible under `Example - Resource - Complete`. The evidence threshold for omitting a redundant scenario is a toolkit safeguard.

<a name="test-pattern-004"></a>

### TEST-PATTERN-004: RequiresImport coverage is part of the default resource test matrix
- Rule: Include `requiresImport` coverage for resources by default, typically using `data.RequiresImportErrorStep` and a dedicated `requiresImport` config builder.
- Rule: Only omit `requiresImport` coverage when there is concrete evidence that the resource pattern makes it not applicable.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Which Tests are Required?`
  - Upstream contributor guidance in [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Example - Resource - Requires Import`

<a name="test-pattern-005"></a>

### TEST-PATTERN-005: Select validator coverage by what the provider implements
- Rule: Trace the field's validator and any helpers under `IMPL-SCHEMA-005`. For an unchanged shared validator, SDK helper or readable inline composition, do not add or require a wrapper, unit test or acceptance test just to prove the helper works.
- Rule: A short inline check does not by itself warrant extraction or a unit test. For genuinely complex service-local validation, require focused unit coverage of the provider's own decisions, including valid input and the failure boundary. Apply `TEST-WF-006`. Do not repeat adequate validator coverage in an acceptance test.
- Rule: If the change affects a Terraform plan, lifecycle or Azure interaction, cover that distinct outcome even when the field uses an SDK helper. Apply `TEST-PATTERN-006` to cross-field `CustomizeDiff` logic. If the behavior or existing coverage cannot be established, state the gap instead of assuming a missing test.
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
  - Existing guidance in `.github/instructions/testing-guidelines.instructions.md` under `CustomizeDiff Testing` says invalid field combinations should be covered with acceptance tests and notes that success scenarios are usually covered by the broader lifecycle test set
  - Existing local testing guidance explains that CustomizeDiff prevents invalid Azure API calls and is therefore regression-prone if left unexercised

<a name="test-pattern-007"></a>

### TEST-PATTERN-007: Inline one-use helper arguments in fmt.Sprintf-based config builders
- Rule: In acceptance-test helper functions that return `fmt.Sprintf(...)` configuration strings, do not assign one-use helper results such as `template := r.template(data)` or `config := r.basic(data)` to a local variable only to pass them immediately into `fmt.Sprintf(...)`.
- Rule: Pass those one-use helper calls directly as `fmt.Sprintf(...)` arguments instead, for example `r.template(data)` or `r.basic(data)` inline.
- Rule: Only introduce a local variable for a nested helper result when it is reused, materially improves readability, or is needed for additional transformation before formatting.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Maintainer review guidance in upstream PR `#28834`: `We're pushing away from this pattern as it's unnecessary to assign the template to a var when it can be passed into the test directly.`
  - That same review guidance explicitly asks contributors to update new tests to use the inline `fmt.Sprintf(..., r.template(data), ...)` form and avoid adding more single-use template locals

<a name="test-pattern-008"></a>

### TEST-PATTERN-008: Acctest helper struct names must stay canonical across all test variants
- Rule: In acceptance test files under `internal/services/**`, helper struct names for a given Terraform resource or data source must use the canonical generated pattern based on the Terraform name.
- Rule: For each Terraform resource or data source surface, use one canonical helper type and keep it stable across all related acceptance test files.
- Rule: If the surface already has an established canonical helper type, preserve and reuse that same type across all related acceptance tests and generated identity tests.
- Rule: For new surfaces that do not yet have an established canonical helper type, prefer `ToCamel(x)Resource` for resources and `ToCamel(x)DataSource` for data sources.
- Rule: That canonical helper type should stay the same across all acceptance test variants for the same Terraform surface, including the main resource test file, list-test files, identity-related tests, and any other acceptance test file that instantiates the helper.
- Rule: Generated identity tests under `*_identity_gen_test.go` must use that same canonical helper type directly.
- Rule: For new surfaces that use generated identity tests, the canonical helper type must match the helper name emitted by the resource-identity generator for that Terraform resource name unless the shared generator itself is intentionally being changed.
- Rule: Before finalizing helper-type names for a new resource with Resource Identity support, run the narrow `go generate` command for that resource to verify the generated helper-name casing and prevent `*_resource_identity_gen_test.go` drift.
- Rule: When a surface already has an established canonical helper type in hand-written acceptance tests, preserve that helper type across all related tests and ensure generated identity tests align with it. Do not introduce alternate helper names for branding or file-local convenience.
- Rule: Do not preserve Azure product branding or alternate casing in acceptance-test helper names if that causes `go generate` to rewrite `*_resource_identity_gen_test.go`.
- Rule: If there is a mismatch between hand-written acceptance tests and generated identity tests, resolve it by aligning the canonical helper type or by making an intentional shared generator change. Do not hand-edit the generated identity test.
- Rule: Do not introduce variant-specific helper types such as `SomethingIdentityResource` or other alternate names merely because the test lives in a different file or generated identity file.
- Rule: Do not rely on adapter methods, alias types, or wrapper structs to bridge helper-type drift to generated identity tests.
- Rule: Keep helper-type naming stable across all acceptance tests and generated identity tests so `go generate` produces no diff and Generation Check stays green.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to keep all acceptance-test helper struct names aligned to one canonical type per Terraform surface, whether the surface is a resource or a data source, so different test variants and generated identity tests do not drift apart.
  - Current upstream `internal/services/**` patterns are mixed on the exact suffix shape for older surfaces, so the durable invariant is preserving the established canonical helper type for a surface rather than forcing a suffix-only rename across existing tests.
  - Upstream PR `#32194` showed the failure mode: canonical helper types for a Terraform surface diverged from the helper types used by generated identity tests, causing `go generate` to rewrite generated files and making Generation Check fail until the generated identity tests used the canonical helper types directly.
  - Local failure analysis for `azurerm_cdn_frontdoor_batch_rule_set` showed the narrower casing drift problem: the generator emitted `CdnFrontdoor...` while the hand-written helper used `CdnFrontDoor...`, and the correct fix was to align the canonical helper type so hand-written and generated tests matched rather than hand-editing the generated test or broadening shared generator behavior for a one-off case.

<a name="test-pattern-009"></a>

### TEST-PATTERN-009: Data source tests should prefer the associated resource complete config by default
- Rule: When a data source test needs managed resources as setup, prefer the associated resource's `complete(data)` helper so optional values are available to check.
- Rule: Use `basic(data)` or a scenario-specific helper when `complete(data)` is unavailable, the test is intentionally narrow, or the fuller setup introduces unrelated dependencies. Keep the fuller setup when the assertions depend on it.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] recommends `complete` under `Example - Data Source - Basic`. The [provider's lookup tests][lookup-tests] also demonstrate scenario-specific setup.

<a name="test-pattern-010"></a>

### TEST-PATTERN-010: Embedded Terraform in acceptance tests must use repository-valid indentation
- Rule: In embedded Terraform configuration blocks inside `*_test.go` files, indent configuration lines with two spaces and never tabs.
- Rule: When editing Terraform heredocs in acceptance tests, preserve the surrounding file's Terraform formatting and treat tab-indented configuration lines as invalid, since they can fail the repository's acceptance-test formatting checks.
- Rule: Do not rely on Go linting or Go test execution to detect formatting issues inside embedded Terraform configuration strings.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Repository acceptance-test formatting checks can reject embedded Terraform heredocs in `*_test.go` files even when the Go code itself passes `golangci-lint`.
  - Local CI failure analysis showed tab-indented Terraform configuration lines causing `make tflint` to fail on acceptance-test formatting, so the durable rule is two-space indentation and no tabs inside embedded Terraform config blocks.

<a name="test-pattern-011"></a>

### TEST-PATTERN-011: Provider feature-flagged CRUD branch coverage
- Rule: When a provider-level `features` setting changes create, update, delete, import, overwrite, or destroy semantics, add targeted acceptance-test coverage for the non-default branch when feasible.
- Rule: Prefer one focused acceptance test for the shared branch behavior rather than duplicating equivalent coverage across every sibling resource, unless the resources have materially different behavior.
- Rule: When exercising that branch requires a pre-existing remote object, use existing client callback patterns such as `CheckWithClientForResource`, `CheckWithClientWithoutResource`, or `CheckWithClient`, as appropriate, to prepare the remote object outside Terraform before applying the feature-enabled configuration.
- Rule: Do not model this scenario by introducing a second Terraform-managed resource with the same remote ID merely to trigger the branch, unless the resource pattern specifically requires that shape.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Provider feature flags can materially alter CRUD semantics without changing the default test matrix shape, so the default `basic`, `requiresImport`, `complete`, `update`, and import scenarios do not reliably prove the feature-enabled branch.
  - Existing acceptance harness helpers already support direct Azure setup through client callback checks, which is the provider-consistent way to prepare pre-existing remote state for these scenarios.

<a name="test-pattern-012"></a>

### TEST-PATTERN-012: Callback-based Azure pollers need explicit deadlines in acceptance setup helpers
- Rule: In a `CheckWithClientForResource`, `CheckWithClientWithoutResource`, or `CheckWithClient` callback that starts and polls an Azure operation, derive a child context from the supplied `ctx` with `context.WithTimeout` or `context.WithDeadline`. Choose a bound appropriate to the operation, `defer cancel()`, and pass the child to the polling helper. Do not detach the operation from provider cancellation.
- Rule: Diagnose quota exhaustion separately from a missing polling deadline. For competing tests apply `TEST-WF-008`. `go test -parallel=1` limits parallel tests within one test binary, not across packages or independent runs.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `internal/acceptance/steps.go` passes `client.ClientStopContext()` and an `sdk.ClientProvider` to `ClientCheckFunc`; `CheckWithClient` delegates to `CheckWithClientForResource`. The stop context has no guaranteed deadline.
  - The provider's vendored `go-azure-sdk/sdk/client/resourcemanager/client.go` checks `ctx.Deadline()` in `NewRequest`; `sdk/client/pollers/poller.go` also checks it in `PollUntilDone`.
  - `internal/services/resource/resources/resource_group/resource_test.go` (`createNetworkOutsideTerraform`) obtains the service client via `networkclient.From(clients)` and passes a timeout child of the callback context to `CreateOrUpdateThenPoll`.
  - `go help testflag` distinguishes `-parallel` within a test binary from `-p` across packages in one `go test` invocation.

<a name="test-pattern-013"></a>

### TEST-PATTERN-013: Cover each state migration path with a regression test
- Rule: Trace each supported path through the registered upgrader and the old state it consumes. Use a separate [pinned migration test][tests-migrations] for each distinct path, including fallbacks. Pin the last functional provider release that can produce that path's input, not the schema number or a rolling version. Verify the release and old behavior; if unknown, state what needs confirmation rather than inventing a pin.
- Rule: Follow the checkout's layout and migration naming convention. Include the schema transition and previous provider version without dots in the test name. Explain in a comment what path the test covers and why that version was selected. Distinguish paths sharing a pin. Apply `TEST-WF-008` to constrained tests.
- Rule: Under `TEST-PATTERN-018`, supply setup valid for the pin and check the distinguishing old state. Use a dedicated setup builder if the shared configuration no longer works on that release. Verify the same object's expected migrated state and Azure existence with the local build, without replacement. A rolling comparison, a fresh create or a manual check cannot substitute for this test.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-state-migrations.md`][guide-state-migrations] under `Testing` shows naming, rationale, setup and result checks. The [split-package tests][migration-tests] use different releases and configurations for distinct paths through the same schema transition.

<a name="test-pattern-014"></a>

### TEST-PATTERN-014: Keep coverage for the supported side of a next-major transition
- Rule: For a rename that exposes the replacement now, use the new name in normal configurations in both modes. Retain one compatibility configuration that uses the old name in current-major mode and switches to the replacement in next-major mode. Prefer switching the configuration, not the test. A skipped scenario does not exercise the replacement.
- Rule: For a resource or data source scheduled for removal, retain applicable tests outside next-major mode while the Azure API still supports provisioning. If the API can no longer provision the test object, remove the obsolete tests rather than keeping permanently skipped coverage.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] describes test handling under `Breaking Schema Changes and Deprecations` and `Removing Resources or Data Sources`.

<a name="test-pattern-015"></a>

### TEST-PATTERN-015: Check the data source's own state
- Rule: Pass `data.azurerm_{{DATA_SOURCE_SLUG}}` and the data block's label to `acceptance.BuildTestData`. For ordinary lookup tests use `data.DataSourceTest` or its sequential counterpart under `TEST-WF-008`. Check the lookup result at `data.ResourceName`, not the managed resource used for setup. For release comparisons apply `TEST-PATTERN-018` instead.
- Rule: For each successful lookup, use explicit AzureRM `check.That(data.ResourceName).Key(...)` assertions on the returned attributes under test. A data source reads an object; it does not manage it. Do not use `ExistsInAzure`, `ImportStep` or `ImportStateVerify` for the data source, even when a managed resource supplies its inputs.
- Rule: Derive expected values from the configuration and the data source's schema and Read behavior. Check returned values directly, including normalization and flattened keys. Use a positional assertion only for a predictable list position, never for set membership.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] shows the prefixed address and explicit checks under `Example - Data Source - Basic`. [`guide-new-data-source.md`][guide-new-data-source] checks the returned location and tags. [BuildTestData][build-test-data] joins the supplied type and label literally.
  - The [data source][network-lookup] normalizes location and exposes lists. Its [basic test][lookup-tests] checks the normalized location and single-element lists. The [vendored set checks][set-checks] match members without assuming an index.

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
- Rule: Gate cases using write-only arguments on Terraform 1.11 or later. Select the runner under `TEST-WF-007`. Prefer `acceptance.WriteOnlyKeyVaultSecretTemplate` for compatible secret-backed configurations. Compare generated HCL at the same address across applies. Select only the intended source, include the version only with the write-only input and keep replacement inputs stable. Omission of both sources is not a switch back.
- Rule: Apply `TEST-PATTERN-002` to the actual runner and each step. If a fresh import cannot recover the trigger, check its expected value after apply. Limit import exclusions to verified differences. A version assertion alone does not prove the remote value changed. Use a non-secret effect where available; never require the write-only value in state.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] under `Adding Tests` describes four paths and illustrates the Terraform gate, two cases, import exclusions and shared template. [Provider tests][provider-tests] also check the trigger and ordinary state. Apply the paths to supported inputs, not to a nonexistent alternative.

<a name="test-pattern-018"></a>

### TEST-PATTERN-018: Distinguish rolling regression checks from pinned migrations
- Rule: For a [rolling resource regression][tests-rolling], pass `""` to `data.ResourceRegressionTest` to select `version/VERSION`. Reuse `complete(data)` or `basic(data)` if there is no complete configuration. Do not freeze a copy or drop new inputs to avoid a temporary skip. Use the corresponding data source runner and shared lookup configuration for a lookup comparison. Apply `TEST-WF-008` for sequential variants. This comparison is separate from the minimum scenarios in `TEST-WF-002`.
- Rule: Verify the runner in the target revision. Current standard regression helpers accept one step repeated for the local build (without repeating `PreConfig`) or two explicit steps: released setup, then local verification. For multiple released resource setup steps, `ResourceRegressionAdditionalStepsTest` uses the local build only on the last step and runs in parallel. Do not assume a sequential equivalent exists.
- Rule: The local step replaces `ConfigPlanChecks` with a no-replacement check at `data.ResourceName`. A configuration-only rolling comparison is valid. It does not prove individual values, ordinary lifecycle coverage or migration behavior. Do not insert `ImportStep` in place of either phase or append it to the two-step runner. Check any additional claimed result explicitly on the relevant step.
- Rule: Only treat a release-side failure as a temporary compatibility skip when the unpinned runner recognizes a newly added resource, data source or property unavailable in that release. Check the actual diagnostic and local schema. A typo, removed property, unrelated failure or local-step error is not a valid reason to skip. A pinned test does not get this automatic skip. Do not add manual skips or report skipped coverage as passing.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Example - Resource - Regression` describes the shared configuration, empty version and skip boundary. The [version resolver][version-resolver], [runner implementations][version-runners] and [skip handler][skip-handler] establish the revision-specific details.

<a name="test-pattern-019"></a>

### TEST-PATTERN-019: Verify generated Resource Identity tests against the runtime keys
- Rule: Generate [Resource Identity tests][tests-identity] for both typed and untyped resources adding identity. Place the directive below the imports in the file declaring the identity. For inference, verify the checkout's parser can resolve the ID from that file. The current parser recognizes `&pkg.ExampleId{}` in typed `Identity()` or untyped `pluginsdk.GenerateIdentitySchema`, not `new(pkg.ExampleId)`.
- Rule: Prefer no mapping flags when inference matches the runtime identity and resource state. Compare every key, including the last segment and subscription. Use `-no-subscription-id` for an ID without a subscription and `-parent-id` with the parent ID schema key for a new virtual identity. Keep `TEST-WF-008` scheduling flags independent. When inference cannot express the mapping, supply complete explicit mappings; preserve valid nonstandard ones.
- Rule: For new or changed identities, verify the helper, tested address, setup, every identity field check and imports by identity and ID. Match each value to the corresponding state field, a containing ID or a verified known value. Check suite registration when sequential. In authoring, inspect both directive and output after narrow generation under `TEST-PATTERN-008`. In review inspect the selected snapshot without generating. Do not edit generated tests by hand or count a version skip as a pass.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-resource-identity.md`][guide-resource-identity] under `Resource Identity Tests` covers directives, inference and exceptions. Compare the [file parser][file-parser], [mapping fallback][identity-fallback], [generated checks][generated-checks] and [runner][identity-runner] for this revision.

[schema-optional-computed]: ./schema-patterns.instructions.md#schema-optional-computed
[schema-removal]: ./schema-patterns.instructions.md#schema-removal
[security-environment]: ./security-compliance.instructions.md#security-environment
[tests-identity]: ./testing-guidelines.instructions.md#tests-identity
[tests-migrations]: ./testing-guidelines.instructions.md#tests-migrations
[tests-rolling]: ./testing-guidelines.instructions.md#tests-rolling
[tests-runners]: ./testing-guidelines.instructions.md#tests-runners
[tests-sequential]: ./testing-guidelines.instructions.md#tests-sequential
[tests-write-only]: ./testing-guidelines.instructions.md#tests-write-only

[acceptance-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L77
[address-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/helpers/check_destroyed.go#L17
[apply-sequence]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L135
[apply-step]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/steps.go#L20
[build-test-data]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/data.go
[certificate-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_certificate/ephemeral_test.go
[customize-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource.go#L95
[deferred-teardown]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new.go#L68
[duplicate-coverage-review]: https://github.com/hashicorp/terraform-provider-azurerm/pull/31957#discussion_r3116940446
[ephemeral-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/4177a364b96bde2766b05d02f21cfe6b4d83317d/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go#L25
[existence-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/helpers/exists.go
[feature-expansion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/provider/features.go#L524
[file-parser]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/ast_parser.go#L46
[framework-change]: https://github.com/hashicorp/terraform-provider-azurerm/commit/4177a364b96bde2766b05d02f21cfe6b4d83317d
[framework-wrappers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/4177a364b96bde2766b05d02f21cfe6b4d83317d/internal/acceptance/testing.go#L100
[generated-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/templates/identity_test.gotpl
[global-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testing.go#L22
[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-new-write-only-attribute]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[guide-state-migrations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-state-migrations.md
[identity-fallback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/resource_identity.go#L246
[identity-runner]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L52
[import-comparison]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_import_state.go#L356
[import-step]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/steps.go#L136
[lookup-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/data_source_test.go
[make-targets]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/GNUmakefile
[migration-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_queue/resource_v1_to_v2_test.go#L14
[nested-object-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/resource_test.go#L110
[nested-subtests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L578
[network-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/data_source.go
[network-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/registration.go
[policy-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/authorization/resources/role_management_policy/r_delete.go#L13
[policy-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/authorization/resources/role_management_policy/resource_test.go#L38
[post-test-destroy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new.go#L27
[provider-defaults]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/features/defaults.go
[provider-test-guidance]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/AGENTS.md#tests
[provider-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/keyvault/resources/key_vault_secret/resource_test.go#L51
[range-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/validate/network_connection_monitor_valid_status_code_ranges_test.go
[range-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/validate/network_connection_monitor_valid_status_code_ranges.go
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[refresh-plan]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L392
[release-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/public_ip_prefix/resource_test.go#L291
[replacement-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/recoveryservices/resources/recovery_services_vault/resource_test.go#L41
[reset-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource_test.go#L266
[running-the-tests]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/running-the-tests.md
[secret-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/r_delete.go
[secret-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go
[set-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_sets.go
[shared-suite]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/network_watcher/resource_test.go#L22
[skip-handler]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L470
[test-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/types/resource.go#L13
[test-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/testcase.go#L27
[typed-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/custom_ip_prefix/resource_test.go
[untyped-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/resource_test.go
[update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_update.go#L72
[validator-merge]: https://github.com/hashicorp/terraform-provider-azurerm/commit/e4dbe7e66af3ea58f7919b77c3d13b9da924ea97
[validator-review]: https://github.com/hashicorp/terraform-provider-azurerm/pull/33023#discussion_r3779746650
[version-resolver]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/data.go#L197
[version-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L172

<!-- TESTING-CONTRACT-EOF -->
