---
name: resource-migration
description: "Execute an AzureRM managed resource migration only on a handoff from /aztf-migrate. Return verified comparisons and outstanding work to the caller."
user-invocable: false
---

# Managed resource migration executor

Accept only the target and scope routed by an explicit `/aztf-migrate` invocation in the AzureRM provider checkout. Reject direct invocation, including requests to review a migration. Do not initiate work from a file match.

## Preflight

- Read this skill to EOF and verify `RESOURCE-MIGRATION-SKILL-EOF` as the final marker.
- Read `.github/instructions/resource-migration-compliance-contract.instructions.md` to EOF and verify `RESOURCE-MIGRATION-CONTRACT-EOF`.
- Read `.github/instructions/implementation-compliance-contract.instructions.md` to EOF and verify `IMPLEMENTATION-CONTRACT-EOF`.
- Read `.github/instructions/testing-compliance-contract.instructions.md` to EOF and verify `TESTING-CONTRACT-EOF`.
- Read each selected companion to EOF and verify its final marker. Always select:
  - `.github/instructions/resource-migration.instructions.md` (`RESOURCE-MIGRATION-EOF`)
  - `.github/instructions/migration-guide.instructions.md` (`MIGRATION-GUIDE-EOF`)
  - `.github/instructions/implementation-guide.instructions.md` (`IMPLEMENTATION-GUIDE-EOF`)
- Select additional companions only for affected behavior. Reuse verified reads from this invocation only. Stop and return the missing path or incorrect marker to the caller on any preflight failure.

## Before editing

- **Identify and classify** under [MIG-WF-001]. Resolve effective service registration, not the active file. Record the source and destination under [IMPL-WF-001B]. Return early for an unsupported, ambiguous or already migrated target.
- **Read-only classification:** return the target, evidence and selected mode or stop reason to the entry point. Do not edit files, generate code, run tests or start baseline until `/aztf-migrate` explicitly resumes this supported migration under [MIG-WF-001].

## Prepare the migration

- Read `.github/instructions/migration-presentation-compliance-contract.instructions.md` to EOF and verify `MIGRATION-PRESENTATION-CONTRACT-EOF`.
- Read `.github/instructions/migration-presentation-input.schema.json` to EOF. Stop before baseline and report a failed read or marker mismatch to the caller.
- **Baseline and inventory** under [MIG-WF-002]. Record the starting revision and relevant worktree changes. Trace the original implementation and its callers, including consumers of code the migration may supersede. In both modes, follow each Azure operation to its configured client under [IMPL-WF-006A]. Keep a working comparison for each applicable outcome: input, original path and result, dependent callers, destination and check. Capture original evidence before moving files.
- Record List and Resource Identity support, including enumeration evidence if no List exists.
- **Map** under [MIG-WF-003]. For a conversion, trace the checkout's typed wrapper and optional interfaces. For a typed move, follow the existing receiver across files. Resolve shared helper imports, registration and generation owners under [IMPL-WF-001D]. Record which dependencies to retain or remove and why. Establish test selection under [IMPL-TEST-002]. Resolve any gaps or required approvals before editing.
- For each Azure client, record the replacement or reason to retain it under [MIG-WF-003]. Include the original and destination request paths and state writes under [IMPL-SCHEMA-006B] in the comparison.

## Execute and return

- Select specialists from the authorized map before editing. Complete each selected preflight. Keep ownership of the migration and collect their results and limitations without separate reports. Return preflight status and the names of specialists actually used in first-use order to `/aztf-migrate` for its verification footer, separately from the frozen report. A file match does not start ordinary implementation or expand scope.
  - For acceptance test work, read `.github/skills/acceptance-testing/SKILL.md` to EOF and verify `ACCEPTANCE-TESTING-SKILL-EOF`.
  - For unit test work, read `.github/skills/unit-testing/SKILL.md` to EOF and verify `UNIT-TESTING-SKILL-EOF`.
  - For authorized reference page edits, read `.github/skills/docs-writer/SKILL.md` to EOF and verify `DOCS-WRITER-SKILL-EOF`.
  - Only for an authorized legacy polling replacement, read `.github/skills/custom-poller-migration/SKILL.md` to EOF and verify `CUSTOM-POLLER-MIGRATION-SKILL-EOF`. Moving an existing wait does not request a replacement.
