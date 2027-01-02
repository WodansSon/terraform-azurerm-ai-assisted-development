Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-007-EOF` as the final marker.

<a name="review-scope-007"></a>

### REVIEW-SCOPE-007: Check the AzureRM source-branch changelog entry
- **Eligibility:** Apply [CHANGELOG-FILE-001] from the [provider changelog contract](../../contracts/provider-changelog.md) to the entire selected change set against the reviewed provider revision's contributor guidance, even when no entry file changed. Only a required entry proven absent warrants a missing-file Issue.
- **Committed review:** Use the complete authoritative PR file list and its PR number, or the selected complete branch diff in branch mode. Count a rename at its destination, not a deletion, an unrelated existing entry, or a file present only in the working tree.
- **Local review:** An incremental diff cannot prove branch-wide absence. For the presence check only, compare `.changelog/` against a verified branch base, accounting for branch commits, staged changes, the selected working snapshot and reviewed untracked entries. Do not broaden the review or its lint scope. Distinguish a local-only entry awaiting commit from an absent entry. If the inventory is incomplete or an entry cannot be attributed to this change, disclose the limit rather than asserting absence.
- **Entry contents:** Apply [CHANGELOG-ENTRY-001] to every block of every in-scope added or changed entry, even for an exempt change or pre-PR placeholder. Read the entry and catalog from the PR/branch head, the index for staged fallback (working tree for reviewed untracked entries), or the selected working tree. If the catalog is unavailable, disclose that type/body validation was not possible; a filename is not a pass.
- **Findings:** In either mode report a proven filename mismatch as a rename Issue, not an omission. An unknown PR number prevents claiming a number mismatch, not reporting a proven omission. Report malformed or empty entries, unknown `change` labels, missing bodies, and proven pattern or wording violations as Issues even for optional entries. Recommend a more specific approved type only when the diff and catalog identify it; do not call a valid label unknown. Emit independent filename and content defects separately with `changelog-entry` lineage under [REVIEW-HANDOFF-006A]. Changelog findings are review findings, not `azproviderlint` output.
- **Report:** Record one `changelogReport` for both review modes, separate from findings. Set `required` to `Yes`, `No` or `Unknown` with a short `reason`. For non-provider reviews or revisions verified not to use file-based entries, use `No` and explain why. Do not infer a legacy process from missing evidence.
- **Details:** Omit `details` only for an exemption with no submitted entry. Otherwise supply the confirmed `pullRequest` number, `Pre-PR` only with affirmative evidence, or `Unknown`. Give the actual `entry` paths and file status (including local-only, absent or unresolved), `changeTypes` in block order, and `validation` summarizing checked blocks, counts and any limits. An entry outside the local diff proves presence only; never claim its contents passed. Do not infer PR identity from review mode, branch name or filename.
- **Status:** Use the first matching outcome below. Before freeze, reconcile the report with all moderated records, including any later evidence. `Non-compliant` requires a visible `changelog-entry` Issue and vice versa. Resolve discrepancies before presentation, never by inventing a finding or discarding one. Only [REVIEW-OUT-008] determines merge readiness.

| Evidence | Status |
| --- | --- |
| Proven omission, wrong filename or invalid submitted block, even if another check is unresolved | `Non-compliant` |
| A necessary fact remains unknown after inspection, such as numbering for an existing entry, attribution, inventory or block validity | `Unverified` |
| Confirmed pre-PR with a verified valid `0.hcl` | `Valid placeholder` |
| Exempt change with no entry or a verified valid numbered optional entry | `Not required` |
| Required entry verified for the confirmed PR, including every block | `Compliant` |

<!-- Contract Rule References -->

[CHANGELOG-ENTRY-001]: ../../contracts/provider-changelog.md#changelog-entry-001
[CHANGELOG-FILE-001]: ../../contracts/provider-changelog.md#changelog-file-001
[REVIEW-HANDOFF-006A]: ./REVIEW-HANDOFF-006A.md#review-handoff-006a
[REVIEW-OUT-008]: ./REVIEW-OUT-008.md#review-out-008

<!-- REVIEW-SCOPE-007-EOF -->
