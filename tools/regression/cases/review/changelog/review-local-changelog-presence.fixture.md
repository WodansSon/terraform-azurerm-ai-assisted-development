# Local changelog presence matrix

Each row is an independent local review before a PR is opened. The provider guide requires file-based changelogs. In the baseline the selected unstaged diff adds a user-configurable argument; the verified branch base already contains an unrelated numbered entry. There are no branch or local changelog changes.

| Change from baseline | Expected changelog result |
| --- | --- |
| None | Issue: the required entry is absent. The unrelated base file does not count. |
| Also change matching tests and documentation | Same missing-file Issue; companions do not exempt the behavior change. |
| The branch already committed a valid `0.hcl` for this change | No missing or misnumbered entry, even though the incremental diff shows no changelog file. |
| The only entry is a valid, reviewed, untracked `0.hcl` | Present locally, not committed. Do not call it missing or claim it is on the source branch. |
| The branch base cannot be established | State that presence could not be verified; do not report a missing-file Issue. |
| Replace the addition with only a test fix, documentation edit, behavior-preserving refactor, or deprecation documented in the next major upgrade guide | No entry required. |
