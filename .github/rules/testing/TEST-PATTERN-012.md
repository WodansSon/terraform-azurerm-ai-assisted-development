Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-012-EOF` as the final marker.

<a name="test-pattern-012"></a>

### TEST-PATTERN-012: Callback-based Azure pollers need explicit deadlines in acceptance setup helpers
- Rule: In a `CheckWithClientForResource`, `CheckWithClientWithoutResource`, or `CheckWithClient` [callback that starts and polls an Azure operation][tests-client-setup], derive a child context from the supplied `ctx` with `context.WithTimeout` or `context.WithDeadline`. Choose a bound appropriate to the operation, `defer cancel()`, and pass the child to the polling helper. Do not detach the operation from provider cancellation.
- Rule: Diagnose quota exhaustion separately from a missing polling deadline. For competing tests apply [TEST-WF-008]. `go test -parallel=1` limits parallel tests within one test binary, not across packages or independent runs.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `internal/acceptance/steps.go` passes `client.ClientStopContext()` and an `sdk.ClientProvider` to `ClientCheckFunc`; `CheckWithClient` delegates to `CheckWithClientForResource`. The stop context has no guaranteed deadline.
  - The provider's vendored `go-azure-sdk/sdk/client/resourcemanager/client.go` checks `ctx.Deadline()` in `NewRequest`; `sdk/client/pollers/poller.go` also checks it in `PollUntilDone`.
  - `internal/services/resource/resources/resource_group/resource_test.go` (`createNetworkOutsideTerraform`) obtains the service client via `networkclient.From(clients)` and passes a timeout child of the callback context to `CreateOrUpdateThenPoll`.
  - `go help testflag` distinguishes `-parallel` within a test binary from `-p` across packages in one `go test` invocation.

<!-- Contract Rule References -->

[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-client-setup]: ../../companions/testing/testing-client-setup.md#tests-client-setup

<!-- TEST-PATTERN-012-EOF -->
