# Documentation Review Presentation Contract

## Consumers

- Consumer: `.github/skills/aztf-code-review-docs/SKILL.md`
  - Role: Auditor and orchestrator
  - Requires EOF Load: yes
- Consumer: `.github/skills/docs-review-presentation/SKILL.md`
  - Role: Renderer
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- The documentation compliance contract owns `DOCS-*` findings. The auditor owns evidence, priorities, fixes, verdict and hard stops.
- [The input schema](../instructions/docs-review-presentation-input.schema.json) defines the frozen handoff. This contract owns its rendering for [`/aztf-code-review-docs`](../skills/aztf-code-review-docs/SKILL.md) only.

Conflict resolution:

- Do not substitute the local or committed review template, change a finding to fit the layout or apply these rules to docs writing. Return an invalid handoff to the entry point for its hard stop, without a partial review.

## Rule IDs

[DOCS-PRESENT-*][docs-present-rules] identifies presentation rules, not reasons to raise documentation Issues.

## Evidence hierarchy

Use only the validated audit payload for content. Use the following rules for layout. Never infer schema facts, passing checks or missing fixes from a template.

<a name="docs-present-rules"></a>

## Rendering

<a name="docs-present-001"></a>

### DOCS-PRESENT-001: Validate before rendering

- The auditor supplies one complete payload, including a status for each standards check, notes coverage, ordered Issues with their fixes and the assessment. Keep unavailable schema evidence explicit, not a fabricated pass.
- Require `Valid` and `Pass` for zero Issues, `Invalid` and `Needs Changes` otherwise. Each Issue needs specific supporting documentation rule IDs, evidence and one deterministic fix. Check the assessment against the Issues and fixes before freezing. Do not expose the payload.
- Render once, in order, as Markdown without an outer fence, task lists, patch snippets, process notes or extra sections. Use each of the nine headings below exactly once. Only Issue and fix subheadings may repeat. Never restart or append a correction.

<a name="docs-present-002"></a>

### DOCS-PRESENT-002: Render the nine sections

Substitute the supplied values. Expand `snapshot` and `checks` as one `- **Label**: value` line per field, in the order below. Expand `${ending}` using [DOCS-PRESENT-004] before emitting the review. It is a template choice, not an input field. Do not print placeholder text.

```markdown
# 📋 **Code Review - Docs**: ${terraformName}

## 📌 **COMPLIANCE RESULT**
- **Status**: ${status}
- **Doc File**: ${docFile}
- **Doc Type**: ${docType}

## 🧾 **SCHEMA SNAPSHOT**
${snapshot}

## 📊 **DOC STANDARDS CHECK**
${checks}

## 🟢 **STRENGTHS**
${strengths}

## 🔵 **OBSERVATIONS**
${observations}
- Notes: ${notes}
- Required notes coverage: ${notesCoverage}

## 🔴 **ISSUES** (only actual problems)
${issues}

## 🛠️ **MINIMAL FIXES (PATCH-READY)**
${fixes}

## 🏆 **OVERALL ASSESSMENT**
${ending}
```

- Snapshot: `Schema File(s)`, `Required Args`, `Optional Args`, `Next-major Deprecated Fields`, `Computed Attributes`, `ForceNew Fields`, `Cross-field Constraints`, `Diff-time Constraints`, `Implicit Behavior Constraints`.
- Checks: `Frontmatter`, `Section Order`, `Argument Ordering`, `Argument Bullet Conciseness`, `Nested Block Field Ordering`, `Schema Shape`, `Attributes Coverage`, `ForceNew Wording`, `Conditional Notes`, `Note Notation`, `Note Accuracy`, `Timeouts Readability`, `Import Text`, `Import Example`, `Link Locales`, `Examples`, `Example Invariants`, `Example name Values`. Render `name` in the last label as inline code. Preserve the supplied Pass/Fail details, applicability and evidence limits.
- Render strengths and observations as bullets. Use `- None` for empty strengths or Issues. Omit empty observation bullets, not the notes or coverage lines.

<a name="docs-present-003"></a>

### DOCS-PRESENT-003: Pair each Issue with one fix

Use the same one-based position `N` in both sections. In Issues, map `priority` to the heading icon only: `🔥` Critical, `🔴` High, `🟡` Medium or `🔵` Low. Render each card as follows:

```markdown
### ${priorityEmoji} ${summary}
- ⚠️ **Impact**: ${impact}
- 🔍 **Evidence**: ${location} — ${evidence} (${ruleIds})
- 🔧 **Suggested Change**: ${suggestion} (Fix ${N})
```

- Before freezing the audit, supply each `summary` and `fixTitle` in concise Title Case, preserving identifiers, acronyms and quoted text. State the problem and its consequence for readers in `impact`. Keep the supporting schema, implementation or page evidence in `evidence`.
- Join the rule IDs as comma-separated inline code. Keep the suggestion to one sentence on one line and the inline `(Fix ${N})` reference plain.
- In Minimal Fixes, render each supplied `fix` under `### 🔧 Fix ${N}: ${fixTitle}`.
- With no Issues, render exactly `- No changes required.` there.

<a name="docs-present-004"></a>

### DOCS-PRESENT-004: End at the assessment or patch handoff

Select exactly one ending from the validated Issue count. Use the supplied assessment paragraph without implying edits have happened.

**No Issues:** End at the assessment, even when there are Observations.

```markdown
**Result:** Pass

${assessment}
```

**One or more Issues:** Expand `${patchSummary}` as the supplied three to six future or conditional bullets. The final question is part of the report, not permission to edit.

```markdown
**Result:** Needs Changes

**Fix coverage:** All reported 🔴 Issues have concrete fix steps in MINIMAL FIXES.
${patchSummary}

${assessment}

Do you want me to apply a patch?
```

Before returning the complete report, verify that the question occurs exactly once with Issues and never without them. With Issues, preserve the blank line before the question and its terminating newline. Nothing follows either ending. Only a separate documentation edit may add the applicable writer's footer.

<!-- Contract Rule References -->

[DOCS-PRESENT-004]: ./docs-review-presentation.md#docs-present-004

<!-- Internal Section Anchors -->

[docs-present-rules]: #docs-present-rules

<!-- DOCS-REVIEW-PRESENTATION-CONTRACT-EOF -->
