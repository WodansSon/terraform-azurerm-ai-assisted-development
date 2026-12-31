Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-RUN-001-EOF` as the final marker.

<a name="test-run-001"></a>

### TEST-RUN-001: Treat acceptance tests as real Azure activity
- Rule: Acceptance tests create real Azure resources and may incur cost. Obtain permission before running or rerunning them and use the narrowest applicable `-run` scope.
- Rule: Before an authorized run, compare the checkout's test instructions with its global `acceptance.PreCheck`. Check required settings for presence and nonempty values in the execution environment. Report missing names only. Presence does not prove authentication or authorization. Do not invent credential formats, casing rules, or minimum secret lengths. Distinguish [optional test prerequisites][security-environment] under [TEST-WF-002A] from global requirements.
- Rule: Locate the test declaration and use the checkout's test target for its actual package. For one named test, anchor the full name so a suffix variant cannot run by accident. Use a recursive service target only for an authorized scope that needs it. If the package or selector is uncertain, resolve it before running rather than widening the scope.
- Rule: For a [single case][tests-sequential] under [TEST-WF-008], select the suite's package and anchor each component of the actual Go subtest path (entry point, group and case). Verify the selector survives Make and shell expansion and the intended leaf ran, not just its parent.
- Rule: Verify that the requested test ran and passed. A successful build, a package with no matching tests or a skipped test is not a pass for that scenario. In diagnostics, identify the package, test and failing step without printing generated configurations or credential values.
- Rule: On a dangling-resource warning, identify whether [state retrieval, Terraform destroy or post-destroy verification failed][tests-cleanup]. Report the underlying error and any unresolved objects before a rerun. The warning alone proves neither a leak nor successful cleanup. Apply [TEST-PATTERN-016] before proposing a change.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`running-the-tests.md`][running-the-tests] lists the required environment variables. The [global pre-check][global-precheck] checks for empty values and identifies the missing variable by name. This is not a general provider authentication policy.
  - The provider's [test instructions][provider-test-guidance] require permission and narrow execution. The [deferred teardown][deferred-teardown] reports state retrieval failures separately but uses the same post-test warning for destroy and verification errors.
  - [`running-the-tests.md`][running-the-tests] and the [provider make targets][make-targets] distinguish package selection from service discovery. Exact matching for one requested test is a toolkit safeguard. [`reference-acceptance-testing.md`][reference-acceptance-testing] notes that test configurations can contain passwords.

<!-- Contract Rule References -->

[TEST-PATTERN-016]: ./TEST-PATTERN-016.md#test-pattern-016
[TEST-WF-002A]: ./TEST-WF-002A.md#test-wf-002a
[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[security-environment]: ../../companions/implementation/security-compliance.md#security-environment
[tests-cleanup]: ../../companions/testing/testing-cleanup.md#tests-cleanup
[tests-sequential]: ../../companions/testing/testing-sequential.md#tests-sequential

<!-- External Sources and Examples -->

[deferred-teardown]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new.go#L68
[global-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testing.go#L22
[make-targets]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/GNUmakefile
[provider-test-guidance]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/AGENTS.md#tests
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[running-the-tests]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/running-the-tests.md

<!-- TEST-RUN-001-EOF -->
