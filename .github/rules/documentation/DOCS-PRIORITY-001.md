Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-PRIORITY-001-EOF` as the final marker.

<a name="docs-priority-001"></a>

### DOCS-PRIORITY-001: Assign documentation Issue priority by proven reader impact
- **Scope**: Standalone, local, and committed reviews. First establish an Issue under the exact documentation requirement violated ([DOCS-EVID-001]). This rule cannot establish a violation. A valid preference is at most an Observation.
- **Rule**: For each distinct documentation Issue, state what happens if the reader follows the page or example as written. Use the first consequence supported by the evidence:
  - **Critical**: Following the instructions would cause unintended irreversible destruction, data loss, or comparable catastrophic harm. Show the action, affected target, and verified path to harm. Merely discussing a destructive operation is insufficient.
  - **High**: The example fails or cannot deliver its documented result, the instructions lead to a wrong operation, or the page materially misstates the public interface or behavior. This includes an invalid call, nonexistent result attribute, or incorrect signature.
  - **Medium**: Missing or misleading guidance materially affects a reader's decision, such as an omitted operational constraint or required compatibility caveat, without a demonstrated higher consequence.
  - **Low**: Only mandatory wording, formatting, placement, or ordering is wrong. The meaning and behavior remain correct.
- **Auditor behavior**: Judge the defect, not the size of the fix, the note marker ([DOCS-NOTE-001]), or the priority of another Issue. Do not assume a worse consequence when evidence is incomplete. Even a Low Issue requires correction.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The same invalid result selection received both Medium and High in standalone audits. The [shared guide][docs-priority] contrasts a broken example with a missing caveat and a formatting defect. The destructive threshold follows [REVIEW-MOD-004A]; these priorities are toolkit policy, not provider documentation requirements.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-NOTE-001]: ./DOCS-NOTE-001.md#docs-note-001
[REVIEW-MOD-004A]: ../../instructions/review-moderator-compliance-contract.instructions.md#review-mod-004a

<!-- Cross-Document Section Anchors -->

[docs-priority]: ../../companions/documentation/shared/evidence-review.md#docs-priority

<!-- DOCS-PRIORITY-001-EOF -->
