# Review Presentation Compliance Contract

This file is the single source of truth for final review presentation in this repository.

## Consumers

Three workflow surfaces MUST follow this contract:

- Consumer: `.github/skills/review-presentation/SKILL.md`
  - Role: Renderer
  - Command: `review-presentation` skill, invoked as the governed final presentation pass after findings are frozen
  - Requires EOF Load: yes
  - Goal: render frozen review data into the standard final review body without changing findings, severity, or classification.
- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes
  - Goal: build the local-review presentation payload and hand it to the renderer.
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes
  - Goal: build the committed-review presentation payload and hand it to the renderer.

The review entry-point skills orchestrate when presentation runs.
The [`review-presentation`](../skills/review-presentation/SKILL.md) skill encapsulates the reusable rendering method.
This contract defines the presentation-specific deterministic rules.
The presentation payload schema lives at `.github/instructions/review-presentation-input.schema.json`.

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- The shared code review contract: `.github/contracts/code-review.md`
  - Authoritative for overall review flow, evidence handling, finding classification, hard-stop ownership, and the frozen review state that presentation must not change.
  - This presentation contract refines only how frozen review data is rendered in the successful-output path.
- The moderator contract: `.github/contracts/review-moderator.md`
  - Authoritative for the final moderated findings set that presentation renders.
- The presentation payload schema: `.github/instructions/review-presentation-input.schema.json`
  - Authoritative for the concrete runtime payload shape consumed by the renderer.
- This contract: `.github/contracts/review-presentation.md`
  - Authoritative for output-template structure, section rendering, and footer rendering rules in this repository.
- The presentation skill: [`.github/skills/review-presentation/SKILL.md`](../skills/review-presentation/SKILL.md)
  - Reusable rendering method: how to turn the frozen payload into the final review body without changing its meaning.

Conflict resolution:

- This contract is authoritative for the final successful review template, section order, footer rendering, and empty-state rendering in the routed presentation workflow.
- The shared code review contract remains authoritative for scope resolution, evidence handling, classification semantics, hard-stop behavior, and frozen-findings requirements.
- The moderator contract remains authoritative for what the final moderated findings set contains before presentation.
- The presentation payload schema remains authoritative for the payload field set and field meanings the renderer consumes.
- If this contract would contradict the frozen findings state established by the shared code review contract, the shared code review contract wins and the renderer must preserve the frozen findings state exactly.

## Rule IDs

Rules are identified by stable IDs so the presentation skill and the review entry-point skills reference the same requirement set without drifting.

ID format:
- REVIEW-PRESENT-<NNN>

Area:
- PRESENT = final review presentation rendering

## Evidence hierarchy

When the renderer decides how to present a review, weigh authority in this order:

1. The presentation payload supplied by the entry-point skill
2. The presentation payload schema
3. This contract
4. The shared code review contract for frozen-findings and footer semantics

If a rendering decision cannot be backed by this authority chain, prefer the narrower mechanical rendering choice rather than inventing new prose.

# Contract Rules

Read this entire index. Consider every entry for the current phase, including required work not visible in the diff. If unsure, read the rule to decide. Recheck selection as evidence changes. Follow applicable dependencies, not every navigation link. A grouped file is one read; apply each rule under its own conditions.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment) before use. Reuse verified reads within this run. Recover truncated sections or use the calling workflow's preflight stop if verification fails, including for later selections.

<a name="review-present-rules"></a>

## Final review presentation rendering

Apply the inline rendering rules on every run. Select card formats from the frozen payload. Empty sections need no card rules.

- [REVIEW-PRESENT-004B] - Nonempty Issues or Observations: render structured finding blocks
- [REVIEW-PRESENT-004BA] - Structured Strengths: render positive-feedback cards
- [REVIEW-PRESENT-004C] - Any structured card, including a Concern: map priorities and review types

<a name="review-present-001"></a>

### REVIEW-PRESENT-001: Presentation is render-only
- Rule: The renderer must not add, remove, merge, split, downgrade, upgrade, dismiss, or reinterpret findings.
- Rule: The renderer must not change severity, classification, evidence, or verdict semantics.
- Rule: The renderer may only organize the supplied frozen review data into the standard output template.

<a name="review-present-002"></a>

### REVIEW-PRESENT-002: Presentation consumes the schema payload exactly
- Rule: The renderer must consume a payload that conforms to `.github/instructions/review-presentation-input.schema.json`.
- Rule: The renderer must not invent missing required fields.
- Rule: If the required schema, contract, or skill cannot be loaded to EOF, the entry-point skill must hard-stop instead of emitting a partial review body.

