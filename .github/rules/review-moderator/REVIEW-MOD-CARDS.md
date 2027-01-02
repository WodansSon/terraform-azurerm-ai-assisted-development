Part of the [owning contract](../../contracts/review-moderator.md). Read this rule file to EOF and verify `REVIEW-MOD-CARDS-EOF` as the final marker.

<a name="review-mod-002a"></a>

### REVIEW-MOD-002A: Moderator owns deterministic presentation hints for surviving findings
- Rule: Complete `presentation` for every visible Observation, Concern and Issue. The moderator owns the structured card content; downstream stages cannot supply fallback wording.
- Rule: That presentation-ready shape must include `presentation.summary`, `presentation.reviewType`, `presentation.impact`, and `presentation.evidence` for each such surviving finding.
- Rule: For a Concern, preserve or refine `presentation.recommendedInvestigation` under [REVIEW-CLASS-002C]. Use `reviewType=thought-or-concern`. Identify the condition and failure mechanism in Evidence and the potential consequence in Impact. Supply no `suggestedChange` or code fields. For other classifications omit `recommendedInvestigation`.
- Rule: `presentation.reviewType` should be set when the surviving finding clearly fits one of the supported renderer review types.
- Rule: `presentation.summary` should be set to the concise user-visible finding title that downstream presentation will render.
- Rule: When a surviving finding is intended to render in the compact titled-finding layout, the moderator must normalize `presentation.summary` to concise title case unless literal code identifiers, Terraform or Go identifiers, acronym casing, or quoted source wording must remain unchanged for correctness.
- Rule: Title-case normalization also applies to all emoji-only finding prefixes.
- Rule: In that compact titled-finding layout, treat ordinary summary words such as `uses`, `does not include`, `lets`, `drifts`, or `uses unproven` as candidates for title-case normalization unless they are part of a literal quoted phrase or identifier that must remain source-accurate.
- Rule: `presentation.impact` should be set when the surviving finding is intended to render in the compact titled-finding layout and the user-facing consequence can be stated deterministically from the finding and its evidence.
- Rule: `presentation.evidence` should be set when the surviving finding needs a preserved user-facing evidence block, including direct file references or line references, in the compact titled-finding layout.
- Rule: `presentation.evidence` in the compact titled-finding layout should preserve the core explanatory reasoning for why the referenced code is a concern; a bare list of file or line links is insufficient when the finding's meaning depends on behavior, state transitions, or contract mismatch.
- Rule: `presentation.suggestedChange` should be set when one narrow deterministic fix or next change is supported by the evidence.
- Rule: `presentation.correctedCode` may be set only when the moderator can provide a concrete corrected snippet without guessing surrounding semantics.
- Rule: `presentation.currentCode` may be set only when the moderator can identify the relevant current snippet deterministically from the finding evidence.
- Rule: `presentation.codeLanguage` may be set only when `presentation.correctedCode` is present.
- Rule: Omit unsupported optional fields. If required content is missing, fail the entry point's presentation-completeness gate. Never hide, downgrade or invent a finding to pass that gate.

<a name="review-mod-008"></a>

### REVIEW-MOD-008: Moderator output may prepare the render-only presentation layer
- Rule: The moderator may enrich surviving workflow findings with deterministic `presentation` hints so the downstream render-only presentation layer can emit the richer legacy review hierarchy without the entry-point skills inventing display semantics ad hoc.
- Rule: Those hints must remain subordinate to the shared handoff record and must not become a second classification system.

<!-- Contract Rule References -->

[REVIEW-CLASS-002C]: ../code-review/REVIEW-CLASS-GENERAL.md#review-class-002c

<!-- REVIEW-MOD-CARDS-EOF -->
