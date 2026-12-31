---
applyTo: "**"
description: Check AzureRM file headers for authorized edits not handled by a specialist.
---

# File headers

Only for edit targets without a specialist workflow, read [IMPL-CODE-003] to EOF and verify `IMPL-CODE-003-EOF` before editing. Apply it to each such target. Reuse a complete verified read from this run. If the read or marker cannot be verified, stop before editing and report the path.

Do not start another workflow for this check. Leave specialist edits and reviews to their own preflights. Opening files for evidence, planning and conversation do not trigger this check.

<!-- Contract Rule References -->

[IMPL-CODE-003]: ../rules/implementation/IMPL-CODE-003.md#impl-code-003
