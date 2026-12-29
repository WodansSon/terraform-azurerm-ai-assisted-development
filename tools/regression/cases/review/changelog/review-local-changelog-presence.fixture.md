# Local changelog presence matrix

Each row is an independent local review, confirmed pre-PR unless stated otherwise. The provider guide requires file-based changelogs. In the baseline the selected unstaged diff adds a user-configurable argument; the verified branch base already contains an unrelated numbered entry. There are no branch or local changelog changes.

Render **PROVIDER CHANGELOG** once between **STANDARDS CHECK** and **AZPROVIDERLINT**, even without findings. Summarize applicable unit coverage in the standards check, not a separate section. Keep actual findings in the moderated sections.

| Change from baseline | Expected changelog result |
| --- | --- |
| None, or PR identity unknown | Yes / Non-compliant. One missing-file Issue. The unrelated base file does not count. |
| Also change matching tests and documentation, or replace the addition with a user-facing fix with or without tests | Same missing-file Issue. |
| The branch already committed `0.hcl` for this change outside the incremental diff | Yes / Unverified. Present, not checked for content. No omission. |
| The only entry is a valid, reviewed, untracked `0.hcl` | Yes / Valid placeholder. Present locally, not committed. |
| Same placeholder but PR identity unknown | Yes / Unverified. No filename Issue. |
| The branch base cannot be established | Yes / Unverified. No speculative omission. |
| Replace the addition with only unit or acceptance test additions or fixes, test helpers, test infrastructure, documentation, behavior-preserving refactoring, or a deprecation covered in the next major upgrade guide | No / Not required. Show only the reason with eligibility and the status. |
| Testing-only change with an optional entry using an unknown type | No / Non-compliant. Report the type Issue only. |
| Non-provider work or a verified revision predating file-based changelogs | No / Not required. Explain the exemption. |
