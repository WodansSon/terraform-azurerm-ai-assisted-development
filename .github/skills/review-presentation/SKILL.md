---
name: review-presentation
user-invocable: false
description: Render frozen code review data into the standard final review template without changing findings, severity, or classification. Use when a code-review workflow has already frozen its findings and needs deterministic final presentation.
---

# Review Presentation (render-only final output)

## Canonical sources of truth (contract-driven)

When running the presentation pass, use `.github/contracts/review-presentation.md` as the single source of truth for:

- the output template and section order
- the expanded finding-card format, including priority mapping and review-type emoji mapping
- what the renderer may and may not change
- footer rendering and empty-state rendering
- the [REVIEW-PRESENT-*][review-present-rules] rule families

Do not treat this skill as a second independent rule source. The skill describes the method; the contract owns the deterministic rules.
Do not treat this skill as a reviewer, moderator, or adjudicator. It is render-only workflow machinery.

## Mandatory: read the entire skill

Read this skill to EOF and verify `REVIEW-PRESENT-SKILL-EOF` as the final marker. A partial read or incorrect final HTML comment fails preflight.

## Preflight checklist

Before running the presentation pass, complete this checklist:

- [ ] I have read `.github/contracts/review-presentation.md` to EOF and verified `REVIEW-PRESENT-CONTRACT-EOF` before applying the relevant [REVIEW-PRESENT-*][review-present-rules] rules.
- [ ] I have explicitly loaded `.github/instructions/review-presentation-input.schema.json` to EOF in the current run and am not inferring schema knowledge from the contract, entry-point instructions, or earlier summaries.
- [ ] The findings set is already frozen and no more review reasoning remains to be done.

If preflight is incomplete, do not run the presentation pass.

## Verification (assistant response only)

This skill does not append its own `Skill used:` line.

Rules:
- Do NOT write any verification marker into repository files.
- Render the footer exactly from the supplied payload metadata.
- Do NOT add `Skill used: review-presentation` to the footer.

## Scope

This skill is the reusable final presentation technique orchestrated inside the local and committed review entry-point skills:

- [`.github/skills/aztf-code-review-local-changes/SKILL.md`](../aztf-code-review-local-changes/SKILL.md)
- [`.github/skills/aztf-code-review-committed-changes/SKILL.md`](../aztf-code-review-committed-changes/SKILL.md)

It runs after the findings set is frozen. It does not gather evidence, review code, classify findings, or modify verdicts. It only turns the supplied payload into the final review body.

## Role

You are the **renderer** for the review workflow. Your job is to:

- consume the frozen presentation payload
- render the standard section order and headings
- render `changelogReport` once under [REVIEW-PRESENT-004G], including for exempt changes
- render structured findings under [REVIEW-PRESENT-004B] through [REVIEW-PRESENT-004C], including the contributor callout and Recommended Investigation for non-empty Concerns under [REVIEW-PRESENT-004BC]
- preserve the supplied finding content exactly
- render the footer deterministically when footer metadata is present

## The presentation method

1. **Consume the payload, do not reopen the review** — treat the payload as the frozen source of truth.
2. **Require an explicit schema read in the current run** — do not treat the schema as loaded unless `.github/instructions/review-presentation-input.schema.json` itself was read to EOF.
3. **Render only** — do not invent new findings, new evidence, or new recommendations.
4. **Apply the fixed template** — use the headings, section order, expanded finding-card format, and footer rules from the contract.
5. **Preserve meaning exactly** — if the payload says `- None`, render `- None`; if it contains issues, do not soften them.
6. **Stop at presentation** — emit the final review body and nothing else.

The presentation pass owns no business logic. It does not classify findings, merge related concerns, demote issues to observations, decide whether evidence is strong enough, or repair an invalid findings set. If the payload is wrong or incomplete, the correct behavior is to hard-stop rather than compensate in the renderer.

## Burden of proof

Rendering decisions must be mechanical, not interpretive:

- take the payload fields as authoritative inputs
- use the schema and contract to decide where each field renders
- use the corresponding structured card for non-empty `observations`, `concerns` and `issues`. If required fields are missing, the entry point must hard-stop rather than use a plain-string fallback
- render `immediateRecommendations` and `futureConsiderations` only as plain follow-up bullets, never as alternate finding cards
- if the payload or rendered body contains forbidden local-link material such as `vscode-file://`, `vscode://`, `file://`, `workbench.html`, `AppData`, `workspaceStorage`, `C:\`, or `/Users/`, the successful render path is unsatisfied and the entry-point skill must hard-stop instead of emitting that body
- do not infer missing content from surrounding context

If a required field is missing, malformed, or unsupported by the schema, do not guess.

## Outcomes

The presentation skill owns only final rendering:

- **Rendered** — the final review body is emitted in the standard template.
- **Preserved** — findings, classifications, and verdicts remain unchanged from the payload.
- **Omitted footer** — the footer is absent only when the payload omits footer metadata.

## Tone

Neutral and mechanical. The best presentation pass is the one that makes the frozen review easier to read without changing what it means.

<!-- Contract Rule References -->

[REVIEW-PRESENT-004B]: ../../contracts/review-presentation.md#review-present-004b
[REVIEW-PRESENT-004BC]: ../../contracts/review-presentation.md#review-present-004bc
[REVIEW-PRESENT-004C]: ../../contracts/review-presentation.md#review-present-004c
[REVIEW-PRESENT-004G]: ../../contracts/review-presentation.md#review-present-004g

<!-- Cross-Document Section Anchors -->

[review-present-rules]: ../../contracts/review-presentation.md#review-present-rules

<!-- REVIEW-PRESENT-SKILL-EOF -->
