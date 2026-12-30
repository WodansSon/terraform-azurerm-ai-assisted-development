# Contributing to Terraform AzureRM AI-Assisted Development

Thank you for your interest in contributing! This is a community-maintained project.

## How to Contribute

1. **Report issues**: Found a bug or confusing behavior? Open an issue with details.
2. **Suggest improvements**: Have ideas for better prompts/instructions/skills? Share them.
3. **Submit pull requests**: Installer, docs, and workflow improvements are welcome.
4. **Share examples**: Add examples that help other contributors succeed.

## Contribution Guidelines

This repo is primarily:

- An installer (PowerShell + Bash) and file manifest
- A distribution mechanism for `.github/` content (instructions and skills)
- CI workflows validating markdown/scripts and release bundles

When in doubt, keep changes scoped and easy to review.

### What to change (common areas)

- **Installer**: [installer/](installer/) and [installer/modules/](installer/modules/)
- **AI guidance**: [Routers and schemas](.github/instructions/), [contracts](.github/contracts/), [rules](.github/rules/), and [companion guides](.github/companions/)
- **AI skills**: [.github/skills/](.github/skills/)
- **CI workflows**: [.github/workflows/](.github/workflows/)

<a name="preferred-model"></a>

### Preferred model

[ai-model.json](tools/config/ai-model.json) owns the preferred development model. In repository code, read `modelId` (the lowercase, hyphenated slug) and `reasoningEffort` separately. Do not hardcode either the model ID or its display name. This preference does not override the user's Copilot settings.

For rendered recommendations, copy the hidden `{{LLM}}` marker and its label from the source of the [README](README.md) or [bug report](.github/ISSUE_TEMPLATE/bug_report.yml). In Markdown the HTML comment follows the inline code label immediately. In YAML the comment follows the double-quoted `placeholder` value.

To change the recommendation, edit the configuration and run `pwsh -File ./tools/Sync-AIModel.ps1 -Update` from the repository root. Commit the resolved labels with the configuration. Without `-Update`, the command checks for drift without writing, as CI does. Published notes, regression evidence and actual model selections are not recommendations.

### Pull request expectations

- Use the PR template: [.github/pull_request_template.md](.github/pull_request_template.md)
- Prefer clear PR titles; use the repo’s title prefix conventions when applicable.
- Link related issues using closing keywords (for example `Fixes #1234`).
- For user-visible changes, include a [toolkit changelog entry][changelog-workflow].
- If AI/LLM assistance was used, disclose it in the PR.

<a name="changelog-workflow"></a>

### Toolkit changelog

Use [LoggyPad](tools/LoggyPad.ps1) with PowerShell 7.2 or newer in this repository only. It does not replace AzureRM's HCL changelog workflow. Leave [CHANGELOG.md](CHANGELOG.md) and its archives to [release preparation](.github/workflows/RELEASING.md).

**Guided entry:** From the repository root, run:

```powershell
pwsh -File ./tools/LoggyPad.ps1 -Interactive
```

Enter the PR number or press Enter to use `.changelog/0.json` before opening a PR. Choose a section, audience and capability by number. For `Notes`, choose a release note type instead. Describe the change in one line, check the destination and type `y` to save. Press Enter at a menu or the confirmation prompt to cancel without writing. Once GitHub assigns a number, rename the placeholder to `.changelog/<PR number>.json` and commit it on your branch.

**Non-interactive commands:** Use `-Types` to list the choices and `-Add` to supply them directly. Both modes support `-PR <number>` and append to the selected file.

```powershell
./tools/LoggyPad.ps1 -Types
./tools/LoggyPad.ps1 -Add -Section 'Bug Fixes' -Tag Review -Body 'Reviews respect the selected branch scope.'
./tools/LoggyPad.ps1 -Validate -CheckBranch
./tools/LoggyPad.ps1 -Preview
```

- Without `-PR`, `-Add` writes to the same `.changelog/0.json` placeholder.
- Each file is a nonempty JSON array. Each object has exactly three strings: `section`, `tag` and `body`. `-Add` appends a new outcome. To revise one, edit its object instead. Write one concise line per outcome without emojis, decorative symbols or manual PR links.
- Choose a tag from `-Types` by who experiences the change. Improved generated code belongs under **User-Facing Changes**; improvements to the tools that validate our guidance belong under **Internal Changes**. Both audiences use `Features`, `Enhancements` and `Bug Fixes`. Use `-Section Notes -Tag 'Major Version'` or `-Section Notes -Tag Upgrade` for release-wide upgrade guidance.
- `-Preview` renders pending notes without changing files. Supply `-Preview -Version X.Y.Z` to show the proposed version as unreleased. LoggyPad puts notes first, follows the [catalog](tools/config/loggypad.json) for audience and category order, and omits empty sections. Within each category, capability labels sort A–Z. Entries with the same label follow numeric PR order, then their order in the file. Numbered files supply the PR links automatically.
- `-Validate` checks all pending files and release history. `-CheckBranch` also checks for a changed entry against local `origin/main`, `upstream/main` or `main`, including working-tree and untracked files. Add `-PR <number>` to check the exact PR as CI does.
- LoggyPad reports invalid entries together by filename and entry number. For an unknown section or tag, use `-Types` to find a supported value or propose the new definition in the [catalog](tools/config/loggypad.json) in the same PR. Reviewers decide whether to accept the addition.
- If no note is warranted, explain why in the PR and ask a maintainer for the `changelog-not-required` label. The [local waiver][checklist-validation] and CI label waive presence only, never malformed entries or history.