- **Implement** the authorized map under [MIG-WF-003]. Update the implementation, registrations and affected callers together. If a prerequisite fails or work must stop after baseline starts, stop implementation and proceed to Report with the reason, actual changes and outstanding checks.
- **Validate** under [MIG-WF-004]. Compare the final worktree with the baseline, including generated and untracked files. Reopen each affected registration, follow it to the actual destination and check for stale references. Compare List and Resource Identity with the original. Record the behavior and evidence for each comparison. Check execution permission and the actual package and test selection under [TEST-RUN-001] before running or rerunning acceptance tests.
  - Check the actual destination declarations under [IMPL-WF-001E]. Follow `ModelObject()` to the root and nested types and verify their files and order. Correct misplaced declarations before reporting, even when compilation passes.
- **Report** under [MIG-WF-005]. For work that reached baseline, including stopped or partial migrations, prepare the actual changes, file groups and analysis under [MIG-PRESENT-001]. Retain complete comparisons and checks separately from the visible exceptions.
- Supply the final technical results under [MIG-PRESENT-003], capability states under [MIG-PRESENT-004] and evidence-backed cards under [MIG-PRESENT-005]. Distinguish possible compatibility risks from confirmed regressions. Include the migrated and suggested code together when a specific correction is supported.
- Freeze recommendations, outcome, outstanding actions and conclusion under [MIG-PRESENT-006]. Validate the complete handoff and return it to the entry point. Do not invoke a review, render a report or add a footer.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006B]: ../../instructions/implementation-compliance-contract.instructions.md#impl-schema-006b
[IMPL-TEST-002]: ../../instructions/implementation-compliance-contract.instructions.md#impl-test-002
[IMPL-WF-001B]: ../../instructions/implementation-compliance-contract.instructions.md#impl-wf-001b
[IMPL-WF-001D]: ../../instructions/implementation-compliance-contract.instructions.md#impl-wf-001d
[IMPL-WF-001E]: ../../instructions/implementation-compliance-contract.instructions.md#impl-wf-001e
[IMPL-WF-006A]: ../../instructions/implementation-compliance-contract.instructions.md#impl-wf-006a
[MIG-PRESENT-001]: ../../instructions/migration-presentation-compliance-contract.instructions.md#mig-present-001
[MIG-PRESENT-003]: ../../instructions/migration-presentation-compliance-contract.instructions.md#mig-present-003
[MIG-PRESENT-004]: ../../instructions/migration-presentation-compliance-contract.instructions.md#mig-present-004
[MIG-PRESENT-005]: ../../instructions/migration-presentation-compliance-contract.instructions.md#mig-present-005
[MIG-PRESENT-006]: ../../instructions/migration-presentation-compliance-contract.instructions.md#mig-present-006
[MIG-WF-001]: ../../instructions/resource-migration-compliance-contract.instructions.md#mig-wf-001
[MIG-WF-002]: ../../instructions/resource-migration-compliance-contract.instructions.md#mig-wf-002
[MIG-WF-003]: ../../instructions/resource-migration-compliance-contract.instructions.md#mig-wf-003
[MIG-WF-004]: ../../instructions/resource-migration-compliance-contract.instructions.md#mig-wf-004
[MIG-WF-005]: ../../instructions/resource-migration-compliance-contract.instructions.md#mig-wf-005
[TEST-RUN-001]: ../../instructions/testing-compliance-contract.instructions.md#test-run-001

<!-- RESOURCE-MIGRATION-SKILL-EOF -->
