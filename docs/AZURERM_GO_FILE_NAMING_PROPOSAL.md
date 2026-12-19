# Proposal: Naming Go files in the AzureRM provider

*A proposal for discussion, not current AzureRM policy.*

## Introduction

One of the things I have appreciated about the move to individual resource packages is how much easier it is to find my way around a service I have not worked on before. If I am looking into an issue with how a managed resource reads from Azure, I have a pretty good idea where to start when I see `r_read.go`.

I would like to discuss whether we could get the same benefit for some of the other code that now lives alongside the managed resource.

## What prompted this proposal?

I started looking into this while working on tooling to help contributors write and review AzureRM code. I was trying to work out which parts of the contributor guidance applied to a particular Go file. That led me back to a question I also have when making a change myself: **if I need to split some code out of `data_source.go`, what would the maintainers expect me to call the new file?**

For a managed resource, the [contributor guide](https://github.com/hashicorp/terraform-provider-azurerm/blob/main/contributing/topics/high-level-overview.md) gives me examples such as `r_schema.go` and `r_read.go`. For a data source, I know where to start, but I found less guidance on what to do as the implementation grows. Looking at other services for a precedent only gets me so far.

The example that brought this home for me was the Kubernetes Cluster add-on code. At first glance, I would have called the file `r_addons.go`. It contains the managed resource's schema and the functions that expand and flatten the add-ons. The data source even has its own flattening function. What I missed at first was that the data source also calls some of the helpers in that same file.

That matters if I am reviewing a fix described as a change to the managed resource. A name like `shared_addons.go` would prompt me to look at the data source as well. I still need to check the callers, but I have a better idea of where to look and which tests might be relevant.

## What I am proposing

I would like to build on the existing `r_` convention. If I were splitting out the code that maps an API response to Terraform state, I would call the file `ds_flatten.go` if only the data source used it, `r_flatten.go` if only the managed resource used it, and `shared_flatten.go` if both used it.

That is the part I would like us to agree on. Whether the code warrants a separate file in the first place is a decision I would leave with the people working on that implementation. Azure services differ considerably, and I would not want a naming convention to dictate how we structure every resource or give contributors a reason to rename files in an otherwise unrelated PR.

I have included [a package example][naming-example] and [examples from the provider][naming-adoption] to show where I think this would help and where I would leave things as they are.

## 1. Core naming convention

I would keep the familiar entry points, such as `resource.go` and `data_source.go`, and continue to use lowercase `snake_case`. For any additional files, my starting point is **what does the directory already tell me?**

| Package | What the directory tells you | What the filename adds |
| --- | --- | --- |
| `resources/{name}/` | The Azure object, but not which Terraform implementation uses the code | Who uses the code and what it does: `r_schema.go`, `ds_schema.go`, `shared_validation.go` |
| `actions/{name}/` | The individual Action | Responsibility: `invoke.go`, `schema.go` |
| `internal/provider/function/` | The implementation type, but not which function | Function name and, for a separate file, responsibility: `parse_resource_id.go`, `parse_resource_id_validation.go` |
| A [service package][naming-infrastructure] such as `validate/` | The responsibility | Purpose: `server_name.go` |

The distinction between a resource package and an Action package is intentional. A resource package can start with just a data source and gain a managed resource later. Calling the first schema file `ds_schema.go` leaves room for `r_schema.go` without asking the next contributor to rename anything. In a package dedicated to a single Action, `schema.go` already tells me what I need to know.

In a resource package that gives us `{ownership}_{responsibility}.go`. Where several files do similar work, a little more detail helps. For example, `r_expand.go` might be fine for most of a resource, with `r_expand_network.go` covering a particularly involved network configuration.

### Why I would name a poller for what it waits for

When a resource has one custom poller, `r_poller.go` might seem quite adequate. Suppose the poller waits for creation to complete and a later change introduces a different wait during deletion. The contributor adding the second poller now has to decide whether to rename the first one or leave the two files with different naming conventions.

For that reason, I would include the operation or condition in the name of every dedicated poller file from the outset. `r_poller_create.go` and `r_poller_delete.go` work well for separate operations. Where several implementations wait for the same condition, `shared_poller_availability.go` describes that more accurately. The same idea gives us `poller_completion.go` in an Action package and `replication.go` in `custompollers/`.

One detail worth bearing in mind when choosing a name is that Go treats endings such as `_linux.go`, `_windows.go` and `_arm.go` as [build constraints](https://pkg.go.dev/cmd/go#hdr-Build_constraints), even before `_test.go`. I would reserve those endings for code intended to compile only for that target. There is a [Kubernetes Cluster example][naming-profiles] below.

## 2. Suggested prefixes

These are the five prefixes I think we need in resource packages. They describe which Terraform implementation uses the code, regardless of the SDK it uses. The tables that follow are examples of names for files we decide to create, rather than a list of files I would expect to find in every package.

| Prefix | Meaning |
| --- | --- |
| `r_` | Managed resource |
| `ds_` | Data source |
| `l_` | List resource |
| `e_` | Ephemeral resource |
| `shared_` | Code used by more than one implementation in the same package. For [reuse across packages][naming-reuse], the service package provides the context. |

## 3. Managed resources

This is where I would change the least. The existing split makes it easy to find a lifecycle operation. I would carry that through to the files we sometimes add alongside those operations, such as validation and request mapping.

| Responsibility | Filename |
| --- | --- |
| Resource definition | `resource.go` |
| Arguments and attributes | `r_schema.go` |
| State models | `r_models.go` |
| Lifecycle | `r_create.go`, `r_read.go`, `r_update.go`, `r_delete.go` |
| Import and Resource Identity helpers | `r_import.go`, `r_identity.go` (subject to [how identity tests are generated][naming-generated]) |
| `CustomizeDiff` and diff suppression | `r_customizediff.go`, `r_diff_suppress.go` |
| Build API requests and map responses to state | `r_expand.go`, `r_flatten.go` |
| Validation | `r_validation.go`, `r_validation_encryption.go` |
| Custom pollers | `r_poller_create.go`, `r_poller_delete.go`, `r_poller_replication.go` |
| Client, constants and helpers | `r_client.go`, `r_constants.go`, `r_helpers.go` |

## 4. Data sources

The managed resource and its data source can both have a `Read` method and return quite different information. Having `ds_read.go` alongside `r_read.go` would let me go straight to the lookup I am interested in.

| Responsibility | Filename |
| --- | --- |
| Data source definition | `data_source.go` |
| Schema and models | `ds_schema.go`, `ds_models.go` |
| Lookup | `ds_read.go` |
| Build lookup requests and map results to state | `ds_expand.go`, `ds_flatten.go` |
| Validation, client, constants and helpers | `ds_validation.go`, `ds_client.go`, `ds_constants.go`, `ds_helpers.go` |

## 5. List resources

For a small list resource, I would be quite happy to see the whole implementation in `list.go`. If the query or filtering grows more involved, the `l_` prefix would distinguish that work from the managed resource's own read and import logic.

| Responsibility | Filename |
| --- | --- |
| List resource definition | `list.go` |
| Query schema and models | `l_schema.go`, `l_models.go` |
| `List` operation, filtering and pagination | `l_list.go`, `l_filter.go`, `l_pagination.go` |
| Query, result and identity mapping | `l_expand.go`, `l_flatten.go`, `l_identity.go` |
| Validation and helpers | `l_validation.go`, `l_helpers.go` |

## 6. Ephemeral resources

An ephemeral resource can share a package with a managed resource. The distinction is particularly useful for files such as `e_schema.go` and `e_models.go`, where the rest of the name could describe either implementation.

| Responsibility | Filename |
| --- | --- |
| Ephemeral resource definition | `ephemeral.go` |
| Schema and models | `e_schema.go`, `e_models.go` |
| `Open`, `Renew` and `Close`, where supported | `e_open.go`, `e_renew.go`, `e_close.go` |
| Request and result mapping | `e_expand.go`, `e_flatten.go` |
| Validation, polling and helpers | `e_validation.go`, `e_poller_renew.go`, `e_helpers.go` |

## 7. Actions

I would keep `action.go` as the entry point. Once I am in `actions/example_restart/`, the directory has already told me both the type and the name of the Action. I do not think another prefix on `invoke.go` would add much.

| Responsibility | Filename |
| --- | --- |
| Action definition | `action.go` |
| Schema and models | `schema.go`, `models.go` |
| `Invoke` operation | `invoke.go` |
| Request and response mapping | `expand.go`, `flatten.go` |
| Validation, polling and helpers | `validation.go`, `poller_completion.go`, `helpers.go` |

## 8. Provider-defined functions

The existing names `normalise_resource_id.go` and `parse_resource_id.go` illustrate the distinction nicely. `internal/provider/function/` tells me these are functions, but several functions share that package. If we split out validation for just one of them, `parse_resource_id_validation.go` tells me which one in a way that `validation.go` would not.

| Responsibility | Filename |
| --- | --- |
| Definition and execution | `{name}.go` |
| Models | `{name}_models.go` |
| Validation | `{name}_validation.go` |
| Helpers | `{name}_helpers.go` |

## 9. Shared implementations

The files I am most interested in identifying during review are the ones where a change could affect more than one implementation in the same package. That is why I would spell out `shared_`. The shorter `s_` could just as easily mean service, schema or state.

For instance, a managed resource may need to preserve a configured value on refresh, while a data source needs to report exactly what Azure returned. In that case, `r_flatten.go` and `ds_flatten.go` make sense even if the functions look similar. I would use `shared_flatten.go` where both implementations actually use the same code.

| Responsibility | Filename |
| --- | --- |
| Schema and models | `shared_schema.go`, `shared_models.go` |
| Transformations | `shared_expand.go`, `shared_flatten.go` |
| Validation and polling | `shared_validation.go`, `shared_poller_availability.go` |
| Client, constants and helpers | `shared_client.go`, `shared_constants.go`, `shared_helpers.go` |

<a name="naming-reuse"></a>

### What if another resource needs the same code?

There are two different kinds of dependency here. A node pool can reference a subnet by ID without using any of the subnet resource's Go code. That reference alone would not make me call either implementation `shared_`.

The distinction becomes clearer when the node pool needs to wait for the subnet and its parent virtual network to finish provisioning. The node pool knows **when** it needs to wait. The Network service knows **how** to check that both are ready. Other resources may need the same check at different points in their own operations.

That is where I would draw the line between `shared_` and a [service-level package][naming-infrastructure]. I would first look for an existing helper in the service that owns the behavior. If we need to extract one, I would move just the common check into the appropriate package, such as `validate/`, `helpers/` or `custompollers/`, and name the file for its purpose. Each resource can then call that helper without importing another resource's implementation or duplicating its logic.

The [Network example][naming-services] shows how this works both for callers that import a supporting package directly and for those that use a helper exposed by the service.

<a name="naming-callers"></a>

### When callers change

One concern I had with this approach was whether it would lead to unnecessary renames. A validator called by both `Create` and `Update` still belongs to one resource. What happens when a data source starts using just one of the validators in `r_validation.go`?

I would base the decision on the work already under way:

- If the change simply reuses the validator, I would leave the file alone. Both callers matter in review, whatever the file is called.
- If the contributor is extracting the common validator, `shared_validation.go` would be a good home for it. The other checks can stay in `r_validation.go`.
- If we are reorganizing the whole file and the checks make sense together, I would call it `shared_validation.go`. That tells me to look at both implementations without implying that every function has two callers.

Similarly, losing the last data source caller would not warrant a rename or a follow-up PR. If we later reorganize the remaining resource-only checks, `r_validation.go` would make sense again.

## 10. Custom implementations

I would be reluctant to draw up a list of every responsibility a file might have. For some features it is much easier to follow the schema, expansion and flattening code in one place. The [Kubernetes Cluster add-ons example][naming-features] is a good illustration.

I also considered a separate prefix for custom code. The difficulty with a name like `c_client.go` is that I know the client is custom, but I still have the question I started with: who uses it? For a data plane client, I would prefer `r_client_data_plane.go` if only the managed resource uses it, or `shared_client_data_plane.go` if the data source uses it too.

The rest of the name can be as specific as the code warrants. For example:

- `r_marshaller.go`, `r_replication.go` or `r_certificate_rotation.go` for resource-specific behavior
- `ds_endpoint_discovery.go` for finding the endpoint a data source queries
- `l_filter_subscription.go` for filtering list results by subscription
- `execution_status.go` for tracking progress inside an Action package
- `shared_api_workaround.go` for a workaround used by several implementations

## 11. Handwritten tests

Go already gives us `_test.go`, so I see little benefit in adding another prefix for tests. Where a test sits alongside the code it exercises, using the same name also keeps the two files together in a directory listing.

That leaves the main resource acceptance tests in `resource_test.go`. A test for `r_expand_network.go` would go in `r_expand_network_test.go`, and a test for `custompollers/replication.go` in `custompollers/replication_test.go`.

| Responsibility | Filename |
| --- | --- |
| Managed resource acceptance | `resource_test.go` |
| Data source acceptance | `data_source_test.go` |
| List resource acceptance | `list_test.go` |
| Ephemeral resource acceptance | `ephemeral_test.go` |
| Action acceptance and operation tests | `action_test.go`, `invoke_test.go` |
| Provider function unit tests | `{name}_test.go`, for example `parse_resource_id_test.go` |
| Resource validation and transformations | `r_validation_test.go`, `r_expand_test.go`, `r_flatten_test.go` |
| Resource polling | `r_poller_create_test.go`, `r_poller_delete_test.go`, `r_poller_replication_test.go` |
| [Migration tests][naming-migrations] | `r_m_v{from}_to_v{to}_test.go`, `ds_m_v{from}_to_v{to}_test.go` |
| Shared validation and test helpers | `shared_validation_test.go`, `shared_helpers_test.go` |

Acceptance tests often cover a whole feature rather than a single Go file. If the main test file grows too large, I would group scenarios by what they exercise, for example `r_network_test.go`, `r_identity_test.go`, `r_authentication_test.go` and `r_regression_test.go`.

There is a good reason why some tests live elsewhere. When several resources compete for the same singleton or quota, the [acceptance testing guide](https://github.com/hashicorp/terraform-provider-azurerm/blob/main/contributing/topics/reference-acceptance-testing.md) describes how to run them together. I would keep the single sequential runner in `resource_test.go` in the package that owns the constraint. Naming the child cases `{child}_test.go`, `{child}_data_source_test.go` or `{child}_list_test.go` lets us register them with that runner without several files competing for the same name.

<a name="naming-migrations"></a>

## 12. State migrations

I found migration code both at the service level and within individual resource packages. I would leave existing `migration/` packages where they are, including older files that handle several transitions. For a new migration file, the object name and the two schema versions already tell a useful story.

For handwritten acceptance tests, I am suggesting a small departure from the [state migration guide](https://github.com/hashicorp/terraform-provider-azurerm/blob/main/contributing/topics/guide-state-migrations.md). Inside the object's own package, I would replace the repeated object name with `r_m_` for a managed resource or `ds_m_` for a data source. The `m_` distinguishes a state migration from an ordinary update test. I would keep both version numbers: a test starting at version 0 and ending at version 2 covers a different path from one starting at version 1.

| Migration implementation | Handwritten acceptance test |
| --- | --- |
| `migration/example_v0_to_v1.go` | `r_m_v0_to_v1_test.go` |
| `migration/example_v1_to_v2.go` | `r_m_v1_to_v2_test.go` |
| `migration/example_v2_to_v3.go` | `r_m_v2_to_v3_test.go` |

One practical benefit is being able to find these tests across services with `internal/services/**/r_m_*_test.go` and `internal/services/**/ds_m_*_test.go`. Those searches would miss older names and would not tell us whether the tests exercise the intended versions.

<a name="naming-infrastructure"></a>

## 13. Service-level infrastructure

I see no reason to change the familiar landmarks at the service root: `registration.go` and, where present, `resourceids.go` and `exports.go`. The same goes for `client/client.go` and its generated companion, `client/provider_gen.go`.

Service-level pollers are one place where I would suggest a change for new files. I can see the benefit of the familiar `_poller.go` suffix when searching by filename alone. Within `custompollers/`, though, the distinction I am looking for is *what each poller waits for*. My preference here is `replication.go` and the existing plural `custompollers/` spelling for new packages.

| Service package | Example filenames |
| --- | --- |
| `custompollers/` | `availability.go`, `provisioning_state.go`, `replication.go` |
| `helpers/` | `identity.go` |
| `models/` | `network.go` |
| `schema/` | `encryption.go` |
| `testhelpers/` | `environment.go` |
| `validate/` | `server_name.go`, `subscription_id.go` |

For example, I would look for a service-wide server name check in `validate/server_name.go`. If a rule is specific to one resource and its data source, `shared_validation.go` keeps it close to both callers. For a check that applies only to the managed resource, I would expect `r_validation.go`.

Test helpers illustrate why the package matters. A local helper can live in a `_test.go` file, but tests in other packages cannot import it from there. An ordinary `.go` file in `testhelpers/` makes that possible while signaling that only tests should import the package. I would leave fixtures in `testdata/` and supporting scripts in `scripts/` out of this proposal.

<a name="naming-generated"></a>

## 14. Generated files

I would leave the names and locations of files such as `provider_gen.go` and `resource_identity_gen_test.go` to the generators that produce them. A manual rename would only last until the next generator run.

The less obvious consideration is the handwritten file that drives generation. The Resource Identity test generator can infer the resource name from the filename and looks for the identity declaration in the file containing `//go:generate`. Moving a method within the same Go package can therefore break generation even if the package still builds. Where we rely on that inference, I would keep the declaration and directive together. Existing explicit mappings, target package options and test registrations would stay in place.

<a name="naming-example"></a>

## 15. Example package structure

I find it easier to judge a naming convention by looking at the directory as it would appear in my editor. I have put several examples together under `internal/services/` so we can compare them side by side. Few resources would need all of these files.

In particular, notice the difference between `custompollers/` at the root of `example_service/` and the create and delete pollers inside `example_resource/`. The resource and its data source share some validation and flattening code, but each has its own schema and read operation.

```text
internal/
└── services/
    └── example_service/
        ├── actions/
        │   └── example_restart/
        │       ├── action_test.go
        │       ├── action.go
        │       ├── invoke.go
        │       ├── models.go
        │       └── schema.go
        ├── client/
        │   ├── client.go
        │   └── provider_gen.go
        ├── custompollers/
        │   ├── availability.go
        │   ├── provisioning_state.go
        │   ├── replication_test.go
        │   └── replication.go
        ├── helpers/
        │   └── identity.go
        ├── models/
        │   └── network.go
        ├── resources/
        │   └── example_resource/
        │       ├── migration/
        │       │   ├── example_v0_to_v1.go
        │       │   ├── example_v1_to_v2.go
        │       │   └── example_v2_to_v3.go
        │       ├── data_source_test.go
        │       ├── data_source.go
        │       ├── ds_models.go
        │       ├── ds_read.go
        │       ├── ds_schema.go
        │       ├── e_close.go
        │       ├── e_open.go
        │       ├── e_renew.go
        │       ├── e_schema.go
        │       ├── ephemeral_test.go
        │       ├── ephemeral.go
        │       ├── l_filter.go
        │       ├── l_list.go
        │       ├── l_schema.go
        │       ├── list_test.go
        │       ├── list.go
        │       ├── r_create.go
        │       ├── r_customizediff.go
        │       ├── r_delete.go
        │       ├── r_expand.go
        │       ├── r_identity.go
        │       ├── r_m_v0_to_v1_test.go
        │       ├── r_m_v1_to_v2_test.go
        │       ├── r_m_v2_to_v3_test.go
        │       ├── r_models.go
        │       ├── r_poller_create_test.go
        │       ├── r_poller_create.go
        │       ├── r_poller_delete_test.go
        │       ├── r_poller_delete.go
        │       ├── r_read.go
        │       ├── r_schema.go
        │       ├── r_update.go
        │       ├── r_validation.go
        │       ├── resource_identity_gen_test.go
        │       ├── resource_test.go
        │       ├── resource.go
        │       ├── shared_flatten.go
        │       ├── shared_helpers_test.go
        │       └── shared_validation.go
        ├── schema/
        │   └── encryption.go
        ├── testhelpers/
        │   └── environment.go
        ├── validate/
        │   ├── server_name.go
        │   └── subscription_id.go
        ├── exports.go
        └── registration.go
```

<a name="naming-adoption"></a>

## 16. Applying the convention to existing implementations

While putting this together, I looked for examples where following a naming convention too closely could make things worse. In several cases the existing layout solves a problem that is easy to miss from the directory listing alone. I have shown just the relevant files below and called out where I am suggesting a different name.

<a name="naming-features"></a>

### Kubernetes Cluster: keeping a feature together

Coming back to the add-ons example, there are two different things I would want to know when reviewing a change. The implementation in `kubernetes_addons.go` includes profile lookup and identity helpers used by the data source. The acceptance scenarios in `resource_addons_test.go`, on the other hand, exercise the managed resource. That is why I would give the two files different prefixes if we were reorganizing this package.

| Today | Proposed | What stays together |
| --- | --- | --- |
| `kubernetes_addons.go` | `shared_addons.go` | The feature implementation, including the helpers both callers use |
| `resource_addons_test.go` | `r_addons_test.go` | The managed resource acceptance scenarios |

`r_addons.go` would make sense if we later separated the resource-specific code from the common helpers in `shared_addons.go`. I would not split the schema, expand and flatten functions into three files just to make the names line up.

### Network Watcher: running child tests in the parent package

Looking at `network_watcher_flow_log/` on its own, it would be easy to conclude that the acceptance tests were missing. They are in `network_watcher/` for a good reason. The tests share a regional limit on Network Watchers, and Go can run sibling packages in parallel.

```text
resources/
├── network_watcher/
│   ├── connection_monitor_test.go
│   ├── flow_log_list_test.go
│   ├── flow_log_resource_identity_gen_test.go
│   ├── flow_log_test.go
│   ├── resource_test.go
│   └── resource.go
└── network_watcher_flow_log/
    ├── list.go
    └── resource.go
```

The parent's `resource_test.go` registers the Flow Log resource, list and identity cases. The directive in the child's `resource.go` uses `-test-sequential -parent-resource network_watcher` to generate the identity case in the parent package. I think the existing names work well here. I can pick out the Flow Log cases from the other tests without moving them out of the sequence that makes them safe to run together.

### Service Plan: splitting out identity helpers

Service Plan is a useful example of where my suggestion of `r_identity.go` could be misleading. The resource declares `Identity()` in the same `resource.go` as its generation directive. If there were enough additional identity helpers to warrant their own file, this is the split I had in mind:

```text
service_plan/
├── r_identity.go
├── resource_identity_gen_test.go
└── resource.go
```

Only `r_identity.go` would be new, and it would contain just the helpers. Moving `Identity()` there as well would leave the generator looking for it in `resource.go`.

### Sentinel: migrating a data source

The Sentinel Alert Rule Template is one reason I would distinguish between resource and data source migration tests. It is a data source with a registered upgrade from schema version 0 to 1. If we added a handwritten test for that transition, the only new file in this example would be `ds_m_v0_to_v1_test.go`:

```text
sentinel/
├── migration/
│   └── sentinel_alert_rule_template_migration_v0_to_v1.go
└── resources/
    └── sentinel_alert_rule_template/
        ├── data_source_test.go
        ├── data_source.go
        └── ds_m_v0_to_v1_test.go
```

I can tell from `ds_` which state the test upgrades, even though the migration itself lives at the service level. I am suggesting a name for such a test, not a new testing requirement.

### Storage Account: keeping older migrations together

Storage Account shows why I would hesitate to assume a one-to-one relationship between a migration test and an implementation file:

```text
storage_account/
├── migration/
│   ├── account_v3_to_v4.go
│   └── account.go
└── resource.go
```

`account.go` handles 0 to 1, 1 to 2 and 2 to 3. The next transition has its own file, `account_v3_to_v4.go`. Naming a handwritten test `r_m_v2_to_v3_test.go` would make the starting and ending versions clear without having to split `account.go` or change the registrations in `resource.go`.

### Containers: sharing a helper across test packages

The data source tests for Kubernetes Cluster and Kubernetes Automatic Cluster both import the same metadata helper:

```text
containers/
├── resources/
│   ├── kubernetes_automatic_cluster/
│   │   └── data_source_test.go
│   └── kubernetes_cluster/
│       └── data_source_test.go
└── testhelpers/
    └── kubernetes_metadata.go
```

Although the helper is only for tests, renaming it to `kubernetes_metadata_test.go` would make it unavailable to both packages. This is a case where the existing `testhelpers/` directory communicates the intent better than a filename suffix could.

<a name="naming-profiles"></a>

### Kubernetes Cluster: naming Linux and Windows profiles

`r_expand.go` currently builds both Linux and Windows profiles. If we ever split those functions out, the most obvious names would have an unintended effect:

| Name that restricts the Go build | Suggested name for the Azure profile |
| --- | --- |
| `r_expand_linux.go` | `r_expand_linux_profile.go` |
| `r_expand_windows.go` | `r_expand_windows_profile.go` |

Someone running Terraform on Linux still needs to be able to configure a Windows profile. Go would exclude `r_expand_windows.go` from that build. Adding `_profile` describes the setting more precisely and keeps the code available on both platforms.

<a name="naming-services"></a>

### Network: exposing service helpers

Network has two good examples of code used outside its own service. This is how the relevant files are organized today:

```text
network/
├── custompollers/
│   └── virtual_network_and_subnet_provisioning_state_poller.go
├── helpers/
│   └── helpers.go
├── exports.go
├── registration.go
└── resourceids.go
```

When creating a Kubernetes Cluster Node Pool, `r_create.go` in `containers/resources/kubernetes_cluster_node_pool/` calls `network.NewSubnetAndVnetPoller` for the node and pod subnets when configured. Network implements the helper in `helpers/helpers.go` and exposes it through `exports.go`. The decision about which subnets to wait for stays with the node pool.

The App Service virtual network connection and its slot counterpart use a different poller. Both import `network/custompollers` directly and call `NewVirtualNetworkAndSubnetProvisioningSucceededPoller` during creation and updates. Neither needs to go through `exports.go`.

If we were reorganizing that second poller, I would suggest `network/custompollers/virtual_network_and_subnet_provisioning_state.go`. The package already tells me it is a poller, and the filename tells me what it checks. There is no need for a `shared_` prefix, a new service export or a copy in either App Service resource. Both callers could keep their existing imports and calls.

## 17. How we could introduce this

If there is interest, I think a short addition to the contributor guide would be a good place to start. We could put the convention alongside the existing managed resource examples and link to it from the individual guides. Most contributors should be able to find a suitable name without having to read through all the cases in this proposal.

I would apply it to new handwritten files and to files we are already reorganizing. If someone has taken the time to track down a bug in an existing resource, I would much rather review their fix than ask them to rename files along the way. That includes cases where [a helper gains or loses a caller][naming-callers].

### Would a CI check help?

I would like to see how the convention works in practice before considering a CI check. Some differences are easy to spot mechanically. Others need an understanding of the change. For example, these are all names we might see in `resources/example_resource/`:

| New file | What the name tells us | What I would look at in review |
| --- | --- | --- |
| `flatten.go` | The filename does not distinguish between implementations. | Which callers use the mapping? In `actions/example_restart/`, the same name would already be clear. |
| `ds_flatten.go` | The name suggests a data source helper. | If the managed resource calls it too, `shared_flatten.go` would convey that. |
| `r_certificate_rotation.go` | The prefix identifies the managed resource. | The contributor can describe a service-specific feature without having to add it to a central list. |
| `data_source.go` | This is the familiar data source entry point. | I would expect the prefix convention only on files split out of it. |
| `flow_log_list_test.go` | The name identifies a child list test. | The parent suite tells us whether it runs as part of the sequence. |

If we did automate anything, I would limit it to spelling, casing and the presence of a recognized prefix where the package and file type make that expectation unambiguous. That would mean looking only at new or deliberately migrated handwritten files, allowing for entry points, tests and migrations, and leaving generated files and unfamiliar layouts alone. We would also need to make sure existing tooling can find resources and tests under both the old and new names.

There is a limit to what a filename can tell us. A check could tell us that a poller has a suffix, but a reviewer can tell us whether it describes what the poller waits for. Similarly, a new `r_read.go` might just mean someone moved `Read` out of `resource.go`. The service registration and implemented interfaces tell us whether a new Terraform type was actually added.

## Feedback and discussion

I would be interested to hear how other contributors and maintainers approach this today. When you need to split up an implementation in a service you are less familiar with, where do you look for a naming precedent? Have you run into similar difficulties, or has the current guidance been enough?

In particular, would a name like `shared_addons.go` help you decide what else to look at during review? Or would the possibility of that name getting out of date as callers change outweigh the benefit?

There may be reasons behind some of the existing conventions that I have missed. I would welcome examples, especially where a different name would make a package harder to navigate or interfere with existing tooling. If there is a simpler way to address the same problem, I would be keen to hear it.

If there is agreement that this is worth pursuing, I would be happy to help work through the details and put together a change to the contributor guide.

[naming-adoption]: #naming-adoption
[naming-callers]: #naming-callers
[naming-example]: #naming-example
[naming-features]: #naming-features
[naming-generated]: #naming-generated
[naming-infrastructure]: #naming-infrastructure
[naming-migrations]: #naming-migrations
[naming-profiles]: #naming-profiles
[naming-reuse]: #naming-reuse
[naming-services]: #naming-services
