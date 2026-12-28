---
name: acceptance-testing
user-invocable: false
description: Write and troubleshoot terraform-provider-azurerm acceptance tests safely and consistently (BuildTestData, ExistsInAzure, ImportStep, requiresImport). Use when adding or fixing TestAcc* tests.
---

# AzureRM Acceptance Testing (TestAcc)

## Canonical sources of truth (contract-driven)

When writing or troubleshooting acceptance tests under `internal/**/*_test.go`, use `.github/instructions/testing-compliance-contract.instructions.md` as the single source of truth for:

- canonical sources and precedence
- testing compliance requirements
- `TEST-*` rule families

Do not treat this skill as a second independent compliance source.

## Mandatory: read the entire skill

Read this skill to EOF and verify `ACCEPTANCE-TESTING-SKILL-EOF` as the final marker. A partial read or incorrect final HTML comment fails preflight.

## Preflight checklist

Before editing tests with this skill, complete this checklist:

- [ ] I have read `.github/instructions/testing-compliance-contract.instructions.md` to EOF and verified `TESTING-CONTRACT-EOF` before applying the relevant `TEST-*` rules.
- [ ] I have identified the closest same-service `_test.go` pattern under `internal/**`.
- [ ] I have read each selected companion to EOF and verified its final marker (uppercase filename without `.instructions.md`, followed by `-EOF`).

If preflight is incomplete, do not proceed with acceptance-test work.

## Companion guidance

Select this guide only when the task needs worked examples or specialized testing guidance:

- `.github/instructions/testing-guidelines.instructions.md`

## Verification (assistant response only)

When called by `resource-migration`, return the test evidence, failures and limitations to the executor without a footer. Otherwise, when this skill is invoked, append the following line to the final response:

Skill used: acceptance-testing

Rules:
- Do NOT write this marker into any repository file (docs, code, generated files).
- If multiple skills are invoked, each skill should append its own `Skill used: ...` line.
- Do NOT emit the marker in intermediate/progress updates; only in the final response.

## Template tokens (placeholders)

When you need a placeholder in examples or guidance, always use the explicit token format `{{TOKEN_NAME}}`.

Rules:
- Use ALL-CAPS token names with underscores (for example `{{RESOURCE_NAME}}`, `{{TEST_NAME}}`).
- Do not use ambiguous placeholders like `<name>` or `...`.
- Do not leave tokens in final repository output; tokens are for skill guidance/examples only.
- If any `{{...}}` token would appear in final output, replace it before responding.

## Safety first

Intended for use with the HashiCorp `terraform-provider-azurerm` repository (acceptance test framework under `internal/`).

Acceptance tests create real Azure resources and can incur cost.

Before a live run or rerun:

- Confirm permission and scope under `TEST-RUN-001`.
- Confirm credentials are configured.
- Trace [cleanup ownership][tests-cleanup] under `TEST-PATTERN-016`.

<a name="acceptance-execution"></a>

## Execution workflow

Under `TEST-RUN-001`, find the requested `TestAcc` declaration in the checkout. Use its `_test.go` file's directory relative to the provider root for `{{TEST_PACKAGE}}` and the full function name for `{{TEST_NAME}}`. Check the checkout's `GNUmakefile` and `contributing/topics/running-the-tests.md` before using these Bash examples.

**One test in one package.** For a split resource, the directory might be `internal/services/{{SERVICE_NAME}}/resources/{{RESOURCE_SLUG}}`. Use the service directory itself only if it contains the test. Go does not search child packages automatically.

```bash
make testacc TEST='./{{TEST_PACKAGE}}' TESTARGS='-run=^{{TEST_NAME}}$' TESTTIMEOUT='60m'
```

For example, `^TestAccExample_basic$` selects `TestAccExample_basic` but not `TestAccExample_basic_withTags`. Use the actual declaration, not the configuration helper name.

**One sequential subtest.** For the [shared suite example][tests-sequential], use the parent package and both map keys, not the unexported child function. With the current GNU Make target, `$$` passes a literal `$` to Go. Check the expansion with `make -n` before an authorized run:

