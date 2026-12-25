---
applyTo: "internal/**/*_test.go"
description: Route unit and acceptance testing to the shared testing contract and acceptance work to its skill.
---

# AI skill routing (tests)

For unit and acceptance tests under `internal/**/*_test.go`, consult and follow the shared testing contract:

- `.github/instructions/testing-compliance-contract.instructions.md`

For unit-test decisions, use `TEST-WF-006` and `TEST-PATTERN-005`. For acceptance tests, also follow `.github/skills/acceptance-testing/SKILL.md` even if the user does not explicitly request it. The contract owns the rules; the skill applies them.

## Verification marker (assistant response only)

During `/aztf-migrate`, return test evidence and limitations to `resource-migration` without a separate footer. Otherwise, only when the acceptance-testing skill is used, the assistant's final response must include this line:

Skill used: acceptance-testing

Rules:
- Do not write this marker into repository files.
- Do not emit the marker in intermediate/progress updates; only in the final response.
