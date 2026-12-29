---
name: unit-testing
user-invocable: false
description: Decide whether AzureRM unit coverage is warranted, write focused Go or provider-defined function tests, and troubleshoot unit failures. Not for acceptance tests or code review.
---

# AzureRM unit testing

## Preflight

- Read this skill to EOF and verify `UNIT-TESTING-SKILL-EOF` as the final marker.
- Read `.github/instructions/testing-compliance-contract.instructions.md` to EOF and verify `TESTING-CONTRACT-EOF`.
- Read each selected companion to EOF and verify its final marker. Use the [unit examples][tests-unit] or [function example][tests-specialized] only for clarification.
- Reuse complete verified reads from this invocation. Recover any truncated sections. If a required read or marker cannot be verified, stop before editing and report the path.

## Decide and verify

- Apply [TEST-WF-006]. Consult the checkout's acceptance testing reference before adding tests. Trace the implementation, its callers, and existing coverage. Identify the provider decision and an input that would expose a regression. If the evidence is insufficient, report what is missing.
- For validation, follow the helper chain under [TEST-PATTERN-005]. If the proposed test only repeats SDK behavior, schema declarations, or existing coverage, explain why and leave the files unchanged. For complex provider logic, exercise the valid case and the failure boundary.
- For provider-defined functions, follow [TEST-WF-005] from registration and signature to the Terraform call and expected output. For provider settings, separate configuration checks from resource behavior under [TEST-PATTERN-011].
- For a failure, reproduce or trace the failing assertion before changing it. Do not change provider behavior or weaken the assertion to make a test pass. Follow nearby unit tests and explain the protected behavior in the test file for each new test.
- Verify the selected unit cases in their actual package when possible. Report failures, skips, unmatched tests, and checks not run. Identify distinct plan or lifecycle coverage separately. Use `acceptance-testing` only for in-scope acceptance work; a unit-test request never authorizes an Azure run under [TEST-RUN-001].

## Verification (assistant response only)

During `/aztf-migrate`, return evidence and limitations to `resource-migration` without a separate footer. Otherwise include this line once in the final consolidated footer, in first-use order, never in files or progress updates:

Skill used: unit-testing

<!-- Contract Rule References -->

[TEST-PATTERN-005]: ../../instructions/testing-compliance-contract.instructions.md#test-pattern-005
[TEST-PATTERN-011]: ../../instructions/testing-compliance-contract.instructions.md#test-pattern-011
[TEST-RUN-001]: ../../instructions/testing-compliance-contract.instructions.md#test-run-001
[TEST-WF-005]: ../../instructions/testing-compliance-contract.instructions.md#test-wf-005
[TEST-WF-006]: ../../instructions/testing-compliance-contract.instructions.md#test-wf-006

<!-- Cross-Document Section Anchors -->

[tests-specialized]: ../../instructions/testing-guidelines.instructions.md#tests-specialized
[tests-unit]: ../../instructions/testing-guidelines.instructions.md#tests-unit

<!-- UNIT-TESTING-SKILL-EOF -->
