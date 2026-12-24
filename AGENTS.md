# Maintainer Workspace Guardrails

This file is maintainer-only workspace guidance for this repository.

It must not be added to `installer/file-manifest.config` unless maintainers intentionally decide to ship it.

## Mandatory Guidance Loading

- In this toolkit source checkout only, read this file to EOF and verify `AGENTS-EOF` as the final marker. Never apply this check to a provider checkout's own `AGENTS.md`.
- Select only the toolkit guidance required for the task. Read each required contract, companion guide, and skill to EOF and verify its expected marker as an HTML comment on the last non-empty line. A search hit, excerpt, or marker alone is not a complete read.
- Stop if a required read or marker cannot be verified. Routing pointers and incidental links do not select every guide they mention.
- When adding or changing guidance, keep its marker, owning contract, consumer preflights, and [automated checks](tools/validate-contracts.ps1) aligned with the [alignment checklist](docs/AI_TOOLKIT_ALIGNMENT_CHECKLIST.md).

## Purpose

This repository builds a toolkit for AzureRM contributors and reviewers. The installer copies selected guidance into a provider checkout. We are maintaining that guidance here, not implementing the provider or reviewing the adjacent checkout unless explicitly asked. The provider's own maintainer instructions are separate.

Use these rules during ad hoc chat, diagnosis, and design discussion before any formal review workflow or code edit begins.

## What a Good AI Review Should Accomplish

**The toolkit should aim to match or exceed the quality of an experienced AzureRM reviewer and make the final human review easier.** The AI checks the implementation against applicable HashiCorp standards and explains how the change affects behavior. The human reviewer evaluates the findings, weighs trade-offs and exceptions, and makes the final approval decision.

The change set determines what the author is accountable for, not where the evidence ends. For example, an SDK update can redirect a request even when the caller looks correct. Compare the same inputs through both revisions, including unchanged callers, helpers and generated clients as needed. Tie findings to the change, not unrelated defects discovered along the way.

Judge review quality by how reliably it catches real problems and how easily a human can verify them, not by the number of findings. Show the evidence and consequence, distinguish proven defects from risks that need investigation, and say what could not be verified. False positives waste the reviewer's time; missed defects leave the reviewer to rediscover them.

## Toolkit Modernization and Behavioral Preservation

**Modernize the toolkit to follow current AzureRM provider standards while preserving its original, opinionated behavior. Modernization is not authorization to redesign the toolkit.**

During the v4 modernization, adapting to new SDKs and package layouts turned some established decisions into choices for the AI. That made generation and review less predictable. Use toolkit `v3.9.1` as the behavioral reference for this migration, not as a source of current AzureRM syntax. For the same supported inputs, an author should know what to implement and a reviewer should know what would violate the same rule.

- **Start from the original behavior.** Compare what the original guidance and examples told authors and reviewers to do with the proposed outcome for the same inputs. Preserve that decision unless the change has a specific justification. Distinguish HashiCorp requirements from toolkit choices and pre-existing problems from regressions.
- **Prescribe the decision.** State the condition, the required action and any narrowly defined exception. The AI identifies which condition applies; it does not choose among implementations the toolkit has already decided between. If evidence is missing, identify what is unknown rather than inventing a requirement or workaround.
- **Check the precedent.** A merged implementation can contain a defect or reflect a legacy convention. Check comparable constraints and recent additions, not just how often a pattern appears. For a toolkit safeguard, explain the technical reason and cite verified provider precedent where available. State when none was found. Do not present the safeguard as a HashiCorp requirement. Use the [upstream reconciliation procedure](docs/UPSTREAM_RECONCILIATION.md) when auditing a decision.
- **Respect developer ownership.** Validate the submitted implementation against its intended scope and applicable requirements. Do not infer missing functionality from a broader SDK or a different implementation. A difference alone does not warrant an investigation or a blocking finding. Conversely, working code does not excuse a proven violation of a mandatory rule.
- **Keep responsibilities separate.** Contracts own enforceable rules. Show each distinct prescribed implementation path with a concrete companion example or a link to an existing one. Skills perform their assigned tasks. Review skills share evidence without taking over one another's decisions. Remove conflicting guidance rather than adding another layer to reconcile it.
- **Keep the scope bounded.** Discuss material behavior changes one decision at a time and obtain maintainer approval before implementing them. Do not expand the agreed scope or introduce an architectural layer without demonstrating the need and obtaining approval.
- **Verify behavior, not just mechanics.** Compare what the toolkit generates with what local and committed reviews report for the same inputs. Include a compliant case, a violation and a case that could trigger a false positive. Distinguish observed workflow results from stored expectations and isolated experiments. Passing mechanical checks alone does not establish correct behavior.

### Skill Verification Footer

**The skill verification footer is mandatory toolkit behavior, not a presentation preference.**

- When adding or modifying a skill or workflow, verify that the final response ends with one consolidated footer. Include one `Skill used: <name>` line for each skill actually used, in execution order. Do not count skills read only for preflight.
- Never omit verification for brevity, aesthetics or presentation consistency. Preserve explicitly approved exceptions, including render-only presentation skills and exact pirate hard stops.
- Require a compelling technical justification and explicit maintainer approval before introducing any new exception.
- Keep the exact footer format and approved exceptions in the owning workflow guidance. Verify the footer's presence, accuracy and ordering in regression cases, including that repeated use does not duplicate a skill entry.

