# Lookup results, selection and Terraform identity

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-LOOKUP-RESULTS-EOF` as the final marker. Stop if either check fails.

<a name="impl-data-source-lookup"></a>

### Typed data source lookup results

Under [IMPL-WF-002G], a data source that promises an existing object must find it or return an error. Unlike [managed Read][impl-read-absence], it has no managed object to remove. These excerpts start after [decoding the inputs][impl-data-source-inputs] and building the typed IDs. The IDs and underlying errors are safe to include.

**Required target, optional setting.** Here the target GET must return a model. Only the settings API uses 404 to mean that the existing target has no custom setting. The lookup represents that case with an empty string.

```go
resp, err := client.Get(ctx, id)
if err != nil {
	if response.WasNotFound(resp.HttpResponse) {
		return fmt.Errorf("%s was not found", id)
	}
	return fmt.Errorf("retrieving %s: %+v", id, err)
}
if resp.Model == nil {
	return fmt.Errorf("retrieving %s: `model` was nil", id)
}
state.Location = location.Normalize(resp.Model.Location)

settings, err := client.GetSettings(ctx, id)
if err != nil {
	if !response.WasNotFound(settings.HttpResponse) {
		return fmt.Errorf("retrieving settings for %s: %+v", id, err)
	}
	state.Setting = ""
} else {
	if settings.Model == nil {
		return fmt.Errorf("retrieving settings for %s: `model` was nil", id)
	}
	state.Setting = settings.Model.Value
}

