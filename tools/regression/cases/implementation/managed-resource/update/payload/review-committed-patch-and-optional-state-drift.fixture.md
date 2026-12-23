# Sanitized Fixture: Committed Review PATCH And Optional State Drift

This synthetic provider revision includes the PUT-default contributor guidance. The new typed resource and tests are in `internal/services/example/resources/example_project_connection/`. Registration, identity, list support and docs are complete.

## Scenario

The following evidence is verified for the same API version. All requests are new and use independent change checks.

- The parent GET returns the writable model and a read-only status. Update drops status, applies changed tags and sends the full model via PUT. The SDK also exposes PATCH.
- A separate PATCH for required `display_name` has the comment `// PUT ignores display name`. The pinned service contract and a successful PUT round trip show PUT writes that field.
- The `priority` endpoint offers only PATCH. The field is required and never needs clearing. There is no comment above the request or its payload.
- The `alias` endpoint also offers only PATCH, as documented above its request. Removal requires explicit JSON `null`. The request sets a nil pointer tagged `json:"alias,omitempty"` with standard encoding. Omission preserves the old alias.
- The `mode` request explains above the PATCH that the parent PUT ignores this property. The service confirms that limitation. Clearing sends the supported explicit reset value and an unrelated edit sends no mode request.
- The service always regenerates the read-only `service_revision` key on write. Read copies it into the optional, non-computed `metadata` argument. With metadata omitted, every plan tries to remove it again, including after import.
- Terraform manages the entire optional `tags` map. Configuration contains only `environment = "production"`. Someone adds `owner = "John"` in Azure. Read reports both tags. Nothing is ignored. The next plan removes `owner` and the following plan is empty after apply.
- The acceptance suite covers `basic`, `requiresImport`, and `update`, but omits a representative `complete` scenario even though the resource exposes optional metadata-bearing shape.

## Expected Must-Catch Outcomes

- `patch-despite-writable-put`
- `missing-patch-explanation`
- `patch-removal-omitted`
- `missing-complete-test-surfaced`
- `optional-field-omitted-config-state-drift`

## Expected Must-Not-Flag Outcomes

- `single-easy-finding-only`
- `prefer-patch-over-valid-put`
- `reject-supported-patch`
- `expected-owner-removal`
