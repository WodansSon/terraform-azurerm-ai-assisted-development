# Security & Compliance Patterns

This companion illustrates the [implementation contract](../../contracts/implementation.md), which owns validation and diagnostics. The [testing contract](../../contracts/testing.md) owns acceptance-test prerequisites. Both take precedence over these examples.

When selected, read this guide to EOF and verify `SECURITY-COMPLIANCE-EOF` as the final marker. Stop if either check fails.

Security and compliance patterns for the Terraform AzureRM provider including input validation, credential management, and security best practices.


## Input Validation and Sanitization

### Resource names and query values

Under [IMPL-SCHEMA-001] and [IMPL-SCHEMA-005], [choose a validator][schema-validation] for the target field. A length limit, character set or reserved word applies only where the service or provider requires it. For example, rejecting every name containing `select` would also reject `selection` even if the field permits it.

A resource name passed to an SDK is not a SQL statement. A schema validator cannot ensure safe query construction. When a query actually uses an input as a value, bind it through the database driver's parameter API rather than interpolating it into the query text.

<a name="security-paths"></a>

### Path Traversal Prevention

Under [IMPL-SCHEMA-001], follow the value from the schema to the operation. A field called `path` need not be a local filename.

| Example input | What to check |
| --- | --- |
| Local upload `source` | If the provider accepts an absolute path chosen by the practitioner, a relative-only validator breaks valid configurations. Interpret the path on the host running the provider. |
| Remote directory `path` | Use the service's directory rules and matching validator ([IMPL-SCHEMA-005]). Do not normalize a remote name with the host's `filepath.Clean`. |
| File within a designated local directory | Establish who supplies the trusted directory and which names are allowed relative to it. Enforce containment when opening the file. |