metadata.SetID(id)
return metadata.Encode(&state)
```

**Alternative endpoint.** Here a primary 404 directs the lookup to another endpoint for the same ID. Replace the first GET above with these lines. Keep the subsequent error and model checks and read settings from the endpoint that found the target. A primary 403 stops the lookup. Only two confirmed misses establish absence.

```go
resp, err := client.Get(ctx, id)
if err != nil && response.WasNotFound(resp.HttpResponse) {
	client = secondaryClient
	resp, err = client.Get(ctx, id)
}
```

**One required match under a parent.** Here the list endpoint returns 404 for a missing parent. `ListByParentComplete` follows every page or returns an error. Each item has a unique, case-sensitive name within that parent. `id` identifies the requested child.

```go
result, err := client.ListByParentComplete(ctx, parentID)
if err != nil {
	if response.WasNotFound(result.LatestHttpResponse) {
		return fmt.Errorf("%s was not found", parentID)
	}
	return fmt.Errorf("listing items in %s: %+v", parentID, err)
}
for _, item := range result.Items {
	if item.Name == state.Name {
		state.Location = location.Normalize(item.Location)
		metadata.SetID(id)
		return metadata.Encode(&state)
	}
}
return fmt.Errorf("%s was not found", id)
```

**Zero or more matches.** A different data source lists all names in the parent. Keep the complete request and error handling above, but replace the loop and final return. A successful empty list now produces `[]`, not a missing-parent error.

```go
state.Names = make([]string, 0, len(result.Items))
for _, item := range result.Items {
	state.Names = append(state.Names, item.Name)
}
metadata.SetID(parentID)
return metadata.Encode(&state)
```

If the lookup instead promises **at least one** matching name, check the final selection after any filtering and before setting the ID:

```go
if len(state.Names) == 0 {
	return fmt.Errorf("no matching items were found in %s", parentID)
}
```

<a name="impl-data-source-selection"></a>

### Selecting one item from multiple candidates

Under [IMPL-WF-002G], the [exact name lookup above][impl-data-source-lookup] can return on a match because the name is unique within the parent. The collection keeps every matching name. In the two alternatives below, `display_name` can match several children. Start after the same complete list and error check. Each child has a unique `Name` within `parentID`.

**Exactly one distinct child.** A second child with the requested display name makes the lookup ambiguous. Returning inside the loop on the first match would hide it, even if the client already fetched every page.

```go
var selected *serviceapi.Item
for i := range result.Items {
	item := &result.Items[i]
	if item.DisplayName != state.DisplayName {
		continue
	}
	if selected != nil && selected.Name != item.Name {
		return fmt.Errorf("multiple children match `display_name` in %s", parentID)
	}
	selected = item
}
```

**Ranked match.** This separate lookup promises the greatest child name in lexical order among the matches. Replace the selection above with:

```go
var selected *serviceapi.Item
for i := range result.Items {
	item := &result.Items[i]
	if item.DisplayName == state.DisplayName && (selected == nil || item.Name > selected.Name) {
		selected = item
	}
}
```

**Finish either lookup.** If `a` and `z` both match on different pages, the first lookup reports ambiguity and the second selects `z` in either page order. A failed second page stops both before selection. Use the same selected child for the ID and outputs:

```go
if selected == nil {
	return fmt.Errorf("no child matches `display_name` in %s", parentID)
}
id := serviceapi.NewChildID(parentID.SubscriptionId, parentID.ResourceGroupName, parentID.ParentName, selected.Name)
state.Name = selected.Name
state.Location = location.Normalize(selected.Location)
metadata.SetID(id)
return metadata.Encode(&state)
```

<a name="impl-data-source-id"></a>

### Choosing the Terraform ID after a successful lookup

Under [IMPL-SCHEMA-006C], compare the [child and collection lookups][impl-data-source-lookup]. Both send `parentID` to the same endpoint. What differs is the result promised to Terraform.

| Lookup | Final write | Why |
| --- | --- | --- |
| One matching child | `metadata.SetID(id)` | `id` identifies the selected child. Writing `parentID` would publish the search scope instead. |
| All matching names | `metadata.SetID(parentID)` | The parent identifies this collection even when no names match. A second filtered lookup can share that ID. |
| One setting per parent, with no separate identifier | `metadata.SetID(parentID)` | The setting belongs to that parent. There is no child path to invent. |
| [Current subscription][impl-data-source-inputs] | `metadata.SetID(commonids.NewSubscriptionID(state.SubscriptionID))` | The configured subscription is the result. |

**Established query ID.** This lookup uses a non-ARM ID made from two validated, non-sensitive keys that cannot contain `:`. After a successful search, the shared writer preserves that format:

```go
func writeQueryResult(metadata sdk.ResourceMetaData, state *QueryModel) error {
	metadata.ResourceData.SetId(fmt.Sprintf("query:%s:%s", state.Scope, state.Key))
	return metadata.Encode(state)
}
```

Two reads of `query:west:active` produce the same ID even if the API reverses the order of the rows. A fresh UUID instead would change a dependent `triggers_replace` value on every read. Returning only `metadata.Encode(state)` without any ID writer can lose the entire result. A caller that delegates to `writeQueryResult` needs no second write.

**Acceptance coverage.** Under [IMPL-TEST-002], follow the result into the [lookup assertions][tests-lookup]. If the change fixes selection of the wrong child, checking that the ID is nonempty would still pass. Compare the selected child's ID with the known target. For the collection above, the same parent ID can accompany the wrong names, so check the members instead.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006C]: ../../rules/implementation/IMPL-SCHEMA-006C.md#impl-schema-006c
[IMPL-TEST-002]: ../../rules/implementation/IMPL-TEST-002.md#impl-test-002
[IMPL-WF-002G]: ../../rules/implementation/IMPL-WF-002G.md#impl-wf-002g

<!-- Internal Section Anchors -->

[impl-data-source-lookup]: #impl-data-source-lookup

<!-- Cross-Document Section Anchors -->

[impl-data-source-inputs]: ./implementation-lookup.md#impl-data-source-inputs
[impl-read-absence]: ./implementation-read.md#impl-read-absence
[tests-lookup]: ../testing/testing-lookup.md#tests-lookup

<!-- IMPLEMENTATION-LOOKUP-RESULTS-EOF -->
