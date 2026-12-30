<!--
When opening a PR, please follow these PR title prefix examples (use when applicable) to help maintainers and contributors triage changes quickly:

- [BREAKING CHANGE:] <short description>
- [ENHANCEMENT:] <short description>
- [BUG:] <short description>
- [DOCUMENTATION:] <short description>
- [CRASH:] <short description>
-->

## Community Note

<!-- Please leave this section as-is. -->
* Please vote on this PR by adding a 👍 reaction to help prioritize review.
* Please do not leave comments like "+1", "me too", or "any updates" as they add noise without helping prioritize.

## Description

<!-- Please include a description below with the reason for the PR, what it is doing, what it is trying to accomplish, and anything relevant for a reviewer to know.

If this is a breaking change, explain the user impact, why it is necessary, and provide explicit upgrade steps (include upgrade notes / changelog entry where appropriate). -->

## Summary

<!-- What does this change do? Keep it short and concrete. -->

## Type of Change

<!-- Check all that apply -->

- [ ] Bug fix
- [ ] Enhancement
- [ ] Documentation / examples
- [ ] Maintenance / chore (dependencies, CI, refactors)
- [ ] Breaking change

## Scope

<!-- Check all that apply -->

- [ ] Installer
- [ ] Bash
- [ ] PowerShell
- [ ] AI guidance (`.github/instructions/`, `.github/contracts/`, `.github/rules/`, `.github/companions/`)
- [ ] AI skills (`.github/skills/`)
- [ ] GitHub Actions

## Related Issue(s)

<!-- Use GitHub closing keywords where applicable: -->
<!-- Example: Fixes #1234, Closes #1234, or Resolves #1234 -->

## Testing / Validation

<!-- Describe what you ran and/or how you validated this change. If you could not test, explain why. -->

- [ ] Validated behavior locally (details below)

**Details:**

## Changelog

<!-- Run `pwsh -File ./tools/LoggyPad.ps1 -Interactive` from the repository root.
If you created `.changelog/0.json`, rename it to `.changelog/<PR number>.json` after opening the PR and commit the rename. -->

- [ ] Included a [LoggyPad entry](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/blob/main/CONTRIBUTING.md#toolkit-changelog) in `.changelog/<PR number>.json` for user-visible changes, or explained why no release note is needed

## AI Assistance Disclosure
<!--
IMPORTANT!

If you are using any kind of AI/LLM assistance to contribute to the tooling, this must be disclosed in the pull request.
If this is the case, please check the box below, and include the extent to which AI was used. (e.g. documentation only, code generation, etc.)
If responses to this pull request are/will be generated using AI, disclose this as well.
-->

- [ ] AI assisted - this contribution was made by, or with the assistance of, AI/LLMs

**Extent of AI usage (optional but helpful):**

## Checklist

- [ ] Followed [CONTRIBUTING.md](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/blob/main/CONTRIBUTING.md)
- [ ] Used a meaningful PR title
- [ ] Updated docs/examples where needed
- [ ] Applied appropriate labels (examples: `breaking-change`, `ai-assisted`, `ai-assisted-review`, `ai-prompts`, `ai-instructions`, `ai-skills`, `bash`, `powershell`, `waiting-response`, `blocked`, `dependencies`, `github-actions`)

> [!NOTE]
> If this PR changes meaningfully during the course of review please update the title and description as required.
