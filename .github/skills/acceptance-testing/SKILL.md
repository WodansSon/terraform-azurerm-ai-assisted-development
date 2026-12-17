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
- Trace [cleanup ownership](../../instructions/testing-guidelines.instructions.md#azure-test-cleanup-issues) under `TEST-PATTERN-016`.

## Execution workflow

Under `TEST-RUN-001`, find the requested `TestAcc` declaration in the checkout. Use its `_test.go` file's directory relative to the provider root for `{{TEST_PACKAGE}}` and the full function name for `{{TEST_NAME}}`. Check the checkout's `GNUmakefile` and `contributing/topics/running-the-tests.md` before using these Bash examples.

**One test in one package.** For a split resource, the directory might be `internal/services/{{SERVICE_NAME}}/resources/{{RESOURCE_SLUG}}`. Use the service directory itself only if it contains the test. Go does not search child packages automatically.

```bash
make testacc TEST='./{{TEST_PACKAGE}}' TESTARGS='-run=^{{TEST_NAME}}$' TESTTIMEOUT='60m'
```

For example, `^TestAccExample_basic$` selects `TestAccExample_basic` but not `TestAccExample_basic_withTags`. Use the actual declaration, not the configuration helper name.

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

- For next-major transitions, compare the ordinary and compatibility configurations in both modes under `TEST-PATTERN-014`. Distinguish a renamed property from removal of the resource itself.

- Apply `TEST-PATTERN-016` when writing tests. Identify what Terraform tracks, what the runner verifies and who removes anything created outside state. Check why an explicit destroy step or verification opt-out is needed before copying it from a sibling.

- Apply `TEST-WF-002A` to [resource-specific prerequisites](../../instructions/security-compliance.instructions.md#secure-environment-variable-handling):
   - If a test depends on optional shared infrastructure or environment variables beyond the global Azure auth and location checks, add a receiver method named `preCheck(t *testing.T)` on the test helper struct and call it near the start of each affected `TestAcc...`.
   - Prefer `t.Skip(...)` or `t.Skipf(...)` when those optional prerequisites are absent.
   - Keep the helper near the tests that call it, commonly before the `Exists` or `Destroy` helpers.

- New-resource list coverage:
   - When a new resource includes a list resource, plan dedicated list query tests in the [parent resource's layout](../../instructions/implementation-guide.instructions.md#typed-resource-structure-pattern).
   - Use Terraform 1.14 query tests for the list resource and provision multiple resources so the list query path is meaningfully exercised.
   - Only omit list-resource acceptance coverage when the resource is using a maintainer-reviewed upstream exception path such as `allow-without-list` or `list-not-supported`.

- Ephemeral-resource coverage:
   - Follow `EphemeralResources()` to the implementation and apply `TEST-WF-004` there for test placement, address, Terraform version, factories and output checks.

- Action coverage:
   - Follow the `Actions()` factory to the Action package. Use `TEST-EVID-001` to select an invocation pattern and version gate, such as the provider's [Terraform 1.14 Action tests](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/actions/virtual_machine_power/action_test.go).

- Provider-defined function coverage: use `TEST-WF-005` and `TEST-WF-006` for framework unit tests and the in-file rationale, not a managed-resource acceptance scenario.

- Trace the generated configuration for the [basic resource test](../../instructions/testing-guidelines.instructions.md#basic-resource-test) against the schema and verified service constraints under `TEST-PATTERN-001`. Separate optional coverage under `TEST-PATTERN-003` and `TEST-WF-002`. Check the [existence helper](../../instructions/testing-guidelines.instructions.md#resource-existence-checks) against the checkout's `types.TestResource` interface and the service's lookup method.

- For managed resources, trace each apply and its following step under `TEST-PATTERN-002`:
   - Inspect helpers before adding [existence and import checks](../../instructions/testing-guidelines.instructions.md#import-round-trips-and-expected-values). Distinguish a duplicate-create test from an import round trip.
   - For an [update and removal](../../instructions/testing-guidelines.instructions.md#resource-update-test), compare the generated configurations and trace removal alone through the plan, any write, and Read before selecting field assertions.
   - For [replacement checks](../../instructions/testing-guidelines.instructions.md#replacement-checks), compare the configurations and verify the runner preserves the intended action check at the tested address.
   - Trace any ignore arguments through the checkout's import helper and vendored comparison. Check for unintended matches on neighboring keys.

- RequiresImport tests:
   - For resources, plan for `requiresImport` coverage by default using `data.RequiresImportErrorStep`.
   - Only omit it when the resource pattern gives a concrete reason that it is not applicable.

- Provider feature-flagged CRUD branch coverage:
   - When a provider features block setting changes create, update, delete, import, overwrite, or destroy semantics, consider whether the non-default branch needs one focused acceptance test.
   - If the branch requires a pre-existing remote object, prefer the existing harness pattern of applying prerequisite infrastructure first, then using `CheckWithClientForResource`, `CheckWithClientWithoutResource`, or `CheckWithClient`, as appropriate, to create or modify the remote object outside Terraform, then applying the feature-enabled Terraform configuration.
   - For callbacks that poll Azure operations, apply `TEST-PATTERN-012` from the testing contract. The [worked setup callback](../../instructions/testing-guidelines.instructions.md#provider-feature-flagged-crud-branch-coverage) shows the harness signature, service client accessor, and deadline-bearing context.
   - Prefer this direct Azure setup pattern over creating two Terraform-managed resources that intentionally target the same remote ID.
   - Keep the scenario narrow: prove the feature-enabled branch with one high-signal test unless sibling resources have materially different behavior.

- Trace the validator and existing coverage under `TEST-PATTERN-005`. Distinguish [isolated provider decisions](../../instructions/testing-guidelines.instructions.md#go-testing-patterns) from plan and lifecycle behavior. Apply `TEST-PATTERN-006` to `CustomizeDiff` scenarios.

- Keep fmt.Sprintf-based config helpers concise:
   - When a helper returns `fmt.Sprintf(...)`, pass one-use nested helper calls like `r.template(data)` or `r.basic(data)` directly into the format call instead of assigning a temporary local that is only forwarded once.
   - Keep a local only when the value is reused, transformed, or materially improves readability.

- Keep embedded Terraform formatting valid:
   - When editing Terraform heredocs in `*_test.go` files, use two spaces for configuration indentation and never tabs.
   - When editing Terraform heredocs in `*_test.go` files, consult the `Embedded Terraform Formatting` examples in `.github/instructions/testing-guidelines.instructions.md` and match the recommended pattern.

- For data source tests, select setup under `TEST-PATTERN-009`. Use `TEST-PATTERN-015` instead of the managed-resource check sequence. Trace the [lookup address and explicit assertions](../../instructions/testing-guidelines.instructions.md#data-source-lookup-and-state) to the data source's schema and Read, not the setup helper.

- Keep helper struct names canonical across all acceptance test variants:
   - In acceptance test files under `internal/services/**`, use one canonical helper struct name per Terraform resource or data source.
   - If a surface already has an established canonical helper type, preserve and reuse that same type across all related acceptance tests and generated identity tests.
   - For new surfaces without an established canonical helper type, prefer `ToCamel(x)Resource` for resources and `ToCamel(x)DataSource` for data sources.
   - When a new resource includes generated identity tests, verify the generated helper-name casing early with a narrow `go generate` run and keep the canonical helper type aligned across the main resource tests, list tests, data source setup references, and generated identity tests.
   - Keep that same helper type across all acceptance test variants for the same Terraform surface, including the main resource tests, list tests, identity-related tests, and any other helper-instantiating acceptance tests.
   - Generated identity tests under `*_identity_gen_test.go` should instantiate that same helper type directly.
   - Do not introduce separate `SomethingIdentityResource` helpers, alternate helper names, alias types, or wrapper structs just to satisfy a specific test variant.
   - Keep the naming stable across all acceptance tests and generated identity tests so `go generate` produces no diff and Generation Check stays green.

## Troubleshooting workflow

When a test fails:

- Read the error carefully and identify if it is:
   - auth/environment related
   - eventual consistency / polling
   - schema mismatch
   - cleanup/destroy

- Before proposing a rerun, report any cleanup uncertainty under `TEST-RUN-001`.

- If the failure is a state mismatch:
   - Check expand/flatten symmetry.
   - Confirm ForceNew vs Update behavior.
   - Confirm PATCH behavior (omitted vs explicitly disabled fields).

- For cleanup failures, locate the failing operation under `TEST-RUN-001`. Check state retrieval, destroy and absence verification separately. Report any potentially remaining test objects and the evidence needed to confirm their status.
- Apply `TEST-PATTERN-016` before suggesting an override. Trace the effective setting through the provider and the service's Delete path rather than prescribing a cleanup flag from the warning alone.

## Output expectation

Produce focused tests for the requested surface under `TEST-WF-*`. For a new managed resource, account for each applicable lifecycle scenario and explain any omission. Do not add managed-resource import or update steps to a lookup, query, ephemeral operation, Action or function.

<!-- ACCEPTANCE-TESTING-SKILL-EOF -->
