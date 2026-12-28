---
name: function-docs-writer
user-invocable: false
description: Write or repair AzureRM provider-defined function reference pages and standalone Terraform documentation examples. Check the registered signature, calls and results. Not for function calls on other pages or for audits.
---
# function-docs-writer (AzureRM Provider)

Use the [documentation router](../../instructions/ai-skill-routing-docs.instructions.md) for edit targets, including handoffs from `resource-implementation`. The shared contract selects guidance by content. The selected contracts own the rules; their companions illustrate them.

<a name="function-docs-writer-preflight"></a>

## Preflight checklist (hard stop)

Read this skill to EOF and verify `FUNCTION-DOCS-WRITER-SKILL-EOF` as the final marker. Complete these checks silently before editing, even for a single example:

- [ ] I have read `.github/instructions/documentation-shared-compliance-contract.instructions.md` to EOF and verified `DOCUMENTATION-SHARED-CONTRACT-EOF`. Select `.github/instructions/documentation-shared-guidelines.instructions.md` (`DOCUMENTATION-SHARED-GUIDELINES-EOF`).
- [ ] I have read `.github/instructions/function-documentation-compliance-contract.instructions.md` to EOF and verified `FUNCTION-DOCUMENTATION-CONTRACT-EOF`. Select `.github/instructions/function-documentation-guidelines.instructions.md` (`FUNCTION-DOCUMENTATION-GUIDELINES-EOF`).
- [ ] Only for supporting schema-backed objects, I have read `.github/instructions/documentation-compliance-contract.instructions.md` to EOF and verified `DOCS-CONTRACT-EOF`. Select `.github/instructions/documentation-guidelines.instructions.md` (`DOCUMENTATION-GUIDELINES-EOF`) in that case.
- [ ] I have read each selected companion to EOF and verified its final marker. Repeat selection before continuing if new evidence changes the checks required.

If a required read is partial, unavailable or has the wrong marker, stop without proposing or making edits. Return exactly these two lines and nothing else:

```text
Preflight complete: no (skill/contract file not fully loaded to EOF; load missing context, then retry the documentation request)
Skill used: function-docs-writer
```

## Resolve the function

- Follow `Functions()` through the factory to `Metadata`, `Definition` and `Run` under `DOCS-FUNC-001`. Establish the public name, checkout format, descriptions, ordered parameters and result. Check the [page and existing examples][docs-functions] even when the request names only one file.
- Compare each claim with its evidence under `DOCS-EVID-001`. Do not change Go behavior to fit stale prose. Edit only authorized files manually, without scaffolding or regeneration. Identify any proven correction outside scope separately.

## Write and verify

- For the page, compare YAML and introduction with the respective plain and Markdown descriptions under `DOCS-FUNC-002` and `DOCS-FUNC-003`. Preserve qualifications and caveats. Check note severity and placement, including `DOCS-NOTE-009`, and recheck prose lists under `DOCS-WORD-005`.
- Check heading and section order under `DOCS-FUNC-006`. Compare the signature, numbered arguments and result with the declaration under `DOCS-FUNC-005`. Remove replacement claims, not valid behavioral warnings. Check configuration and CLI fences under `DOCS-FMT-003`, `DOCS-EX-001` and `DOCS-EX-002`.
- For each page example and standalone `.tf` file independently, verify the qualified call, argument values, result and any referenced members under `DOCS-FUNC-004`. Preserve distinct valid scenarios and any heading directives in their source. Do not impose Markdown checks on Terraform files.
- Check dependencies under `DOCS-EX-004` and `DOCS-EX-017`. Verify supporting blocks and the arguments receiving function results under `DOCS-EVID-002`. This does not invoke another writer or impose resource page structure.
- Recheck the final edits against all applicable rules. Report each unresolved check with its rule ID and the missing evidence or scope limitation. Do not claim unrun checks passed or require a separate audit.

## Verification (assistant response only)

Follow [documentation verification][docs-verification]. For this writer alone, end with:

Preflight complete: yes
Skill used: function-docs-writer

<!-- Cross-Document Section Anchors -->

[docs-functions]: ../../instructions/function-documentation-guidelines.instructions.md#docs-functions
[docs-verification]: ../../instructions/ai-skill-routing-docs.instructions.md#docs-verification

<!-- FUNCTION-DOCS-WRITER-SKILL-EOF -->
