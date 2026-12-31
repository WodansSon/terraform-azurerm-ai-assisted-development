Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-014-EOF` as the final marker.

<a name="test-pattern-014"></a>

### TEST-PATTERN-014: Keep coverage for the supported side of a next-major transition
- Rule: For a rename that exposes the replacement now, use the new name in normal configurations in both modes. Retain one [compatibility configuration][tests-transitions] that uses the old name in current-major mode and switches to the replacement in next-major mode. Prefer switching the configuration, not the test. A skipped scenario does not exercise the replacement.
- Rule: For a resource or data source scheduled for removal, retain applicable tests outside next-major mode while the Azure API still supports provisioning. If the API can no longer provision the test object, remove the obsolete tests rather than keeping permanently skipped coverage.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] describes test handling under `Breaking Schema Changes and Deprecations` and `Removing Resources or Data Sources`.

<!-- Cross-Document Section Anchors -->

[tests-transitions]: ../../companions/testing/testing-regression.md#tests-transitions

<!-- External Sources and Examples -->

[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md

<!-- TEST-PATTERN-014-EOF -->