For a read-only editorial check, run `/aztf-maintainer-changelog validate` in Copilot Chat. The [maintenance skill][changelog-validation] runs LoggyPad first, then compares the notes with the branch changes. It suggests corrections for inaccurate, missing, duplicated or misclassified outcomes, unclear wording and unexpected edits to other PRs' notes. It does not rewrite entries or add a CI requirement.

<a name="changelog-layout"></a>

#### Approved changelog layout

LoggyPad uses the same layout for previews and releases. Each heading is followed by one blank line. Bold category headings are indented once, with entries indented twice and no blank lines between them.

This shortened preview illustrates the layout. Run `-Preview` for the current notes.

> ## 4.0.0 (Unreleased)
>
> **NOTES:**
>
> * **Major Version**: All user-facing slash commands in the toolkit now start with `/aztf-`. Upgrade with the latest installer to replace the old prompts, skills and documentation contract. Open a new chat and type `/aztf-` to find the five contributor commands. Ask for implementation, acceptance testing, documentation or custom poller work in plain language. These specialists and internal workflow stages no longer appear in the slash menu.
>
> ### USER-FACING CHANGES:
>
>  **FEATURES:**
>
>   • **Review** - Flag missing AzureRM changelog files, incorrect PR numbers, unsupported change types and descriptions that do not match the provider's configured patterns.
>
>  **ENHANCEMENTS:**
>
>   • **Implementation** - Start new managed resources in their own typed package and preserve existing layouts during maintenance.\
>   • **Review** - Run AzureRM's configured `azproviderlint` checks on changed Go lines, even on branches without a PR number.
>
>  **BUG FIXES:**
>
>   • **Documentation** - Use four-backtick outer fences to display nested code blocks correctly. ([#44](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/pull/44))
>
> ### INTERNAL CHANGES:
>
>  **FEATURES:**
>
>   • **LoggyPad** - Validate pending entries, preview release notes and archive completed major versions. Use `/aztf-maintainer-changelog validate` to compare notes with branch changes in Copilot without editing them.
>
>  **ENHANCEMENTS:**
>
>   • **CI/CD** - Pin GitHub Actions, restrict checkout credentials, audit locked npm dependencies before installation and check links across tracked Markdown. ([#48](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/pull/48))\
>   • **Contracts** - Recognize relative Markdown links during contract validation and consumer discovery without repeating paths in prose.
>
>  **BUG FIXES:**
>
>   • **Dependencies** - Resolve npm audit findings without weakening validation thresholds or downgrading the link checker. ([#49](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/pull/49))

### Testing and validation

The level of testing depends on what you change:

- If you expose or change behavior in PowerShell or Bash, ensure the other installer matches the new behavior to avoid cross-platform installer drift.

- **PowerShell**: run the script(s) you touched in a clean PowerShell session where possible.
- **Bash**: run the script(s) you touched in a Bash environment where possible.
- **Installer flows**: validate the command(s) you changed end-to-end.

If you cannot test locally, explain what you did validate and what prevented full testing.

### Bootstrap vs release-bundle usage

- **Bootstrap** is intended for contributors working from a git clone.
- **Release bundle install** is intended for end users.

If you update bootstrap behavior or messaging, keep it consistent across PowerShell and Bash.

### Style and quality

- Keep changes minimal and self-explanatory.
- Prefer consistent terminology across docs and help output.
- Avoid adding new concepts/flags unless they are clearly justified.
- Keep a community-friendly tone in prompts and documentation.

<a name="copied-links"></a>

### Links copied outside their source file

- Markdown copied into or rendered as a pull request, issue, generated response, or another context outside its source file must use absolute HTTPS links. Source-relative links are not valid in those copied contexts.
- Human-facing links to files in this repository must use GitHub `blob` or `tree` URLs, not `raw.githubusercontent.com` content URLs.
- Fragment-only links and correctly resolved relative links remain valid in ordinary checked-in Markdown that is rendered from its source file.

## Code of Conduct

Be respectful, constructive, and helpful. We're all here to improve Terraform development.

<!-- Internal Section Anchors -->

[changelog-workflow]: #changelog-workflow

<!-- Cross-Document Section Anchors -->

[changelog-validation]: .github/skills/aztf-maintainer-changelog/SKILL.md#changelog-validation
[checklist-validation]: docs/maintainers/AI_TOOLKIT_ALIGNMENT_CHECKLIST.md#checklist-validation
