---
applyTo: "internal/**/*.go"
description: Keep explicit managed resource migrations with their executor and route other Go implementation work to aztf-resource-implementation.
---

# AI skill routing (resource implementation)

When editing or generating code under `internal/**/*.go`, always follow the shared implementation contract:

- `.github/instructions/implementation-compliance-contract.instructions.md`

During an explicit `/aztf-migrate` invocation, `resource-migration` remains the sole implementation workflow. Return specialist results to that executor. Do not start `aztf-resource-implementation` or append the markers below. A Go file match never starts a migration.

For all other Go edits, consult and follow this skill even without an explicit request:

- `.github/skills/aztf-resource-implementation/SKILL.md`

When the task specifically involves migrating or replacing legacy polling logic such as `pluginsdk.Retry()`, `pluginsdk.StateChangeConf`, or `WaitForStateContext()`, you must also consult and follow:

- `.github/skills/aztf-custom-poller-migration/SKILL.md`

## Verification marker (assistant response only)

For ordinary Go implementation, the assistant's final response must include this line:

Skill used: aztf-resource-implementation

If `.github/skills/aztf-custom-poller-migration/SKILL.md` was also used for a polling-migration task, the assistant's final response must also include:

Skill used: aztf-custom-poller-migration

Rules:
- Do not write this marker into repository files.
- Do not emit the marker in intermediate/progress updates; only in the final response.
