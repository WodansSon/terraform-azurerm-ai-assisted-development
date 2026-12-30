# Migration Presentation Contract

## Consumers

- Consumer: `.github/skills/resource-migration/SKILL.md`
  - Role: Evidence producer
  - Requires EOF Load: yes
- Consumer: `.github/skills/migration-presentation/SKILL.md`
  - Role: Renderer
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- The migration executor owns comparisons, attribution, follow-up and outcome. The [input schema](../instructions/migration-presentation-input.schema.json) defines the transport. This contract owns the handoff and report layout only.

Conflict resolution:

- Classification previews, no-ops and stops before baseline belong to the entry point. Never render those as migrations. Reject inconsistent evidence rather than changing the executor's decision.

## Rule IDs

[MIG-PRESENT-*][mig-present-rules] governs only the migration report, not contributor review findings.

## Evidence hierarchy

Use only the executor's frozen handoff. A template, a planned check or the presence of a file is not evidence of success.

<a name="mig-present-rules"></a>

## Rendering

<a name="mig-present-001"></a>

### MIG-PRESENT-001: Validate the complete handoff

- After reaching baseline, the executor supplies one payload. Keep the starting revision, local changes, original SDK and layout in `source` and the intended destination in `destination`. Retain unchanged values, dependency decisions, Azure client replacements or retentions, safe source locations and before/after evidence in `comparisons`. Keep exact commands, scope, results, limitations and rechecks in `checks`.
- Check `mode` against the source, intended destination and actual transitions. Reject a claimed successful move that also changes the Terraform SDK or a claimed in-place conversion that changes the package. Preserve evidence of unintended differences in partial reports.
- Freeze actual property transitions in `changes`, the migration's own file inventory in `files` and a concise explanation of the implementation and affected callers in `analysis`. Never report an intended change as completed. For moves include the old and new paths. Use repository-relative paths, not local URLs or machine paths.
- The executor supplies final technical results, capabilities, finding cards, recommendations, assessment actions and conclusion. Check them against the evidence before freezing and again before rendering. Keep optional opportunities separate from required work. Retain corrected and revalidated failures as evidence only. Do not suppress outstanding checks, unexpected changes or unresolved failures.
- Use **Stopped** for a stop without edits, **Partial** for incomplete edits or unresolved failures after edits, **Outstanding verification** for implemented work with required checks still open and **Verified** only for completed work with all required evidence. Missing pre-existing capabilities, optional improvements and uncertainty about a future List alone do not block verification.
- Reject an invalid schema payload, missing evidence, inconsistent classifications or unsupported success. Check what the schema cannot compare: different before/after values, unique properties, disjoint file groups, support for every pass and agreement between each exception, card and action. Return the specific failure to the entry point without a partial report. Never infer a verdict, reclassify a finding, fabricate a correction or fill in missing results.

<a name="mig-present-002"></a>

### MIG-PRESENT-002: Render the report once

Use the following Markdown hierarchy exactly once, in order. Substitute the supplied values without an outer fence, tables, findings counts or process notes. Return the report body only. The [`/aztf-migrate`](../skills/aztf-migrate/SKILL.md) entry point appends the verification footer after the conclusion. Preserve the supplied order except for the explicit grouping below. Omit empty file groups. Use `- None` for an empty file inventory, summary, findings, strengths or recommendation list.

```markdown
# 📋 **Resource Migration**: `${target}`

## 📊 **MIGRATION SUMMARY**
- **${property}:** ${before} → **${after}**

## 📁 **FILES CHANGED**

**Modified Files:**
${files.modified}

**Added Files:**
${files.added}

**Deleted Files:**
${files.deleted}

## 🎯 **PRIMARY CHANGES ANALYSIS**

${analysis}

## 📋 **DETAILED TECHNICAL MIGRATION**

### 🔄 **BEHAVIORAL PRESERVATION**
${technical.behavior}

### 🔍 **STANDARDS CHECK**
${technical.standards}

### 🧰 **VALIDATION AND TESTING**
${technical.validation}

### 🔗 **RESOURCE IDENTITY AND LIST SUPPORT**
${list}

### 🟢 **STRENGTHS**
${strengths}

### 🔵 **OBSERVATIONS**
${observations}

### 🟡 **CONCERNS**
${concerns}

### 🔴 **REGRESSIONS**
${regressions}

## ✅ **RECOMMENDATIONS**

### 🎯 **IMMEDIATE**
${remaining}

### 🔄 **FUTURE CONSIDERATIONS**
${future}

## 🏆 **OVERALL ASSESSMENT**

**Migration Result:** ${result}

${assessment}

${conclusion}
```

- Repeat the summary bullet only for actual differences, in order: Terraform SDK, Package Layout, Azure SDK, API Version, Schema Version, then other changed properties. Bold the label including its colon and the destination only. A layout-only move shows only `- **Package Layout:** Flat → **Per-resource**`. Omit unchanged values, never print `Unchanged`.
- Render one inline-code path per bullet. When all added files share a directory, show the directory with its trailing slash beside **Added Files:** and list the relative names below. Keep full relative paths otherwise.
- Render strengths and both recommendation lists as plain bullets. `remaining` contains required corrections, checks or stop reasons. `future` contains optional improvements only.

