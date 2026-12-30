---
applyTo: "internal/**/*_test.go"
description: Route AzureRM unit and acceptance test work to the appropriate testing specialists.
---

# AI skill routing (tests)

For test work under `internal/**/*_test.go`, select by the behavior under test, not the filename. Reading tests for evidence or reviewing changes does not start authoring.

- For unit-test decisions, authoring, or repairs, including provider-defined functions, read [`.github/skills/unit-testing/SKILL.md`](../skills/unit-testing/SKILL.md) to EOF and verify `UNIT-TESTING-SKILL-EOF`.
- For acceptance test work, read [`.github/skills/acceptance-testing/SKILL.md`](../skills/acceptance-testing/SKILL.md) to EOF and verify `ACCEPTANCE-TESTING-SKILL-EOF`.

Use both only for mixed work. Complete each selected skill's preflight before editing, reusing verified reads from this invocation. Stop and report any failed read or marker check. During [`/aztf-migrate`](../skills/aztf-migrate/SKILL.md), [`resource-migration`](../skills/resource-migration/SKILL.md) retains ownership and collects the results.