<a name="review-present-002a"></a>

### REVIEW-PRESENT-002A: `changeDescription` must be a change-focused review title
- Rule: `changeDescription` is a concise human-readable summary of what the reviewed change does, suitable for the final `# 📋 **Code Review**: ...` heading.
- Rule: `changeDescription` must not be only a generic scope label such as `PR 32628`, `Pull Request 32628`, `Committed Changes`, `Local Changes`, or a branch name when richer current-run evidence exists.
- Rule: For committed review with authoritative pull request metadata, prefer a concise change-focused description derived from the authoritative pull request title or from the reviewed change summary; include the PR number only as supporting context when helpful, not as the whole title.
- Rule: For local review, derive `changeDescription` from the current change summary or primary changes analysis rather than falling back to a generic placeholder when the current run established a more informative description.
- Rule: The renderer remains render-only; entry-point skills and upstream workflow stages own populating `changeDescription` correctly.

<a name="review-present-003"></a>

### REVIEW-PRESENT-003: Section order and headings are fixed
- Rule: The normal successful review body must render these headings exactly once and in this order:
  - `# 📋 **Code Review**: ${changeDescription}`
  - local mode: `## 🔄 **CHANGE SUMMARY**`
  - committed mode: `## 📊 **CHANGE SUMMARY**`
  - `## 📁 **FILES CHANGED**`
  - `## 🎯 **PRIMARY CHANGES ANALYSIS**`
  - `## 📋 **DETAILED TECHNICAL REVIEW**`
  - `## ✅ **RECOMMENDATIONS**`
  - `## 🏆 **OVERALL ASSESSMENT**`
- Rule: The renderer must not add a new reader-visible section outside this template.
- Rule: The renderer must not output any text before the review headings.
- Rule: The renderer must not wrap the review body in triple-backtick fences.

<a name="review-present-003a"></a>

### REVIEW-PRESENT-003A: Canonical sample output block is the visual audit reference
- Rule: This sample block is the canonical visual reference for the final rendered review body.
- Rule: The sample is illustrative, not a second normative rule source.
- Rule: The sample exists to show the default rendered hierarchy: section order, bullet-first section content, empty-state handling, and footer placement.
- Rule: Placeholder tokens such as `${changeDescription}` are schematic placeholders only. The renderer must substitute payload values and must not emit those placeholder tokens literally.
- Rule: The sample shows empty finding sections. Use the structured cards below for non-empty findings.
- Rule: If the sample block and the explicit [REVIEW-PRESENT-*][review-present-rules] rules would ever appear to disagree, the explicit rule text and the presentation input schema win.
- Rule: For a concrete maintainer-only rendered example, use the adjudicated `*.review.md` outputs under `tools/regression/cases/`; those repo-only examples are not runtime contract authority.
- Rule: Local review uses the same overall shape, but replaces `## 📊 **CHANGE SUMMARY**` with `## 🔄 **CHANGE SUMMARY**`.

````markdown
# 📋 **Code Review**: ${changeDescription}

## 📊 **CHANGE SUMMARY**
- ${changeSummaryLine1}

## 📁 **FILES CHANGED**

**Modified Files:**
- ${modifiedFile1}

**Added Files:**
- ${addedFile1}

**Deleted Files:**
- None

**Skipped Vendored Files:** ${skippedVendoredFiles}

## 🎯 **PRIMARY CHANGES ANALYSIS**
${primaryChangesAnalysis}

## 📋 **DETAILED TECHNICAL REVIEW**

### 🔄 **RECURSION PREVENTION**
- ${recursionPreventionLine}

### 🔍 **STANDARDS CHECK**
- ${standardsCheckLine1}

### 📝 **PROVIDER CHANGELOG**
- **Required:** ${required} — ${reason}
- **Pull Request:** ${pullRequest}
- **Entry:** ${entry}
- **Change Types:** ${changeTypes}
- **Validation:** ${validation}
- **Status:** ${statusIcon} ${status}

### 🧰 **AZPROVIDERLINT**
- **Version**: ${linterVersion}
- **Status**: ${linterStatus}
- **Run Scope**: ${linterRunScope}
- **Issue Count**: ${linterIssueCount}
- **Summary**: ${linterSummary}

