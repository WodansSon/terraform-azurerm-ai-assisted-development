---
name: acceptance-testing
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

When (and only when) this skill is invoked, the assistant MUST append the following line to the end of the assistant's final response:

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

- Select the managed-resource lifecycle or data-source lookup coverage under `TEST-WF-002`. For specialized surfaces, follow the registered operation instead.

- Before copying a runner, follow the test through any helpers to provider startup. For [hand-built cases][tests-runners], apply `TEST-WF-007` against the checkout's `internal/acceptance` implementation. Compare scheduling, version gates, provider factories and checks before and after the change.

- For contention, identify the shared limit and trace all competing callers under `TEST-WF-008`. Follow the suite registration through each runner, including generated cases. Check for independent top-level tests and other packages competing outside the suite.

- Before adding ordinary assertions, distinguish [rolling comparisons][tests-rolling] under `TEST-PATTERN-018` from [pinned migrations][tests-migrations] under `TEST-PATTERN-013`. Trace the selected release, generated configuration and checks at each step. For skips, identify which provider rejected which input.

- For [write-only arguments][tests-write-only], apply `TEST-PATTERN-017`. Compare the configured source and version on consecutive applies, including what the last helper actually restores. Check refresh and import separately.

- For next-major transitions, compare the ordinary and compatibility configurations in both modes under `TEST-PATTERN-014`. Distinguish a renamed property from removal of the resource itself.

- Apply `TEST-PATTERN-016` when writing tests. Identify what Terraform tracks, what the runner verifies and who removes anything created outside state. Check why an explicit destroy step or verification opt-out is needed before copying it from a sibling.

- Apply `TEST-WF-002A` to [resource-specific prerequisites][security-environment]:
   - If a test depends on optional shared infrastructure or environment variables beyond the global Azure auth and location checks, add a receiver method named `preCheck(t *testing.T)` on the test helper struct and call it near the start of each affected `TestAcc...`.
   - Prefer `t.Skip(...)` or `t.Skipf(...)` when those optional prerequisites are absent.
   - Keep the helper near the tests that call it, commonly before the `Exists` or `Destroy` helpers.