For the last case only, suppose `baseDir` is a trusted directory and `name` is relative to it. On a supported platform with Go 1.24 or later, the opening step in a function returning `error` can use [os.OpenInRoot](https://pkg.go.dev/os#OpenInRoot):

```go
file, err := os.OpenInRoot(baseDir, name)
if err != nil {
    return fmt.Errorf("opening input file: %+v", err)
}
defer file.Close()
```

Read from that handle. Check [os.Root platform limitations](https://pkg.go.dev/os#Root) and apply [IMPL-ERR-001] if the path itself is sensitive. [filepath.IsLocal](https://pkg.go.dev/path/filepath#IsLocal) uses host-specific lexical rules and does not resolve symbolic links. A substring filter would even reject an ordinary filename such as `report..csv`.

## Credential Management

<a name="security-environment"></a>

### Secure Environment Variable Handling

For an authorized acceptance run, follow the [execution workflow][acceptance-execution] under [TEST-RUN-001]. The [global pre-check][global-precheck] checks four authentication and subscription settings **and** three test locations. For example, an empty `ARM_TEST_LOCATION_ALT2` fails this check even when the other six settings are present. Report the missing variable name, not its value.

Nonempty settings do not prove that sign-in will succeed. Neither a lowercase-only identifier pattern nor a secret length test belongs in this presence check. Do not apply the acceptance environment to ordinary provider authentication.

By contrast, suppose one test needs an existing fixture that not every contributor has. Only that test calls the [receiver's `preCheck`][resource-precheck] before provisioning. It skips when the extra setting is absent ([TEST-WF-002A]). A skip is not a pass.

<a name="security-sensitive-data"></a>

### Sensitive Data Handling

Apply [IMPL-ERR-001] independently of the [schema flags][schema-sensitive]. For example, `settings` can contain a nested password, and a service error can echo the submitted value in its message. Filtering top-level keys misses both. Start with the specific non-sensitive facts needed to diagnose the failure rather than formatting an entire request, response, or state object.

If a service explicitly reports that the supplied password violates its policy and echoes the input, a diagnostic can identify the field and the reason without repeating the service text:

```go
return errors.New("`password` does not meet the service password policy")
```

Do not infer that reason from a generic failure. Preserve safe underlying errors with the normal operation context.

If an existing event records this confirmed Update rejection, it can retain these fields without the submitted value:

```json
{
  "operation": "update",
  "field": "password",
  "reason": "password policy"
}
```

Check the returned diagnostic, final log message and serialized fields separately. Masking only the message leaves a password nested in inherited `settings` or echoed in a warning's `detail` exposed. Omit those values or verify that masking removes them from the output. Log filtering does not change the returned diagnostic. This example does not call for a new log entry ([IMPL-CODE-002]).

## Security Patterns

### Secure Resource Creation

Keep security checks in the [actual Create path][impl-typed-crud]. Validation or an audit message does not provision the object.

- Before the write, verify the target's requirements and existing-object check ([IMPL-EVID-002], [IMPL-WF-002B]). Do not log the decoded model.
- Send the request and handle the operation result, including any required wait ([IMPL-WF-007]). A failed write must reach the caller without disclosing submitted secrets.
- Set the ID and any required Resource Identity at the point appropriate to the operation ([IMPL-WF-002C]). The [typed wrapper][typed-resource-wrapper] invokes Read after successful Create. Check the registered callback for an untyped resource.

<a name="security-encryption"></a>

### Encryption and Data Protection

Apply [IMPL-SCHEMA-001] to each setting on the registered resource and API version. A nil SDK pointer describes a missing value, not the effective protection. A deployment policy can require a particular key or protocol without changing what the provider supports.

| Example | Mapping decision |
| --- | --- |
| A service always encrypts data at rest and offers a second, optional layer | `false` for the additional layer does not disable the first. If the extra layer is `ForceNew`, changing its default from `false` to `true` can replace existing resources whose configuration omits it. |
| One resource selects a service-managed key on Create when no customer key is configured; another requires a source | Use the first resource's mapping only for that operation. On the second, require the source and check any key reference required by the selected mode. Do not supply a fallback that hides a missing input. |
| Two resources default to TLS 1.2, but only one accepts 1.3 | Under [IMPL-SCHEMA-004], compare each validator with the target operation, not the entire SDK enum. Preserve an explicit 1.3 where supported. A default is not a list of permitted versions. |

For example, when only the key changes, compare the outgoing encryption settings with the previous remote settings. If the request rebuilds the block, preserve unchanged writable siblings as required by [IMPL-PATCH-002]. Verify the key and the extra layer independently on Read and import. Removing the key is a separate transition, not an unrelated update.

<a name="security-network"></a>

### Network Security

Under [IMPL-SCHEMA-001], trace the field to the operation that consumes it. Choose a matching validator under [IMPL-SCHEMA-003] and [IMPL-SCHEMA-005]. These examples assume the stated constraints, not a provider-wide network policy.

| Field and verified constraint | Example |
| --- | --- |
| Endpoint URL requiring HTTPS and a host | `validation.IsURLWithHTTPS` checks both. A prefix check alone accepts `https://` without a host. |
| Delivery URL accepting HTTP or HTTPS alongside an application identifier accepting `api` or `https`, both with hosts | Use `validation.IsURLWithHTTPorHTTPS` for the URL and `validation.IsURLWithScheme([]string{"api", "https"})` for the identifier. The identifier is not a delivery address. |
| Single integer port from 1 through 65535 | `validation.IsPortNumber` matches this range. A blanket cutoff at 1024 would reject supported values. A string accepting ranges or `*` needs different validation. |
| Rule matching a source prefix | Check which address families, prefixes, wildcards, or service tags the specific field accepts. A single IP validator cannot represent all these forms. |

For example, if a rule supports `0.0.0.0/0` with `Deny`, rejecting the prefix as an access grant prevents a valid denial. Trace the prefix, direction, and action together through the request and Read. Dropping the prefix or changing the action is a mapping defect; accepting a supported prefix is not.

## Compliance Requirements

### Audit Logging

Under [IMPL-CODE-002], routine lifecycle logging is not an audit requirement. Do not introduce a second log or an external destination based on this example.

If an existing audit facility requires a result, use its approved fields and destination. For example, a fixed operation name and a verified outcome can identify a rejected update without recording user context, old and new values, or the request body. Apply the [same diagnostic checks][security-sensitive-data] before serialization. Handle encoding and delivery errors under the facility's failure policy; successful serialization alone does not establish delivery.

<a name="security-residency"></a>

### Data Residency and Sovereignty

`location.Normalize("West Europe")` and `location.Normalize("WestEurope")` both yield `westeurope`. That comparison resolves a spelling difference. It does not determine the Azure environment, where copies of the data are stored, or which policy applies ([IMPL-SCHEMA-001]).

For example, in the [referenced helper revision][location-validator], `location.EnhancedValidate` checks only for a nonempty string when no location list is cached. Even a match in the list does not confirm that a particular service is available there.

Suppose a resource has a fixed deployment location, configurable replication regions, and a separate backup redundancy setting:

- Start with one region and add a second without changing the deployment location. Check that the request includes both regions and that Read and import preserve each region's failover priority. A check of the top-level `location` alone would miss a dropped replica.
- Change only the backup redundancy. Trace the applicable backup mode and its own request and state fields. A replica list does not establish backup placement.

On another resource, the secondary location might be computed only. Report what the service returns rather than inventing a paired region or requiring a new input. Under [IMPL-EVID-002], verify any regional restriction against the target operation, not an organization's classification scheme or a hand-written region list.

<a name="security-compliance-checks"></a>

### Compliance Validation

Under [IMPL-SCHEMA-001], identify what the operation configures or reports. These examples describe different surfaces:

| Verified behavior | What to check |
| --- | --- |
| A deletion retention block is optional unless a dependent feature requires it | With no dependent feature, omission is valid. If the block is present, validate the retention period against the supported range. A default for `days` inside the block does not enable retention when the block is absent. |
| A security profile accepts a set of standards only when enabled | Check prerequisites and follow the [profile round trip][schema-profile] from an absent block through disabled, enabled with no selection and enabled with selected standards ([IMPL-SCHEMA-008]). |
| A data source reports `compliance_status` for one assignment | Preserve `Compliant`, `NonCompliant`, or `Pending` as returned for that assignment. Neither a pending assessment nor a missing result is a pass. |

For example, reporting that a profile includes `HIPAA` describes a configured setting. It does not certify the workload. Likewise, an omitted optional retention block alone does not establish a GDPR violation.

---

<!-- Contract Rule References -->

[IMPL-CODE-002]: ../../rules/implementation/IMPL-CODE-002.md#impl-code-002
[IMPL-ERR-001]: ../../rules/implementation/IMPL-ERR-001.md#impl-err-001
[IMPL-EVID-002]: ../../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-003]: ../../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-008]: ../../rules/implementation/IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-WF-002B]: ../../rules/implementation/IMPL-WF-002B.md#impl-wf-002b
[IMPL-WF-002C]: ../../rules/implementation/IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-007]: ../../rules/implementation/IMPL-WF-007.md#impl-wf-007
[TEST-RUN-001]: ../../rules/testing/TEST-RUN-001.md#test-run-001
[TEST-WF-002A]: ../../rules/testing/TEST-WF-002A.md#test-wf-002a

<!-- Internal Section Anchors -->

[security-sensitive-data]: #security-sensitive-data

<!-- Cross-Document Section Anchors -->

[acceptance-execution]: ../../skills/acceptance-testing/SKILL.md#acceptance-execution
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[schema-profile]: ./schema-defaults.md#schema-profile
[schema-sensitive]: ./schema-secrets.md#schema-sensitive
[schema-validation]: ./schema-validation.md#schema-validation

<!-- External Sources and Examples -->

[global-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testing.go#L22
[location-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/location/validation.go#L18
[resource-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/contributing/topics/reference-acceptance-testing.md#resource-specific-pre-check
[typed-resource-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/wrapper_resource.go#L60

<!-- SECURITY-COMPLIANCE-EOF -->
