---
name: docs-review-presentation
description: Render the frozen standalone aztf-code-review-docs audit. Use only when routed by that auditor, never for local or committed reviews.
user-invocable: false
---

# Documentation review presentation

Read this skill to EOF and verify `DOCS-REVIEW-PRESENTATION-SKILL-EOF` as the final marker.
Read `.github/instructions/docs-review-presentation-compliance-contract.instructions.md` to EOF and verify `DOCS-REVIEW-PRESENTATION-CONTRACT-EOF`.
Read `.github/instructions/docs-review-presentation-input.schema.json` to EOF. Reuse complete verified reads from this invocation.

## Render the frozen audit

- Accept only the auditor's frozen payload under [DOCS-PRESENT-001]. If a read, marker or validation fails, stop and signal failure to the auditor without emitting any review text.
- Expand the template under [DOCS-PRESENT-002]. Preserve the supplied order when rendering each Issue and its corresponding fix under [DOCS-PRESENT-003].
- Assemble all nine sections before returning any text. Expand the ending from the frozen Issue count under [DOCS-PRESENT-004]. Check the final line, spacing and question count against that branch. If the ending is incomplete, correct it before returning the report, not in a follow-up message.
- Return the complete report once to the auditor. Do not collect evidence, change findings, infer a verdict, apply edits or append a skill footer.

<!-- Contract Rule References -->

[DOCS-PRESENT-001]: ../../instructions/docs-review-presentation-compliance-contract.instructions.md#docs-present-001
[DOCS-PRESENT-002]: ../../instructions/docs-review-presentation-compliance-contract.instructions.md#docs-present-002
[DOCS-PRESENT-003]: ../../instructions/docs-review-presentation-compliance-contract.instructions.md#docs-present-003
[DOCS-PRESENT-004]: ../../instructions/docs-review-presentation-compliance-contract.instructions.md#docs-present-004

<!-- DOCS-REVIEW-PRESENTATION-SKILL-EOF -->
