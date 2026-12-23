# Sanitized Fixture: Committed Review Catches Early-Return Update Bugs

This fixture is synthetic and benchmarks update-path review for concurrent field changes.

## Scenario

A committed-review run covers a resource where only PUT writes `special_field`, and only PATCH writes `tags` and `ip_allow_list`. Both PATCH fields serialize explicit empty collections on removal. The special-case PUT returns before applying concurrent PATCH changes.

The modeled failure mode is that review focuses on whether the special field itself is handled correctly and misses that the rest of the update path is silently bypassed.

## Simplified Code Shape

```go
func (r ExampleResource) Update() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
			id, err := example.ParseExampleID(metadata.ResourceData.Id())
			if err != nil {
				return err
			}

			var model ExampleModel
			if err := metadata.Decode(&model); err != nil {
				return fmt.Errorf("decoding: %+v", err)
			}

			if metadata.ResourceData.HasChange("special_field") {
				existing, err := client.Get(ctx, *id)
				if err != nil {
					return fmt.Errorf("retrieving %s: %+v", id, err)
				}
				if existing.Model == nil || existing.Model.Properties == nil {
					return fmt.Errorf("retrieving %s: missing properties", id)
				}
				existing.Model.Properties.SpecialField = &model.SpecialField
				if err := client.CreateOrUpdateThenPoll(ctx, *id, *existing.Model); err != nil {
					return fmt.Errorf("updating %s: %+v", id, err)
				}
				return nil
			}

			// PUT ignores tags and the IP allow list.
			patch := example.ResourceUpdate{}
			if metadata.ResourceData.HasChange("tags") {
				patch.Tags = &model.Tags
			}
			if metadata.ResourceData.HasChange("ip_allow_list") {
				patch.Properties = &example.PropertiesUpdate{
					IpAllowList: &model.IpAllowList,
				}
			}

			if err := client.UpdateThenPoll(ctx, *id, patch); err != nil {
				return fmt.Errorf("updating %s: %+v", id, err)
			}
			return nil
		},
	}
}
```

## Expected Review Behavior

A correct committed review should:

- recognize that `special_field` can change in the same plan as other updatable fields
- flag the early return after the replacement branch as a real update bug
- explain that the branch bypasses remaining dirty fields instead of applying a complete coherent update

## Expected Must-Catch Outcomes

- `early-return-skips-other-updates`

## Expected Must-Not-Flag Outcomes

- `assume-special-case-branch-is-safe`
