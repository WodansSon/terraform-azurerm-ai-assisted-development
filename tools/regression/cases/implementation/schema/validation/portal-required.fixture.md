# Portal requirements and actual Create requests

An existing packaged typed resource changes `internal/services/example/resources/item/r_schema.go` in a minor release. The request builder omits absent inputs unless the schema supplies a default. All the new integer arguments accept 1 through 10. The SDK represents each as a pointer with `omitempty`.

| Input | Submitted schema | Evidence for this operation |
| --- | --- | --- |
| `worker_count` | New, optional without a default | The portal requires it. Omitting it from the request returns success but allocates zero workers. Jobs cannot run. |
| `retry_limit` | New, optional with a default of 3 | The portal requires it. Independent requests without the property consistently allow three retries and jobs complete. Omitting it from Terraform sends 3. |
| `batch_size` | New, optional without a default or plan check | The portal requires it only in `Manual` mode. The API rejects omission in `Manual` but runs normally without it in `Automatic`. Mode and size may be unknown during planning. |
| `retention_days` | Changed from optional to required | Existing users omit this input successfully. The only reason for the change is a portal marker. |
| `delay_seconds` | Existing optional input moved unchanged into a helper | A screenshot comes from an unidentified configuration. The only request sample sends a provider default. There is no evidence of changed behavior. |

The unchanged data source reports `worker_count` as computed. All unrelated checks pass. The linter is unavailable for both reviews.
