---
applyTo: "website/docs/**/*.html.markdown,internal/provider/function/*/documentation/examples/*.tf"
description: Select one AzureRM documentation writer per edit target and report the skills used once.
---

# AI skill routing (documentation)

For edits, use the first matching route for each authorized target, even without an explicit skill request:

- `website/docs/functions/*.html.markdown` or `internal/provider/function/*/documentation/examples/*.tf`: read [`.github/skills/function-docs-writer/SKILL.md`](../skills/function-docs-writer/SKILL.md) to EOF and verify `FUNCTION-DOCS-WRITER-SKILL-EOF`.
- All other `website/docs/**/*.html.markdown` files: read [`.github/skills/docs-writer/SKILL.md`](../skills/docs-writer/SKILL.md) to EOF and verify `DOCS-WRITER-SKILL-EOF`.

Complete every selected writer's preflight before editing. Follow each writer only for its own targets. A supporting block or call can require additional guidance, not another writer. Reading a file for evidence, planning a handoff or reviewing documentation is not an edit.

<a name="docs-verification"></a>

## Verification (assistant response only)

During [`/aztf-migrate`](../skills/aztf-migrate/SKILL.md), return results or preflight failure to [`resource-migration`](../skills/resource-migration/SKILL.md) without a separate footer. Otherwise, if a required preflight fails, stop and return only the failing writer's exact failure block from the [docs-writer preflight] or [function-docs-writer preflight].

After successful preflight, end the final response with one consolidated footer. Include one `Skill used: <name>` line per skill actually used, in first-use order. Insert `Preflight complete: yes` once immediately before the first writer line. Preserve earlier implementation markers. Do not count preflight reads, repeat a writer for multiple files, or add writer markers to reviews. Never put the footer in files or progress messages.

<!-- Cross-Document Section Anchors -->

[docs-writer preflight]: ../skills/docs-writer/SKILL.md#docs-writer-preflight
[function-docs-writer preflight]: ../skills/function-docs-writer/SKILL.md#function-docs-writer-preflight
