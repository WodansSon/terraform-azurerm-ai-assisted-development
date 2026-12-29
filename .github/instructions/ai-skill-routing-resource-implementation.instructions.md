---
applyTo: "internal/**/*.go"
description: Keep explicit managed resource migrations with their executor and route other Go implementation work to resource-implementation.
---

# AI skill routing (resource implementation)

For `internal/**/*_test.go` edits, follow the [test router](./ai-skill-routing-tests.instructions.md). Test-only work and reading Go files for evidence do not start an implementation workflow. For mixed edits, apply each route to its own targets.

When editing or generating non-test code under `internal/**/*.go`, follow the shared implementation contract:

- `.github/instructions/implementation-compliance-contract.instructions.md`

During an explicit `/aztf-migrate` invocation, `resource-migration` remains the sole implementation workflow. Return specialist results to that executor. Do not start `resource-implementation` or append the markers below. A Go file match never starts a migration.

For ordinary non-test Go edits, consult and follow this skill even without an explicit request:

- `.github/skills/resource-implementation/SKILL.md`

When the task specifically involves migrating or replacing legacy polling logic such as `pluginsdk.Retry()`, `pluginsdk.StateChangeConf`, or `WaitForStateContext()`, you must also consult and follow:

- `.github/skills/custom-poller-migration/SKILL.md`

## Verification marker (assistant response only)

For ordinary Go implementation, the assistant's final response must include this line:

Skill used: resource-implementation

If `.github/skills/custom-poller-migration/SKILL.md` was also used for a polling-migration task, the assistant's final response must also include:

Skill used: custom-poller-migration

Rules:
- Do not write this marker into repository files.
- Do not emit the marker in intermediate/progress updates; only in the final response.