- New-resource list coverage:
   - When a new resource includes a list resource, plan dedicated list query tests in the [parent resource's layout][impl-typed-resource].
   - Use Terraform 1.14 query tests for the list resource and provision multiple resources so the list query path is meaningfully exercised.
   - Only omit list-resource acceptance coverage when the resource is using a maintainer-reviewed upstream exception path such as `allow-without-list` or `list-not-supported`.

- Ephemeral-resource coverage:
   - Follow `EphemeralResources()` to the implementation and apply `TEST-WF-004` there for test placement, address, Terraform version, factories and output checks.

- Action coverage:
   - Follow the `Actions()` factory to the Action package. Use `TEST-EVID-001` to select an invocation pattern and version gate, such as the provider's [Terraform 1.14 Action tests][action-tests].

- Provider-defined function coverage: use `TEST-WF-005` and `TEST-WF-006` for framework unit tests and the in-file rationale, not a managed-resource acceptance scenario.

- Trace the generated configuration for the [basic resource test][tests-basic] against the schema and verified service constraints under `TEST-PATTERN-001`. Separate optional coverage under `TEST-PATTERN-003` and `TEST-WF-002`. Check the [existence helper][tests-existence] against the checkout's `types.TestResource` interface and the service's lookup method.

- For ordinary managed-resource lifecycle tests, trace each apply and its following step under `TEST-PATTERN-002`:
   - Inspect helpers before adding [existence and import checks][tests-round-trip]. Distinguish a duplicate-create test from an import round trip.
   - For an [update and removal][tests-update], compare the generated configurations and trace removal alone through the plan, any write, and Read before selecting field assertions.
   - For [replacement checks][tests-replacement], compare the configurations and verify the runner preserves the intended action check at the tested address.
   - Trace any ignore arguments through the checkout's import helper and vendored comparison. Check for unintended matches on neighboring keys.

- RequiresImport tests:
   - For resources, plan for `requiresImport` coverage by default using `data.RequiresImportErrorStep`.
   - Only omit it when the resource pattern gives a concrete reason that it is not applicable.

- Provider feature-flagged CRUD branch coverage:
   - When a provider features block setting changes create, update, delete, import, overwrite, or destroy semantics, consider whether the non-default branch needs one focused acceptance test.
   - If the branch requires a pre-existing remote object, prefer the existing harness pattern of applying prerequisite infrastructure first, then using `CheckWithClientForResource`, `CheckWithClientWithoutResource`, or `CheckWithClient`, as appropriate, to create or modify the remote object outside Terraform, then applying the feature-enabled Terraform configuration.
   - For callbacks that poll Azure operations, apply `TEST-PATTERN-012` from the testing contract. The [worked setup callback][tests-feature-flags] shows the harness signature, service client accessor, and deadline-bearing context.
   - Prefer this direct Azure setup pattern over creating two Terraform-managed resources that intentionally target the same remote ID.
   - Keep the scenario narrow: prove the feature-enabled branch with one high-signal test unless sibling resources have materially different behavior.

- Trace the validator and existing coverage under `TEST-PATTERN-005`. Distinguish [isolated provider decisions][tests-unit] from plan and lifecycle behavior. Apply `TEST-PATTERN-006` to `CustomizeDiff` scenarios.

- Keep fmt.Sprintf-based config helpers concise:
   - When a helper returns `fmt.Sprintf(...)`, pass one-use nested helper calls like `r.template(data)` or `r.basic(data)` directly into the format call instead of assigning a temporary local that is only forwarded once.
   - Keep a local only when the value is reused, transformed, or materially improves readability.

- Keep embedded Terraform formatting valid:
   - When editing Terraform heredocs in `*_test.go` files, use two spaces for configuration indentation and never tabs.
   - When editing Terraform heredocs in `*_test.go` files, consult the `Embedded Terraform Formatting` examples in `.github/instructions/testing-guidelines.instructions.md` and match the recommended pattern.

- For ordinary data source lookups, select setup under `TEST-PATTERN-009`. Use `TEST-PATTERN-015` instead of the managed-resource check sequence. Trace the [lookup address and explicit assertions][tests-lookup] to the data source's schema and Read, not the setup helper.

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

[impl-typed-resource]: ../../instructions/implementation-guide.instructions.md#impl-typed-resource
[security-environment]: ../../instructions/security-compliance.instructions.md#security-environment
[tests-basic]: ../../instructions/testing-guidelines.instructions.md#tests-basic
[tests-cleanup]: ../../instructions/testing-guidelines.instructions.md#tests-cleanup
[tests-existence]: ../../instructions/testing-guidelines.instructions.md#tests-existence
[tests-feature-flags]: ../../instructions/testing-guidelines.instructions.md#tests-feature-flags
[tests-identity]: ../../instructions/testing-guidelines.instructions.md#tests-identity
[tests-lookup]: ../../instructions/testing-guidelines.instructions.md#tests-lookup
[tests-migrations]: ../../instructions/testing-guidelines.instructions.md#tests-migrations
[tests-replacement]: ../../instructions/testing-guidelines.instructions.md#tests-replacement
[tests-rolling]: ../../instructions/testing-guidelines.instructions.md#tests-rolling
[tests-round-trip]: ../../instructions/testing-guidelines.instructions.md#tests-round-trip
[tests-runners]: ../../instructions/testing-guidelines.instructions.md#tests-runners
[tests-sequential]: ../../instructions/testing-guidelines.instructions.md#tests-sequential
[tests-unit]: ../../instructions/testing-guidelines.instructions.md#tests-unit
[tests-update]: ../../instructions/testing-guidelines.instructions.md#tests-update
[tests-write-only]: ../../instructions/testing-guidelines.instructions.md#tests-write-only

[action-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/actions/virtual_machine_power/action_test.go

<!-- ACCEPTANCE-TESTING-SKILL-EOF -->