### 🎯 **MUST FIX**
- None
<!-- or one normalized linter bullet per line when findings exist -->
<!-- CHECKID [file:line](path#Lline): message -->

### 🟢 **STRENGTHS**
- ${strengthBullet}

### 🔵 **OBSERVATIONS**
- None

### 🤔 **CONCERNS**
- None

### 🔴 **ISSUES**
- None

## ✅ **RECOMMENDATIONS**

### 🎯 **IMMEDIATE**
- ${immediateRecommendation}

### 🔄 **FUTURE CONSIDERATIONS**
- ${futureConsideration}

## 🏆 **OVERALL ASSESSMENT**
${overallAssessment}

Preflight complete: yes
Skill used: ${skillName1}
````

<a name="review-present-004"></a>

### REVIEW-PRESENT-004: Section bodies render from payload data only
- Rule: `CHANGE SUMMARY` renders the supplied `changeSummaryLines` in payload order.
- Rule: `FILES CHANGED` renders only the file groups relevant to the review mode, using the payload arrays and `skippedVendoredFiles` count.
- Rule: After recursion prevention, standards check, provider changelog, linter report and must fix, render `### 🟢 **STRENGTHS**`, `### 🔵 **OBSERVATIONS**`, `### 🤔 **CONCERNS**` and `### 🔴 **ISSUES**` exactly once in that order, including empty sections.
- Rule: Preserve payload order within every section. Do not reorder findings by severity, review type or any other heuristic.
- Rule: `RECOMMENDATIONS` renders the supplied immediate and future-consideration items without inventing new follow-up work.
- Rule: When a list-backed section is empty, the renderer should emit exactly one bullet: `- None`.

<a name="review-present-004a"></a>

### REVIEW-PRESENT-004A: `MUST FIX` is the linter-action section
- Rule: `### 🎯 **MUST FIX**` renders the supplied `mustFix` entries as plain bullet lines in payload order.
- Rule: `mustFix` is reserved for normalized actionable linter lines or the explicit empty-state bullet `- None`.
- Rule: The renderer must not render structured finding cards inside `### 🎯 **MUST FIX**`.

Example:

```markdown
### 🎯 **MUST FIX**
- AZR012 [resource.go:88](internal/services/example/resource.go#L88): the already-exists check must honor the overwrite feature flag
```

<a name="review-present-004bb"></a>

### REVIEW-PRESENT-004BB: Recommendations are plain follow-up bullets
- Rule: Render `immediateRecommendations` and `futureConsiderations` as plain bullets in payload order. They may summarize visible findings, not replace them or promote an investigation to a required fix.

<a name="review-present-004bc"></a>

### REVIEW-PRESENT-004BC: Concerns explicitly request investigation
- Rule: For `concerns: ["- None"]`, render only `- None` under the heading. Otherwise render the following blockquote once, then one card per supplied Concern in this exact format:

```markdown
> Please investigate each concern and either address it or explain why the current behavior is appropriate. Concerns do not block merging.

#### ⚠️ ${summary}
- ⚠️ **Impact**: ${impact}
- 🔍 **Evidence**: ${evidence}
- 🧭 **Recommended Investigation**: ${recommendedInvestigation}
```

- Rule: Do not substitute `Suggested Change`, add code or use a plain bullet fallback. Missing or blank investigation text invalidates the payload. Preserve the supplied assessment under [REVIEW-PRESENT-007]; do not generate counts or verdicts in the renderer.

<a name="review-present-004d"></a>

### REVIEW-PRESENT-004D: Shared output keeps the legacy explanatory sections
- Rule: Only `STRENGTHS` may mix plain bullets and expanded cards. Observations, Concerns and Issues require structured cards unless explicitly empty.
- Rule: The renderer must not collapse an expanded finding card into a plain bullet merely because a section also contains plain bullet items.

<a name="review-present-004e"></a>

### REVIEW-PRESENT-004E: File references must stay stable and non-local
- Rule: File references in the assistant-emitted markdown review body must use stable repo-scoped references supplied by the payload; they must not be rewritten by the renderer into editor-local placeholder URIs or absolute on-disk paths.
- Rule: The renderer must not emit editor-local, spill-path, or absolute-disk references such as `vscode-file://`, `vscode://`, `file://`, `workbench.html`, `AppData`, `workspaceStorage`, `C:\`, `/Users/`, or other machine-local path prefixes anywhere in the assistant-emitted markdown review body.
- Rule: For committed reviews with authoritative PR scope, file references should remain PR-scoped or repo-scoped references derived from that authoritative scope rather than local editor-session links.
- Rule: For local reviews, file references should remain workspace-repo-relative paths or workspace-repo-relative path plus line references, not PR links, editor-session links, or absolute disk paths.
- Rule: If the payload supplies plain repo-relative paths, preserve them as such instead of inventing richer editor-local or absolute-disk links.
- Rule: If the payload or assistant-emitted markdown review body contains any forbidden local-link marker from this rule family, the normal successful review body is invalid and the workflow must hard-stop instead of emitting that body.
- Rule: This contract governs the assistant-emitted markdown body only. Client-side link rewriting performed later by the VS Code or Copilot chat runtime is outside renderer scope and must not be treated as renderer-authored output when validating this rule family.

<a name="review-present-004f"></a>

### REVIEW-PRESENT-004F: Presentation is render-only and owns no review business logic
- Rule: The renderer must not choose a finding's section; classification comes from the frozen payload.
- Rule: The renderer must not invent, merge, suppress, downgrade, upgrade, or otherwise reinterpret findings, severity, recommendations, or verdicts.
- Rule: If the supplied payload is not valid under the current presentation contract, the renderer must hard-stop instead of compensating with new review logic.

<a name="review-present-004g"></a>

### REVIEW-PRESENT-004G: Render the provider changelog status
- Rule: In every successful local and committed review render `### 📝 **PROVIDER CHANGELOG**` exactly once between `STANDARDS CHECK` and `AZPROVIDERLINT`. Follow the sample order above using the frozen `changelogReport`. Never infer compliance from files, PR context or finding counts.
- Rule: Always show `Required` with its reason and `Status`. Render the four intervening lines only when `details` is supplied. Join `changeTypes` with commas in supplied order, wrapping each label in backticks; show `None` for an empty array. Prefix `Compliant`, `Not required` and `Valid placeholder` with `✅`, `Unverified` with `⚠️` and `Non-compliant` with `❌`.
- Rule: Keep this a status report. Do not repeat finding cards here or put changelog findings in `MUST FIX`.

```markdown
### 📝 **PROVIDER CHANGELOG**
- **Required:** No — testing-only changes
- **Status:** ✅ Not required
```

<a name="review-present-004l"></a>

### REVIEW-PRESENT-004L: Linter execution report renders from structured payload fields
- Rule: The `### 🧰 **AZPROVIDERLINT**` execution report must render from the supplied `linterReport` object, not from preformatted prose lines.
- Rule: The renderer must render the linter execution report fields in this exact order: `Version`, `Status`, `Run Scope`, `Issue Count`, `Summary`.
- Rule: The renderer must use the supplied `mustFix` payload entries for the `### 🎯 **MUST FIX**` section and must not infer actionable linter entries from the linter report summary text.

<a name="review-present-005"></a>

### REVIEW-PRESENT-005: Footer rendering is deterministic
- Rule: For the normal successful routed review path used by the committed-review and local-review entry-point skills, the verification footer object is required and must be rendered exactly once.
- Rule: When the footer is present, render `Preflight complete: yes` exactly once before the `Skill used:` lines.
- Rule: Render one `Skill used:` line per `verificationFooter.skillsUsed` entry, in the supplied order.
- Rule: If `verificationFooter` also includes execution-ledger fields such as `requiredStages` or `executedStages`, those fields are upstream validation artifacts only and must not be rendered in the assistant-emitted review body.
- Rule: The renderer must not add `review-presentation` to the footer.
- Rule: The renderer must not emit any text after the footer.

<a name="review-present-006"></a>

### REVIEW-PRESENT-006: Entry-point and renderer authority stay separated
- Rule: Entry-point skills own hard-stop messages, workflow routing, and whether the successful-output path is reached.
- Rule: The renderer owns only the normal successful review body after the findings set is frozen.
- Rule: Entry-point skills may transport moderated findings into the presentation payload, but they must not invent missing rich-display semantics such as `reviewType`, `suggestedChange`, `currentCode`, `correctedCode`, or `codeLanguage`.
- Rule: The renderer must not introduce new workflow logic, scope decisions, or post-freeze verification steps.

<a name="review-present-007"></a>

### REVIEW-PRESENT-007: Overall assessment must preserve frozen verdict semantics
- Rule: The renderer must render the supplied `overallAssessment` as-is except for normal heading placement.
- Rule: The renderer must not rewrite the verdict to contradict the frozen `ISSUES` state.

<!-- Contract Rule References -->

[REVIEW-PRESENT-004B]: ../rules/review-presentation/REVIEW-PRESENT-004B.md#review-present-004b
[REVIEW-PRESENT-004BA]: ../rules/review-presentation/REVIEW-PRESENT-004BA.md#review-present-004ba
[REVIEW-PRESENT-004C]: ../rules/review-presentation/REVIEW-PRESENT-004C.md#review-present-004c
[REVIEW-PRESENT-007]: ./review-presentation.md#review-present-007

<!-- Internal Section Anchors -->

[review-present-rules]: #review-present-rules

<!-- REVIEW-PRESENT-CONTRACT-EOF -->
