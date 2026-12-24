---
applyTo: "website/docs/**/*.html.markdown,internal/provider/function/*/documentation/examples/*.tf"
description: Route documentation work to the aztf-docs-writer Agent Skill and require a stable verification marker in assistant responses.
---

# AI skill routing (documentation)

When editing `website/docs/**/*.html.markdown` or function examples under `internal/provider/function/*/documentation/examples/*.tf`, you must consult and follow the aztf-docs-writer skill definition in:

- `.github/skills/aztf-docs-writer/SKILL.md`

This is required even without an explicit skill request. Follow the writer's procedure for the page type, including versioned upgrade guide entries for deprecations and breaking changes.

## Verification marker (assistant response only)

During `/aztf-migrate`, return the writer's results or preflight failure to `resource-migration` without a separate response. The following output rules apply outside that handoff.

For successful edits, include the aztf-docs-writer verification footer lines (in this exact order):

Preflight complete: yes
Skill used: aztf-docs-writer

If preflight fails, return only the exact failure text from the [aztf-docs-writer preflight][docs-writer preflight]. This routing instruction does not add a writer footer to reviews.

Rules:
- Do not write this marker into repository files.
- Do not emit the marker in intermediate/progress updates; only in the final response.

[docs-writer preflight]: ../skills/aztf-docs-writer/SKILL.md#docs-writer-preflight