```bash
make testacc TEST='./{{PARENT_TEST_PACKAGE}}' TESTARGS='-run=^TestAccParent_sequential$$/^Child$$/^basic$$' TESTTIMEOUT='60m'
```

**Several packages in one service.** `acctests` searches the service recursively. Use this form only when every test with the given name prefix is in scope. Otherwise select the approved tests individually by package and exact name.

```bash
make acctests SERVICE='{{SERVICE_NAME}}' TESTARGS='-run=^{{TEST_PREFIX}}' TESTTIMEOUT='60m'
```

Both targets set `TF_ACC=1`. The timeout is an example, not a substitute for selecting the correct package.

- Under `TEST-RUN-001`, verify the checkout's `acceptance.PreCheck` against `running-the-tests.md`. In the shell that will run the test, check for nonempty `ARM_SUBSCRIPTION_ID`, `ARM_CLIENT_ID`, `ARM_CLIENT_SECRET`, `ARM_TENANT_ID`, `ARM_TEST_LOCATION`, `ARM_TEST_LOCATION_ALT`, and `ARM_TEST_LOCATION_ALT2`. Report missing names only. Resolve any discrepancy against the target revision before running.
- Check the named test's verbose result and the overall command status. Report skips and unmatched selectors separately. For an authorized retry, target the failing test rather than the service or suite.

## Core patterns to follow

- Managed-resource acceptance test conventions:
   - `data := acceptance.BuildTestData(t, "azurerm_x", "test")`
   - `r := SomeResource{}`

- For each [managed-resource scenario][tests-scenarios], apply `TEST-WF-002` to the schema, intended operations and existing coverage. Add uncovered applicable cases, explain concrete omissions and ask about unresolved constraints before generating the affected case. For maintenance, limit changes under `TEST-WF-001`. For other surfaces follow the registered operation.

- Before copying a runner, follow the test through any helpers to provider startup. For [hand-built cases][tests-runners], apply `TEST-WF-007` against the checkout's `internal/acceptance` implementation. Compare scheduling, version gates, provider factories and checks before and after the change.

- For existing or requested [sequential tests][tests-sequential], locate the suite under `TEST-WF-008` and follow each registration through its runner, including generated cases. Check for independent top-level entry points. For a verified shared limit, trace competing setup in other packages too.

- Before adding ordinary assertions, distinguish [rolling comparisons][tests-rolling] under `TEST-PATTERN-018` from [pinned migrations][tests-migrations] under `TEST-PATTERN-013`. Trace the selected release, generated configuration and checks at each step. For skips, identify which provider rejected which input.

- For [write-only arguments][tests-write-only], apply `TEST-PATTERN-017`. Compare the configured source and version on consecutive applies, including what the last helper actually restores. Check refresh and import separately.

- For next-major transitions, compare the ordinary and compatibility configurations in both modes under `TEST-PATTERN-014`. Distinguish a renamed property from removal of the resource itself.

- Apply `TEST-PATTERN-016` when writing tests. Identify what Terraform tracks, what the runner verifies and who removes anything created outside state. Check why an explicit destroy step or verification opt-out is needed before copying it from a sibling.

- Trace each configuration and setup helper to its externally supplied inputs. Under `TEST-WF-002A`, separate [global checks][security-environment] from [common and specialized receiver checks][tests-precheck]. Verify each missing optional input skips only the affected cases before dependent setup. Preserve working equivalents during unrelated maintenance.

