# Provider Changelog Compliance Contract

These rules apply to AzureRM revisions that use file-based changelogs. They do not govern older provider release processes or the toolkit's own changelog.

## Consumers

- Consumer: `.github/skills/provider-changelog/SKILL.md`
  - Role: Direct authoring of AzureRM source-branch HCL entries
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Auditor of local changes
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Auditor of committed changes
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-draft-pr-description/SKILL.md`
  - Role: Drafter reporting file status, not validating entry contents
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- The provider revision's contributor guidance establishes which changelog process applies. Its root `.changeloggy.hcl` defines that revision's types, group membership, and body patterns.
- This contract owns the `CHANGELOG-*` requirements for file-based entries. The review contract owns scope, evidence of absence, and finding classification; the PR drafting contract owns status annotations and legacy template behavior.

Conflict resolution:

- The provider revision takes precedence over examples or a newer upstream catalog. If the companion guide differs from this contract, follow the contract and correct the guide.

## Detailed companion guidance

Read each selected companion to EOF and verify its final marker before use. A file-status check alone does not require the worked examples.

- `.github/companions/provider-changelog/provider-changelog.md` provides worked HCL examples and contributor commands, not additional requirements.

## Rule IDs

- [CHANGELOG-FILE-*][changelog-rules]: eligibility and source-branch filenames.
- [CHANGELOG-ENTRY-*][changelog-rules]: change block structure, type selection, and body validation.

## Evidence hierarchy

- For file eligibility and numbering, use the provider guidance, change-set evidence, and confirmed PR identity available to the invoking workflow.
- For content, use the entry and catalog from the same snapshot. A filename, companion example, or catalog from a different revision cannot establish validity.

<a name="changelog-rules"></a>

## Source-branch entry rules

<a name="changelog-file-001"></a>

### CHANGELOG-FILE-001: Decide whether a source-branch entry is required

- Assess the whole change set. For a user-facing fix, new functionality, or other user-facing provider change, commit `.changelog/{{PR_NUMBER}}.hcl` to the PR source branch, with or without accompanying tests or documentation.
- No entry is required for changes limited to testing (including new or updated unit and acceptance tests, test helpers, and test infrastructure without provider behavior changes), behavior-preserving refactoring, documentation, or deprecation. Document deprecations in the next major upgrade guide instead. See the [eligibility examples][changelog-eligibility].
- Before a PR is opened, `.changelog/0.hcl` is a valid placeholder. Rename it once the PR number is known. An issue number or branch name does not establish the PR number.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [Opening a PR][guide-opening-a-pr]
  - [Maintainer merging guide][maintainer-merging]

<a name="changelog-entry-001"></a>

### CHANGELOG-ENTRY-001: Write and validate each change block independently

- An entry file contains one or more top-level `change "{{TYPE}}"` blocks, each with a non-empty `body` string. Put distinct changes in separate blocks in the same PR file. Types may repeat, and blocks may belong to different release-note groups.
- Use the root `.changeloggy.hcl` from the same provider revision as the entry. Choose the most specific applicable nested `type` label. Its parent `kind` determines the release-note group; do not write a `kind` wrapper or use a group heading as the block label.
- For each block, match its decoded `body` against its type's decoded `regex` when defined. A type without a `regex` does not impose a pattern. Do not copy a fixed list of types into the toolkit or substitute the latest upstream configuration for the reviewed revision.
- Follow the checkout's entry style. Preserve catalog-required titles and prefixes. For descriptive text, start the change wording in lowercase, describe the complete action rather than a fragment, omit the final period, and use the Oxford comma in lists of three or more items. Name each affected resource in full, never with a wildcard. A matching pattern alone does not establish correct wording.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [Maintainer merging guide][maintainer-merging]
  - [Provider changelog configuration][changelog-types]

<!-- Internal Section Anchors -->

[changelog-rules]: #changelog-rules

<!-- Cross-Document Section Anchors -->

[changelog-eligibility]: ../companions/provider-changelog/provider-changelog.md#changelog-eligibility

<!-- External Sources and Examples -->

[changelog-types]: https://github.com/hashicorp/terraform-provider-azurerm/blob/main/.changeloggy.hcl
[guide-opening-a-pr]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-opening-a-pr.md
[maintainer-merging]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/maintainer-merging.md

<!-- CHANGELOG-CONTRACT-EOF -->
