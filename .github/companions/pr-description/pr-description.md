# PR drafting examples

This companion illustrates the [PR drafting contract](../../contracts/pr-description.md). These independent examples are not a template, a source of branch facts or additional requirements.

When selected, read this guide to EOF and verify `PR-DESCRIPTION-EOF` as the final marker. Stop if either check fails.

<a name="draft-selection"></a>

## Selecting the branch and base

The editor says `old`, but Git reports `feature` in the selected provider worktree. With no explicit branch, the draft describes `feature`. An explicit request for `old` instead stops for a matching worktree, as does a detached checkout. A supplied worktree with `old` checked out resolves that mismatch without switching branches.

| Evidence in one invocation | Result |
| --- | --- |
| Missing required guidance or a truncated selected example | Incomplete preflight; no draft. |
| Wrong repository, missing provider structure or checked-out `main` | Corresponding repository or branch stop. |
| `upstream/main` missing, `origin/main` usable, local `main` present | Use `origin/main` and its merge base with `HEAD`. |
| All three refs conclusively absent, or Git reports no common ancestor | Missing comparison base, not incomplete output. |
| Identity output cut off before the ref results, or scope output cut off during the diff | Incomplete identity or scope batch respectively, without a retry. |
| Empty committed diff and clean tracked files, but a new non-ignored file | Include the untracked file. Only the entirely empty change-set stops. |
| Missing checkout template, or final `HEAD` or porcelain status changed | Missing-source or changed-state stop respectively. No automatic restart. |

**Stale fork.** The named base includes old mainline changes. A clear merge of main into the branch has parents `F` (feature) and `M` (main). The one comparison from `M` reports `M` as merge base and removes incorporated history while retaining contributor work on both sides of the merge. Both base fields now contain the full ID of `M`. The draft uses the retained subjects and unchanged local and untracked work, not an issue mentioned only on main.

**Linear alternative.** With no such merge, a clear tip stack starts at `A`, followed by a test fixup. Its one candidate is the parent of `A`, not the parent of the fixup. An ambiguous boundary leaves the named base in place without a candidate comparison. An empty, non-ancestral or non-narrowing comparison also retains the original scope without testing another candidate.

<a name="draft-scope"></a>

## Assigning behavior and choosing one title

| Change | Suggested title |
| --- | --- |
| New resource with required List support | ``New Resource: `{{NAME}}` `` |
| New standalone data source | ``New Data Source: `{{NAME}}` `` |
| List support for an existing resource | ``New List Resource: `{{NAME}}` `` |
| Existing resource adds a property | `` `{{NAME}}` - add support for the `{{PROPERTY}}` property`` |

For a new resource and same-name data source, the combined title uses a literal pipe: ``New (Data Source|Resource) - `{{NAME}}` ``. A generic `fix bug` becomes a concrete title such as ``Data Source: `{{NAME}}` - correctly populate `{{PROPERTY}}` ``. A documentation-only change uses `Docs:`; a contributor guide uses `Contributing:`.

**Connected changes.** Two packages use the same changed helper to support retention settings. A resource now clears removed retention periods and overrides on update; a same-name data source now exports the effective retention period. The update payload shows both explicit removals, although polling observes only the override. The draft attributes both removals to resource update and the output to data source read. It does not claim new compatibility through an unchanged ID path. Two unrelated changes with no common user outcome instead stop before title selection.

**Separate paths.** Resource A retries a conflict during creation and then waits. Resource B waits on create, update and delete. Only A retries. An import-only guard does not protect creation. A proven fix for premature success takes title precedence over an enhancement; both PR types apply. A mechanical poller refactor alone establishes neither a bug fix nor a separate feature.

**Supporting work.** A new Action with its registration and an SDK update needed only for that Action gets one Action title and `New Feature`. A standalone SDK upgrade instead names the SDK and version change, not `upgrade sdk`, and gets `Enhancement`.

<a name="draft-evidence"></a>

## Checking the whole item

A test file changed. Its diff adds a scenario updating retention from 7 to 30 days and checking the resulting value. With no supplied result, the Testing helpers are:

```markdown
<!-- Helper: The new acceptance test updates retention from 7 to 30 days and checks the new value. -->
<!-- Helper: No test execution result was supplied. -->
```