## Ad Hoc Triage Rules

- Treat surfaced PR, resource, or service issues as evidence, not as the target fix, unless the user explicitly asks for a one-off fix.
- Assume the first question is whether the problem is system-wide, flow-specific, or truly one-off.
- Treat `vscode-file://...AppData...workbench.html` links in pasted Copilot review output as a likely runtime/editor link-rewrite artifact first, not as automatic proof that the workflow payload itself emitted forbidden local paths.
- Before proposing contract or skill changes for pasted editor-local links, distinguish between runtime-rendered link rewriting and actual payload/body path generation defects.
- When evaluating generated PR-description output during live testing, assess factual support, surface and lifecycle attribution, scope completeness, and HashiCorp template and changelog compliance. Do not turn that evaluation into an independent code review, adjudicate implementation correctness, or reconstruct historical behavior beyond what is necessary to identify unsupported or misattributed draft claims.
- Do not convert diagnosis or wording discussion into code edits unless the user explicitly asks to make the change.
- Ask clarification and approval questions through natural conversational dialogue. Do not use multiple-choice questions or question widgets.
- Treat a terminal with an active command as exclusively owned by that execution until it completes. Never issue another command into the same terminal; use a separate terminal for concurrent diagnostics.
- Before proposing or making an edit, restate the shared invariant or architectural behavior that is actually being fixed.
- Prefer fixes that generalize across all applicable reviews, contracts, or skills instead of fixes that only help the surfaced example.
- If a proposed fix only helps the current PR, resource, service, or example, stop and call out that it is likely drift.
- Do not introduce real resource or service names into shared policy or skill instructions unless the behavior truly depends on that concrete example.
- Prefer removing duplicated meaning over adding more wording when the same behavior already has an authoritative owner.

## Ownership Discipline

- Repo-wide ad hoc collaboration behavior belongs in this file.
- Formal review workflow behavior belongs in the shared review contracts and the skills that apply them.
- Shipped runtime guidance belongs only in files intentionally included by `installer/file-manifest.config`.
- Repo-only maintainer workflow guidance must stay outside the shipped payload by default.
- Follow the [preferred model convention][preferred-model] in code and documentation. Never substitute a current preference for historical evidence or the model a user actually selected.

## Release Validation Safety

- Treat this repository as source-only during release validation.
- Never run `installer/install-copilot-setup.ps1 -Bootstrap` or `installer/install-copilot-setup.sh -bootstrap` as a release check. Bootstrap overwrites the persistent user-profile installer and belongs only to an explicitly requested contributor workflow.
- Stage release dry-run output in an external temporary directory, never inside this repository or the persistent user-profile installer.
- Use reserved version `0.0.1` for release dry runs and require successful checksum validation from both PowerShell and Bash-capable CI before release preparation.
- Verify the staged installer only through its standalone `-Version` command and require it to report `0.0.1`. Do not pass a repository target or install AI files during the dry run.
- Treat the active source checkout, persistent user-profile installer, and existing provider working copies as protected state. Do not change branches or write to any of them without explicit maintainer approval for that exact operation.

## Teams Release Announcements

- Build release announcements from the published version's changelog section and verified release URL. Do not invent features or use unreleased notes.
- Write the complete announcement to `docs/teams_release.md`, replacing the previous generated announcement. Use Markdown so the maintainer can copy the rendered preview into Teams.
- Treat `docs/teams_release.md` as local generated output. Ensure `/docs/teams_release.md` is present in this clone's `.git/info/exclude`; do not add the generated file or its exclusion to the shared `.gitignore`.
- Never stage or commit `docs/teams_release.md`.
- Write for toolkit users and AzureRM contributors. Include only user-facing review, documentation, implementation, testing, and skill behavior from the published changelog.
- Exclude maintainer-only workflows, repository validation, regression-harness mechanics, CI behavior, release validation, checksums, provenance, and publication mechanics.
- Open with `**Released:** \`vX.Y.Z\` of the Terraform AzureRM AI-Assisted Development toolkit`.
- Follow the lead with two or three narrative paragraphs that explain the release's primary themes, practical impact, and important secondary theme. Use the explanatory maintainer voice rather than a terse release checklist.
- Add `**Other highlights in** \`vX.Y.Z\`**:**` followed by four to six concise bullets covering distinct supporting changes.
- End with `Release: [https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/vX.Y.Z](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/vX.Y.Z)`.
- Prefer user and contributor outcomes over internal file, contract, skill, schema, or workflow implementation details.

## Edit Gate

Before editing AI-toolkit files for a surfaced issue, identify all of the following:

- whether the issue is system-wide, flow-specific, or one-off
- which file is the authoritative owner of the behavior
- which other files should only consume that behavior rather than redefine it

If those answers are not clear yet, continue diagnosis and do not patch.

[preferred-model]: CONTRIBUTING.md#preferred-model

<!-- AGENTS-EOF -->
