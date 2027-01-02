# Resource Migration Compliance Contract

## Consumers

- Consumer: `.github/skills/resource-migration/SKILL.md`
  - Role: Execute an explicitly requested managed resource migration
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- The developer's explicit [`/aztf-migrate`](../skills/aztf-migrate/SKILL.md) request identifies the target. The checkout and its applicable instructions determine what is available and authorized.
- This contract owns the migration procedure. The [implementation contract](./implementation.md) owns the resulting code and the [testing contract](./testing.md) owns coverage and test execution.

Conflict resolution:

- Apply the shared rules to the target revision. If the prescribed destination cannot meet them within scope, stop and identify the conflict. Do not substitute a legacy destination or silently change public behavior.
- `MIG-*` rules are toolkit safeguards for authoring, not HashiCorp contributor requirements. Neither ordinary implementation nor local or committed review requires this procedure or its report. Review the resulting change under the applicable shared rules.

## Detailed companion guidance

Read each selected companion to EOF and verify its final marker before use.

- `.github/companions/resource-migration/resource-migration.md` illustrates each mode. This contract takes precedence over the examples.

## Rule IDs

[MIG-WF-*][mig-wf-rules] governs Identify, Classify, Baseline, Inventory, Map, Implement, Validate and Report, in that order. A stop ends work on the migration, not the obligation to report the reason and any partial changes.

## Evidence hierarchy

- Use the actual starting worktree, including local changes, and the edited checkout. Trace the same inputs through registrations, provider code, helpers, generated clients and SDK wrappers. Record revision, paths and symbols so the comparison survives a move.
- A check establishes only what ran against that version. Distinguish observations from static conclusions. Tests and documentation can expose intent or discrepancies. Siblings, file names and examples cannot supply missing target behavior.

Read this entire index. Consider every entry for the current phase, including required work not visible in the diff. If unsure, read the rule to decide. Recheck selection as evidence changes. Follow applicable dependencies, not every navigation link. A grouped file is one read; apply each rule under its own conditions.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment) before use. Reuse verified reads within this run. Recover truncated sections or use the calling workflow's preflight stop if verification fails, including for later selections.

Start with [MIG-WF-001] only for classification. When the entry point authorizes execution, load the remaining rules before baseline. Baseline and reporting share a file: preserve the reporting obligation on every path that reaches baseline, including a stop before validation.

<a name="mig-wf-rules"></a>

## Migration decisions

- [MIG-WF-001] - Identify the registered target and classify the request
- [MIG-WF-002] - Establish the baseline and inventory dependencies before editing
- [MIG-WF-003] - Map each behavior, then implement only the authorized migration
- [MIG-WF-004] - Validate the result against the baseline
- [MIG-WF-005] - Freeze the evidence for reporting

<!-- Contract Rule References -->

[MIG-WF-001]: ../rules/resource-migration/MIG-WF-001.md#mig-wf-001
[MIG-WF-002]: ../rules/resource-migration/MIG-WF-EVIDENCE.md#mig-wf-002
[MIG-WF-003]: ../rules/resource-migration/MIG-WF-003.md#mig-wf-003
[MIG-WF-004]: ../rules/resource-migration/MIG-WF-004.md#mig-wf-004
[MIG-WF-005]: ../rules/resource-migration/MIG-WF-EVIDENCE.md#mig-wf-005

<!-- Internal Section Anchors -->

[mig-wf-rules]: #mig-wf-rules

<!-- RESOURCE-MIGRATION-CONTRACT-EOF -->