An objective coverage-only box can be checked for that scenario. A combined coverage-and-pass box stays blank until a successful result for the relevant command is supplied. Even then, `I ran the tests locally` stays blank. A changed copyright line, pure move or deletion supports no new coverage claim, even alongside a reported passing run.

If both a resource and lookup change, a documentation update for only the resource leaves an objective all-pages item blank. Matching changes for both can support it, but not a personal acknowledgement of documentation quality. A title suggestion does not establish that the contributor wrote an explanation.

**Changed template.** A moved `Test results` section still gets the testing facts. A new checkbox combining execution with an unfamiliar certification stays untouched. A removed checkbox is not recreated. A pre-checked box and an existing helper-like comment survive reversal. With no evidence about security controls, the security section is unchanged. If `AI Assisted` becomes `I disclosed all AI assistance`, the new box stays blank. The helper identifies its own assistance, leaving the explanation, rationale, user impact and full disclosure, including use for PR responses, to the contributor.

<a name="draft-changelog"></a>

## Reporting file status

For an enhancement with a committed placeholder in a file-based checkout:

```markdown
<!-- Helper: This enhancement requires a changelog entry. The committed placeholder `.changelog/0.hcl` needs to be renamed once the PR number is known. -->
```

| Different evidence | How the annotation changes |
| --- | --- |
| Committed `123.hcl`, current PR confirmed as 123 | Report the matching committed file, not a validation result. |
| The placeholder is renamed locally to `123.hcl` | Committed placeholder; pending rename, not a committed numbered entry. |
| A numbered file is staged or untracked only | Local only. A related issue numbered 123 does not confirm the current PR number. |
| Committed `123.hcl`, current PR explicitly identified as 124 | Report the mismatch. Report pending edits or local deletion separately from the committed version. |
| A committed deletion is the only change under `.changelog` | Report the deletion, not a present entry. |
| User-facing fix with tests and docs but no changed entry | Entry required; none observed in the change-set. Drafting continues. |
| Explicit breaking impact | Check the existing breaking option and report normal file status, not a maintainer waiver. |
| Documentation only | No entry required; the personal exemption box stays blank. |
| Old request for body entries or unclear new wording | Original text remains untouched. No proposed changelog text or inferred file requirement. |

<a name="draft-references"></a>

## Separating PR relationships from issues

The contributor confirms a prerequisite and a related PR. An accepted subject says `Fixes #125 (#126)`. With the original placeholder still present, the relevant excerpts are:

```markdown
## Description

<!-- Helper: Depends on PR #123 for the SDK update. -->
<!-- Helper: Related to PR #124 for the corresponding data source. -->

## Related Issue(s)

Fixes #0000
<!-- Helper: Fixes #125 -->
```

The trailing number adds nothing. An explicit `Related issue #125` instead produces `<!-- Helper: Related issue #125 -->` without a closing keyword. A PR alone, a bare number, or a reference only in discarded history leaves `<!-- Helper: No related issue was confirmed. -->` beside the original placeholder. With no confirmed PR relationship there is no PR helper.

<a name="draft-output"></a>

## Verifying and rendering

An ordinary handoff uses the selected named ref, even when a raw commit would pass the schema. In the [merge example][draft-selection], a different full-length ID in either base field fails even if both returned IDs match each other. A 41-character hash, a different branch or worktree, a stale `head`, a v2 body or an extra notes field also fails. The entry point emits only its invalid-payload stop, never a partial title or success footer.

Here a miniature checkout template already contains a triple-backtick example. The outer fence is longer. Removing the two inserted comments and reverting only the two changed markers restores that template, including the example. A rewritten URL or unsupported mark fails verification even in a schema-valid string.

`````markdown
## Suggested PR Title

```text
`{{NAME}}` - add support for the `{{PROPERTY}}` property
```

## Annotated PR Template

````markdown
## Description

<!-- Helper: `{{NAME}}` now accepts `{{PROPERTY}}` at creation. -->

```hcl
# Existing template example
```

- [x] Enhancement

## AI Assistance Disclosure

- [x] AI Assisted
<!-- Helper: This helper suggested a title and annotated the PR template with branch evidence. -->
````

Preflight complete: yes
Skill used: pr-description
`````

<!-- Internal Section Anchors -->

[draft-selection]: #draft-selection

<!-- PR-DESCRIPTION-EOF -->
