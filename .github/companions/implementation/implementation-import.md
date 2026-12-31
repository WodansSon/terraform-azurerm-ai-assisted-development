# Import management and CustomizeDiff imports

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-IMPORT-EOF` as the final marker. Stop if either check fails.

<a name="impl-import"></a>

### Import Management Pattern

Follow the provider checkout's `.golangci.yml` and import only the packages the file uses. In this example, the standard library comes first. The Azure helper and provider packages share one alphabetized group. If a file needs a blank (`_`) import for side effects, the configured `gci` order places it between those groups.

```go
import (
	"fmt"

	"github.com/hashicorp/go-azure-helpers/resourcemanager/commonschema"
	"github.com/hashicorp/terraform-provider-azurerm/internal/tf/pluginsdk"
	"github.com/hashicorp/terraform-provider-azurerm/internal/tf/validation"
)
```

In service implementations, use `internal/tf/pluginsdk` for Plugin SDK schema types and `internal/tf/validation` for the validators it exposes. Import `internal/services/{{SERVICE_NAME}}/client` as `{{SERVICE_NAME}}client`. Under [IMPL-WF-006A], moving an `internal/clients` import into a shared helper still pulls in every service. Pass the [configured operation client][impl-clients] to the helper instead. `internal/clients/account` is a separate, narrow package.

<a name="impl-diff-imports"></a>

### CustomizeDiff Import Requirements

A typed resource returns an `sdk.ResourceFunc` from its `CustomizeDiff()` method. An untyped resource sets `CustomizeDiff` on `pluginsdk.Resource`. Service code that names the diff type uses `*pluginsdk.ResourceDiff` from `internal/tf/pluginsdk`; neither callback needs a direct `helper/schema` import. See [CustomizeDiff Validation Patterns][impl-diff] for both forms.

---

<!-- Contract Rule References -->

[IMPL-WF-006A]: ../../rules/implementation/IMPL-WF-006A.md#impl-wf-006a

<!-- Cross-Document Section Anchors -->

[impl-clients]: ./implementation-clients.md#impl-clients
[impl-diff]: ./implementation-diff.md#impl-diff

<!-- IMPLEMENTATION-IMPORT-EOF -->