<a name="mig-present-003"></a>

### MIG-PRESENT-003: Report exceptions in priority order

- In each `technical` subsection and separately in `assessment`, group by kind in this order: `Failure` ❌, `Warning` ⚠️, `Opportunity` 🟠, `Information` 🔵. Keep original order within each group. Render `- ${icon} **${component}:** ${text}` without an extra status word or arrow.
- Failures are confirmed regressions or failed checks. Warnings identify unresolved risks, unavailable checks or outstanding verification. Opportunities are actionable improvements outside scope. Information requires no action. Never treat a failed tool as proof of a code regression.
- Report only exceptions when any exist. For an explicitly `Passed` subsection render one confirmation: `- ✅ Behavior preserved.`, `- ✅ All applicable structural and SDK standards satisfied.` or `- ✅ All applicable checks passed.` respectively. Use a warning with the reason for a skipped, empty or unreached required check, never a pass.

<a name="mig-present-004"></a>

### MIG-PRESENT-004: Show capabilities independently

- This subsection uses fixed capability order, not severity order. Always show **Resource Identity:** and **List Resource:**. Show **List Resource Eligibility:** between them only when the List was already absent. Keep the original and final binding, identity, enumeration scope, returned IDs and limitations in `list.evidence` as applicable.
- For either capability, use 🟢 `Implemented.` for verified support, 🔴 `Not implemented.` for a pre-existing gap, ⚠️ with the specific evidence gap for unverified support and ❌ with the proven loss for a regression. A lost binding is not a pre-existing absence. Never report a missing prerequisite as implemented.
- For a missing List, render eligibility as 🔵 `Supported.` followed by the verified reason, 🔵 `Not supported by the Azure API.` for a verified limitation, or ⚠️ `Not verified.` followed by the missing evidence. With verified lack of enumeration, use 🔵 `Not applicable.` for List instead of 🔴. Unknown support is not an exemption or confirmed eligibility.
- Keep a feasible retrofit and its prerequisites in Observations and as an orange opportunity in the assessment. A verified API limitation is informational only. Unresolved eligibility is a non-blocking Concern, not a required migration fix.

```markdown
- 🟢 **Resource Identity:** Implemented.
- 🔵 **List Resource Eligibility:** Supported. Azure API enumeration is available.
- 🔴 **List Resource:** Not implemented.
```

<a name="mig-present-005"></a>

### MIG-PRESENT-005: Preserve the finding cards

Use the following blocks for nonempty sections. Repeat only the card for each item. Include the investigation prompt once only when there are Concerns. Omit an absent observation suggestion. Do not invent a fix for an API limitation.

````markdown
#### ℹ️ ${summary}
- ⚠️ **Impact**: ${impact}
- 🔍 **Evidence**: ${evidence}
- 🔧 **Suggested Change**: ${suggestedChange}

> Please investigate each concern and either address it or explain why the current behavior is appropriate.

#### ⚠️ ${summary}
- ⚠️ **Impact**: ${impact}
- 🔍 **Evidence**: ${evidence}
- 🧭 **Recommended Investigation**: ${recommendedInvestigation}

#### 🔴 ${summary}
- ⚠️ **Impact**: ${impact}
- 🔍 **Evidence**: ${evidence}
- 🔧 **Suggested Change**: ${suggestedChange}

**Migrated Code:**

```${language}
${migratedCode}
```

**Suggested Code:**

```${language}
${suggestedCode}
```
````

- For a compatibility Concern, identify the **potential breaking change** due to migration, its concrete effect and how to verify it. For a Regression, identify the confirmed change, original behavior, consequence and supporting evidence. Describe it as breaking only when supported. A verification gap alone is not a proven defect.
- When a safe, specific correction accompanies a Suggested Change, include both code blocks immediately after that card, verbatim from `code`, in the supplied language. Otherwise omit both blocks and retain the actionable suggestion. Never supply speculative code or sensitive values.

<a name="mig-present-006"></a>

### MIG-PRESENT-006: End with the outcome and outstanding actions

- Map the frozen outcome to 🔴 **STOPPED**, 🔴 **PARTIAL**, ⚠️ **OUTSTANDING VERIFICATION** or 🟢 **VERIFIED**. For Partial with confirmed outstanding regressions use 🔴 **PARTIAL — REGRESSION DETECTED**. Do not infer a regression from a failed test alone.
- Render only outstanding failures, verification gaps and optional opportunities as grouped action bullets. Exclude successes, informational limitations and finding totals. Omit the bullet block entirely if empty. Finish with the supplied concise conclusion, not a recap. For an incomplete migration start it with `**The migration is not ready for submission.**` and name what must happen next. For a clean migration render only:

```markdown
**Migration Result:** 🟢 **VERIFIED**

The migration is complete. No behavioral regressions or outstanding verification requirements remain.
```

<!-- Internal Section Anchors -->

[mig-present-rules]: #mig-present-rules

<!-- MIGRATION-PRESENTATION-CONTRACT-EOF -->
