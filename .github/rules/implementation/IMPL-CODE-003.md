Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-CODE-003-EOF` as the final marker.

<a name="impl-code-003"></a>

### IMPL-CODE-003: Use the provider revision's copyright policy
- Rule: Check [header applicability][impl-copyright] for every file created, modified or reviewed, even without a header diff. Use the target revision's `.licenserc.yaml`: the path must match `header.paths` and not `header.paths-ignore`. Check the destination of a move. Deleted files need no header. Exclusion removes the requirement; it does not itself prohibit a header.
- Rule: For covered new files and missing headers, use `header.license.content`, including its year, in the file type's comment syntax at the start of the file. Preserve required leading directives. Validate existing headers against the full `header.license.pattern`, not literal equality with `content`. Preserve accepted years.
- Rule: For revisions predating `.licenserc.yaml`, follow their own copyright tooling and contributor guidance. If evidence is unavailable, identify the gap rather than borrowing another revision's policy.
- Reviewer behavior: Compare the selected snapshot and its policy with the base. Name the files with violations introduced by the change. For missing headers recommend the revision's supported fix, then verification. For malformed headers identify the correction and verification; do not assume the missing-header command repairs them. Never run fixes during review or recommend `make generate` for headers.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [Best practices][best-practices] directs contributors to add missing headers and retain the year on existing headers.
  - [The provider license configuration][license-config] defines coverage, the template for missing headers and the accepted pattern. [CI][header-ci] and the [make targets][header-targets] distinguish adding missing headers from checking them. Applying the check across toolkit workflows is a local safeguard.

<!-- Cross-Document Section Anchors -->

[impl-copyright]: ../../companions/implementation/implementation-guide.md#impl-copyright

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[header-ci]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.github/workflows/pr-checks-combined.yaml#L134-L152
[header-targets]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/GNUmakefile#L234-L240
[license-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/main/.licenserc.yaml

<!-- IMPL-CODE-003-EOF -->