- New-resource list coverage:
   - When a new resource includes a list resource, plan dedicated list query tests in the [parent resource's layout][impl-typed-resource].
   - Use Terraform 1.14 query tests for the list resource and provision multiple resources so the list query path is meaningfully exercised.
   - Only omit list-resource acceptance coverage when the resource is using a maintainer-reviewed upstream exception path such as `allow-without-list` or `list-not-supported`.

- Ephemeral-resource coverage:
   - Follow `EphemeralResources()` to the implementation and apply `TEST-WF-004` there for test placement, address, Terraform version, factories and output checks.

- Action coverage:
   - Follow the `Actions()` factory to the Action package. Use `TEST-EVID-001` to select an invocation pattern and version gate, such as the provider's [Terraform 1.14 Action tests][action-tests].

- Provider-defined function coverage: use `TEST-WF-005` and `TEST-WF-006` for framework unit tests and the in-file rationale, not a managed-resource acceptance scenario.

- Trace required inputs for the [basic resource test][tests-basic] under `TEST-PATTERN-001`. Check which inputs reach [complete Create][tests-complete] under `TEST-PATTERN-003`, not just the final state after Update. Check the [existence helper][tests-existence] against the checkout's `types.TestResource` interface and the service's lookup method.

- For ordinary managed-resource lifecycle tests, trace each apply and its following steps under `TEST-PATTERN-002`:
   - Inspect helpers before adding [existence and import checks][tests-round-trip]. Distinguish a duplicate-create test from an import round trip.
   - For an association, follow `Exists` from the association ID to the binding or exact member returned by Azure. Check which fields import recovers. Distinguish a parent edit that tests preservation from a change to the link itself.
   - For [independent detachment or configuration reset][tests-detach], identify the address removed from state and the surviving address or retained ID for the Azure check. Establish the initial link or non-default setting. Select the Azure evidence that distinguishes a detached link, restored default or inherited value from a skipped or incorrect change. Inspect what the runner verifies before adding assertions.
   - For an [in-place Update][tests-in-place], compare consecutive configurations at the tested address with prior state and planning rules. Identify which inputs actually change. If only setup or an unrelated field changes, correct the scenario rather than adding an assertion to an ineffective step.
   - For a [standalone refresh regression][tests-refresh], identify which state each assertion sees. Check the result after refresh and before a later write, separately from what fresh import can recover.
   - Identify new or materially changed `Optional` + `Computed` resets, including on existing resources. Under `TEST-PATTERN-002`, locate equivalent steps or generate the [focused reset test][tests-update]. Compare the generated configurations and trace removal alone through the plan, write and Read. Select the expected value for each step, distinguishing intentional retention and explicit clears.
   - For [plan checks][tests-replacement], trace what the runner preserves. Keep the ordinary Update guard or, when replacement is allowed, check the expected action on each claimed transition at the tested address.
   - Trace any ignore arguments through the checkout's import helper and vendored comparison. Check for unintended matches on neighboring keys.

- For `requiresImport`, follow `TEST-PATTERN-004` through the [duplicate configuration builder][tests-requires-import]. Compare the two addresses against Create's conflict lookup and select the matcher for its diagnostic.

- For [provider features][tests-feature-flags], apply `TEST-PATTERN-011` before adding a test. Separate configuration coverage from resource behavior. Trace the prerequisite, effective setting and outcome through existing tests before extending a lifecycle, retry or client setup. Check cleanup under `TEST-PATTERN-016` and polling callbacks under `TEST-PATTERN-012`.

- Trace the validator and existing coverage under `TEST-PATTERN-005`. Distinguish [isolated provider decisions][tests-unit] from plan and lifecycle behavior. Apply `TEST-PATTERN-006` to `CustomizeDiff` scenarios.

- Keep fmt.Sprintf-based config helpers concise:
   - When a helper returns `fmt.Sprintf(...)`, pass one-use nested helper calls like `r.template(data)` or `r.basic(data)` directly into the format call instead of assigning a temporary local that is only forwarded once.
   - Keep a local only when the value is reused, transformed, or materially improves readability.

- Keep embedded Terraform formatting valid:
   - When editing Terraform heredocs in `*_test.go` files, use two spaces for configuration indentation and never tabs.
   - When editing Terraform heredocs in `*_test.go` files, consult the `Embedded Terraform Formatting` examples in `.github/instructions/testing-guidelines.instructions.md` and match the recommended pattern.

- For ordinary data source lookups, select setup under `TEST-PATTERN-009`. Under `TEST-PATTERN-015`, trace each [lookup assertion][tests-lookup] through the runner to the actual data address and flattened key. Contrast the expected result with a wrong value, missing member or unrelated error. Check what the helper would accept before adding or reusing coverage.

- Resolve the canonical helper across test variants under `TEST-PATTERN-008`. For [generated Resource Identity tests][tests-identity], compare the directive's inference and flags with each runtime key under `TEST-PATTERN-019`. Verify the emitted helper, setup, comparisons, both import paths and any sequential registration before claiming coverage.

<a name="acceptance-troubleshooting"></a>

## Troubleshooting workflow

When a test fails:

- Read the error carefully and identify if it is:
   - auth/environment related
   - eventual consistency / polling
   - schema mismatch
   - cleanup/destroy

- Before proposing a rerun, report any cleanup uncertainty under `TEST-RUN-001`.

- For a release comparison, check the failing phase and version selector under `TEST-PATTERN-018`. Distinguish a new input missing from the rolling baseline from an incompatible pinned setup or a failure in the local build.

- If the failure is a state mismatch:
   - Check expand/flatten symmetry.
   - Confirm ForceNew vs Update behavior.
   - Confirm PATCH behavior (omitted vs explicitly disabled fields).

- For cleanup failures, locate the failing operation under `TEST-RUN-001`. Check state retrieval, destroy and absence verification separately. Report any potentially remaining test objects and the evidence needed to confirm their status.
- Apply `TEST-PATTERN-016` before suggesting an override. Trace the effective setting through the provider and the service's Delete path rather than prescribing a cleanup flag from the warning alone.

## Output expectation

Produce focused tests for the requested surface under `TEST-WF-*`. For a new managed resource, account for each applicable lifecycle scenario and explain any omission. Do not add managed-resource import or update steps to a lookup, query, ephemeral operation, Action or function.

<!-- Cross-Document Section Anchors -->

[impl-typed-resource]: ../../instructions/implementation-guide.instructions.md#impl-typed-resource
[security-environment]: ../../instructions/security-compliance.instructions.md#security-environment
[tests-basic]: ../../instructions/testing-guidelines.instructions.md#tests-basic
[tests-cleanup]: ../../instructions/testing-guidelines.instructions.md#tests-cleanup
[tests-complete]: ../../instructions/testing-guidelines.instructions.md#tests-complete
[tests-detach]: ../../instructions/testing-guidelines.instructions.md#tests-detach
[tests-existence]: ../../instructions/testing-guidelines.instructions.md#tests-existence
[tests-feature-flags]: ../../instructions/testing-guidelines.instructions.md#tests-feature-flags
[tests-identity]: ../../instructions/testing-guidelines.instructions.md#tests-identity
[tests-in-place]: ../../instructions/testing-guidelines.instructions.md#tests-in-place
[tests-lookup]: ../../instructions/testing-guidelines.instructions.md#tests-lookup
[tests-migrations]: ../../instructions/testing-guidelines.instructions.md#tests-migrations
[tests-precheck]: ../../instructions/testing-guidelines.instructions.md#tests-precheck
[tests-refresh]: ../../instructions/testing-guidelines.instructions.md#tests-refresh
[tests-replacement]: ../../instructions/testing-guidelines.instructions.md#tests-replacement
[tests-requires-import]: ../../instructions/testing-guidelines.instructions.md#tests-requires-import
[tests-rolling]: ../../instructions/testing-guidelines.instructions.md#tests-rolling
[tests-round-trip]: ../../instructions/testing-guidelines.instructions.md#tests-round-trip
[tests-runners]: ../../instructions/testing-guidelines.instructions.md#tests-runners
[tests-scenarios]: ../../instructions/testing-guidelines.instructions.md#tests-scenarios
[tests-sequential]: ../../instructions/testing-guidelines.instructions.md#tests-sequential
[tests-unit]: ../../instructions/testing-guidelines.instructions.md#tests-unit
[tests-update]: ../../instructions/testing-guidelines.instructions.md#tests-update
[tests-write-only]: ../../instructions/testing-guidelines.instructions.md#tests-write-only

<!-- External Sources and Examples -->

[action-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/actions/virtual_machine_power/action_test.go

<!-- ACCEPTANCE-TESTING-SKILL-EOF -->
