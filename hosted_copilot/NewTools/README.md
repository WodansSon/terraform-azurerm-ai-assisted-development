# New Hosted Rule Workbench

This is the isolated, temporary successor to the legacy Workbench. Work on the new implementation here; keep the legacy runtime unchanged as a behavioral reference until an explicitly approved cutover.

## Agreed Runtime Direction

The [process agreement](../docs/WORKBENCH_PROCESS_AGREEMENT.md#runtime-and-command-boundaries) defines which operations the Node backend owns and which commands and workers stay in PowerShell.

## Source Owners

- [NewWorkbench](../NewWorkbench/) owns the client.
- [workbench](../workbench/) owns the shared favicon, assistance waiting phrases, and LLM branding map.
- [NewTools](./) owns its launcher, backend, prompts, model configuration, and tests.
- [NewContracts](../NewContracts/) owns its independent workflow schemas and evaluator contracts.
- [tools/internal/icons](../tools/internal/icons/) owns the shared icon inventory, manifests, legal originals, previews, and generator; [workbench/sprite](../workbench/sprite/) owns their single generated runtime payload, validated by the shared [icon runtime schema](../contracts/workbench/icon-runtime.schema.json).
- [NewCopilotRuleCatalog/source-definitions](../NewCopilotRuleCatalog/source-definitions/) owns its source-intake configuration.
- [NewRegression](../NewRegression/workbench/) owns its browser journeys.
- [NewDocs](../NewDocs/HOSTED_RULE_WORKBENCH_UI_SPEC.md) owns the copied UI specification with the implemented prototype changes.

The existing published catalog, protected rules, and source guidance remain read-only inputs. They are not duplicated into a competing published catalog. Application implementations, prompts, workflow schemas, and mutable state stay separate. Both Workbenches consume the same npm toolchain, icon workflow, and settled static assets.

## Shared Dependencies

Both Workbench implementations use the single pinned npm manifest, lockfile, and installed packages in [tools/npm](../tools/npm/). Browser runners, icon-preview rendering, and validation use that shared toolchain without sharing application code or saved state. Keep this tooling when archiving the legacy Workbench; do not create a second npm installation for the new implementation.

The [favicon](../workbench/favicon.svg), [assistance waiting phrases](../workbench/assistance-waiting-phrases.json), and [LLM branding map](../workbench/llm-brands.json) remain at their existing Workbench paths. New's launcher and browser fixtures stage those exact files into its separate site under unchanged relative URLs. Do not retain duplicate New source copies or move these shared assets when archiving legacy application code.

## Launch

```powershell
pwsh -NoProfile -File .\hosted_copilot\NewTools\Start-RuleWorkbench.ps1
```

The default origin is `http://127.0.0.1:43157/`. Staged assets, caches, and the private SQL database use separate `hosted-new-workbench` locations. Earlier New browser recovery data uses `hosted-rule-new-workbench`; ordinary saves now use SQL and do not write legacy browser storage.

The launcher checks [the configured prerequisites](config/workbench.json) before it creates or updates SQL, copies site assets, rebuilds, or starts a listener. It verifies the running PowerShell and Node versions, runs `SELECT 1` with Node's built-in SQLite, and exercises the server's `ajv` and `ajv-formats` validator. No separate `sqlite3` executable or browser-test tooling is required. Restore missing runtime packages with `npm ci --prefix hosted_copilot/tools/npm --ignore-scripts --no-audit --no-fund` from the repository root.

GitHub CLI must be installed and functional. Local use does not require CODEOWNER authorization. `-SkipGitHubAuthorization` skips protected-action identity checks, not the upstream read access needed for `-Rebuild`. The Copilot check verifies the resolved CLI version, metadata protocol, authentication, and model catalog in one exchange. A compatible new protocol number or revised minimum version can be declared under `prerequisites`; a different handshake requires a code change. The `adoption` section owns repository paths and token policy separately.

Ordinary launch reopens initialized SQL working data, even into an empty site. Display and Rule Issue JSON files are not runtime prerequisites. When SQL working data is uninitialized, first-run intake requires an explicit `-Rebuild` or `-DisplaySourceDirectory` containing the two validated artifacts, followed by explicit working-data initialization. Intake copies no browser decisions or runtime credentials. Do not select the legacy site as `-SiteDirectory`, reuse its port, or overwrite its assets.

## Validation

Hosted CI runs the full New Workbench suite on pull requests, pushes, and manual dispatches selected for Hosted validation. SQLite and source-ingestion checks remain required. The legacy Workbench suite is no longer a CI gate; run it on demand with `pwsh -NoProfile -File .\hosted_copilot\tools\tests\Test-RuleWorkbench.ps1`.

```powershell
pwsh -NoProfile -File .\hosted_copilot\NewTools\tests\Test-RuleWorkbench.ps1
node --test .\hosted_copilot\NewTools\tests\new-workbench.test.mjs .\hosted_copilot\NewTools\tests\workbench-editing.test.mjs
node --test .\hosted_copilot\NewTools\tests\sqlite-working-store.test.mjs
pwsh -NoProfile -File .\hosted_copilot\NewTools\tests\Test-RuleWorkbench.ps1 -Run browser-playwright-journeys -Journey plan-undo-menu,promotion-preview-review
pwsh -NoProfile -File .\hosted_copilot\NewTools\tests\Test-RuleWorkbench.ps1 -Run browser-playwright-journeys -Journey storage-isolation,plan-undo-menu,promotion-preview-review
pwsh -NoProfile -File .\hosted_copilot\NewTools\tests\Test-RuleWorkbench.ps1 -Run browser-playwright-journeys -Journey manual-rule-editing,maintainer-consolidation,relationship-review,storage-isolation
pwsh -NoProfile -File .\hosted_copilot\NewTools\tests\Test-RuleWorkbench.ps1 -Run relationship-production-server
pwsh -NoProfile -File .\hosted_copilot\NewTools\tests\Test-RuleWorkbench.ps1 -Run rule-assistance
pwsh -NoProfile -File .\hosted_copilot\NewTools\tests\Test-RuleWorkbench.ps1 -Run sql-first-runtime
```

The prototype port preserves explicit acceptance, atomic decision saves, protected rules, stale-write checks, and separate publication validation. Working-data initialization requires an explicit action; source updates do not migrate live saved work, publish catalog changes, or archive the legacy runtime. The retained prior SQL implementation is not part of this copy.

Both launchers start the same [Node HTTP server](internal/workbench/WorkbenchHttpServer.mjs). An initialized browser requests a small bootstrap, then one authenticated working-data load with the validated display, runtime metadata, and saved work. Ordinary reads and saves use one open SQLite connection and the same named operations as standalone commands. The server reuses prepared statements and compiled schemas, not query results. Explicit model discovery, AI checks, and approval verification retain their separate workers.

Run `.\Test-RuleWorkbench.ps1 -Run startup-performance` from the `tests` directory to measure the production launcher with 184 synthetic candidates, 14 Rule Issues, and at least 4.6 MB of evidence. It reports launcher phases, elapsed time from process start to a usable page, and navigation time against the running server. The one-second assertion covers browser navigation, not cold launch. The test also saves wording, rejects a stale write, and verifies the edit after reopening. It uses an offline model-discovery fixture and skips GitHub authorization; it does not measure live network services. `relationship-production-server` checks missing-metadata recovery and approval verification; `rule-assistance` checks both launchers and worker cancellation.

The complete suite must pass both browser frameworks, their coverage parity check, backend checks, and authenticated shutdown. Focused journey passes do not replace this gate. Independent scenarios share input evidence, not writable SQL. The launcher, relationship worker, production server, and Puppeteer viewport suite each get a fresh database. Each Playwright journey gets its own server, database, and control directory, separate from the backend tests. The browser initializes working data from that journey's display and Rule Issues. Saves, reloads, recovery, and undo within a scenario use the same database.

Successful readiness checks use the real worker and SQL acceptance with an offline evaluator. Fixture-local GitHub dependencies supply a synthetic user and CODEOWNERS result to the backend's normal identity resolver; browser identity is not authorization proof. Capacity assertions use the policy-bound fixture, including reserved guidance, rather than obsolete fixed limits. Visual checks retain normal motion and wait for real paint or animation completion.

The mixed-sibling lifecycle journey restores earlier wording, verifies that stale evidence cannot establish readiness, and completes a fresh explicit check through the actual backend with the offline evaluator. It checks the outgoing wording, new request identity, persisted result, and readiness while preserving the other sibling's pending state. This does not establish live-model semantic correctness.

## SQL Persistence Implementation Status

The [SQLite working store](internal/workbench/SqliteWorkingStore.mjs) uses native Node SQLite, integer primary and foreign keys, and domain-specific controlled-value lookups. Browser saves, continuous per-context chats, and AI worker outcomes use the launcher's server-owned database and authenticated named-operation endpoint. Initialization and browser-work recovery remain explicit; source updates never migrate live work automatically.

The [SQL design and relationship diagrams](../NewDocs/HOSTED_RULE_WORKBENCH_SQL_DESIGN.md) explain the implemented tables, lookup references, ownership, and recovery behavior, with unfinished integration called out separately.

- Persist complete original assessments, including factors, confidence, uncertainty, affected surfaces, and related-rule evidence, independently of maintainer edits. Bind each candidate to its source through an integer foreign key.
- Support separate wording and decision saves, original-baseline Restore, candidate Reset, applicability overrides, bulk acceptance and Undo, and scoped Plan Undo. Preserve saved checks, chat continuity, and unaffected work across reopen.
- Distinguish untouched defaults from explicit saves. Changed wording transfers bulk ownership to manual so later bulk Undo cannot erase that draft.
- Require backend-validated CODEOWNER context for override attribution and backend-loaded current catalog context for bulk acceptance. Stored attribution is metadata, not authorization proof.
- Allow an explicit Exclude decision in Plan without an applicability override, including accepted Rule Issue recommendations and browser recovery. Exclusion records a non-promotion decision; adding or updating a non-applicable candidate still requires its saved override.
- Guard grouped changes transactionally and reject stale candidate, override, or operation state. Restoring an override does not automatically reselect cleared Plan membership.

Run the isolated persistence tests without staging assets, opening browsers, or invoking AI:

```powershell
node --test .\hosted_copilot\NewTools\tests\sqlite-working-store.test.mjs
```

- Persist complete source context, independently assessed members, synthesized assessments, recommendations, and imported Rule Issue evidence using integer relationships and controlled-value lookups. Retain removed-source evidence without inventing a current inventory binding.
- Initialize from existing v4 display and Rule Issue artifacts with `initializeFromDisplay`. Preserve each artifact's source order and keep AI advice separate from saved maintainer decisions.
- Load all SQL-owned working data consistently through `loadWorkingData`, including checks, overrides, bulk ownership, conversations, model profiles, and audits. The backend attaches the authoritative catalog and capacity projection; SQL does not duplicate them.
- Construct the runtime display and complete Rule Issue response from SQL evidence, the current authoritative catalog/protected inputs, and current guidance capacity. Both server entrypoints, check/chat metadata, and inference workers use this projection without reading staged display artifacts. Existing catalog-binding and request-ownership checks remain required; missing or stale SQL does not silently fall back to artifact data.
- Require PowerShell alongside Node for v4 artifact validation and bridge tests. Database schema version 8 adds advisory model-retirement references to named chat profiles, supported model/effort associations, and per-message attribution. Schemas 5, 6, and 7 require the explicit additive upgrade below; other earlier standalone schemas are rejected without replacement. Ordinary reads never upgrade SQL.

- Use `-WorkingDatabasePath` to select a private database outside the source repository and served site, without links or junctions. The default is beneath the environment's local application-data directory. Stage-only mode does not initialize or modify SQL.
- Bootstrap profiles from `initialModelProfiles` in [the Workbench configuration](config/workbench.json) only when SQL model configuration is uninitialized. Validate first-run settings before persisting them. Both runtime roles read SQL; launch-time model and effort overrides are not supported.
- Send `/working-data` requests through the existing operation-token boundary using an ASCII `payloadBase64` envelope. Accept only public named operations; the server supplies database location, authoritative hashes, intake, and identity. Browser requests cannot submit approval results or override backend context.
- Recover existing New browser work transactionally during explicit initialization. Retained browser check evidence is not backend approval proof. Capture memory-only chats from the originating open page before any live reload; a fresh page refuses initialization over existing browser work.
- Save composer input and prepare each chat request in order, capturing its model assignment in SQL. Workers accept validated answers before delivering them. Interrupted work is recorded without replay; lost delivery can recover the exact accepted answer.
- Preserve one continuous conversation per item/view until explicit New Chat. New Chat preserves unsent input and unrelated chats; applying catalog changes or clearing completed decisions must not clear chat history.
- Reset the current conversation and preserve the latest unsent input in one revision-checked transaction. Composer saves, New Chat, and targeted chat recovery validate current catalog bindings without rebuilding the Workbench display, assessment evidence, or guidance-capacity projection. Queued composer edits coalesce to the latest input without replacing an in-flight save. Clear visible history and show `New chat started.` only after confirmed completion; failures preserve history and input.
- Treat failed or unconfirmed saves explicitly. Preserve attempted edits and the last confirmed state, and block further decision writes when a successful save cannot be hydrated.

### Repairing A Newline-Only Protected Catalog Binding

For explicit artifact intake or recovery, the display generator has a non-AI repair mode for a protected catalog whose raw bytes changed only through newline serialization. Ordinary SQL reopening does not use this repair path. It must reproduce the existing digest from a newline variant of the current file, verify the unchanged instruction-catalog binding, and match the complete protected-rule and source-file projection. Changed wording, metadata, source evidence, or an unprovable old digest fails without writing output.

```powershell
& .\hosted_copilot\NewTools\internal\reconciliation\New-WorkbenchDisplay.ps1 `
    -RefreshProtectedCatalogBinding `
    -ExistingDisplayPath "$env:LOCALAPPDATA\hosted-new-workbench\site\workbench-display.json" `
    -OutputPath "$env:TEMP\repaired-workbench-display.json"
```

The output must be a new file outside the repository. Only the protected-catalog digest changes in the display data; assessments, candidates, source bindings, timestamps, and capacity remain unchanged. The command does not edit the protected catalog or Rule Issues, stage its output, update SQL, restart a server, or reload a browser. Applying a verified output is a separate approved operation. During browser-work recovery, retain the originating page and its conversations until transactional SQL recovery and saved-work parity are verified. Existing SQL data with a different catalog binding is not migrated by this command, and strict backend checks remain in force.

Validate this repair in isolation:

```powershell
& .\hosted_copilot\NewTools\tests\Test-RuleWorkbench.ps1 -Run protected-catalog-binding-refresh
```

Focused SQL/frontend, worker/HTTP, production relationship, and disposable-browser save/reopen checks cover the integrated source. Broader journey fixtures and deliberate live recovery remain unfinished; focused passes do not establish complete regression parity or authorize restaging, browser reloads, or live migration. Draft-file portability remains outside v1.

### Explicit SQL Schema Upgrade

[Update-WorkbenchWorkingStore.ps1](Update-WorkbenchWorkingStore.ps1) upgrades an existing schema-5, schema-6, or schema-7 New database to schema 8 in one transaction. Stop the New server and its workers before using it; leave Legacy and its saved work alone. A source update does not perform this operation.

```powershell
pwsh -NoProfile -File .\hosted_copilot\NewTools\Update-WorkbenchWorkingStore.ps1 -Help
pwsh -NoProfile -File .\hosted_copilot\NewTools\Update-WorkbenchWorkingStore.ps1 -Upgrade -WhatIf
pwsh -NoProfile -File .\hosted_copilot\NewTools\Update-WorkbenchWorkingStore.ps1 -Upgrade -Confirm
```

- Pass the same `-WorkingDatabasePath` used by the launcher when its database location is customized.
- Preserve existing work, model configuration, saved decisions, checks, conversations, composer input, and request states. Add the retirement lookup and a non-null model foreign key defaulting to None, plus one operational audit entry. Schemas 5 and 6 also gain chat-profile kinds, view mappings, and supported model/effort associations. Schema 5 also gains nullable chat-attribution references; no requests are replayed or recovered during upgrade.
- Keep older response attribution unknown, represented by `null` model and reasoning effort. Never backfill it from current configuration. Browser recovery preserves recorded attribution when available and retains unknown attribution when absent.
- Capture the owning chat panel's effective model and effort transactionally when a new SQL chat request begins. Its accepted response must match that assignment even if configuration changes during execution; subsequent requests use the new setting.
- Require explicit `-Upgrade`. No arguments, `-Help`, `-h`, `-Detailed`, native `-?`, and `-WhatIf` do not open SQL. Model listing and ordinary reads reject schemas 5, 6, and 7 with upgrade guidance rather than changing them.
- Report an already-current schema as no change. Reject missing databases and unsupported versions without initialization or replacement. Roll back the schema, version, and audit together on failure; an unconfirmed outcome requires inspecting saved state before retrying.
- Do not start or stop servers, restage assets, reload browsers, rebuild assessments, or invoke AI.

### Maintaining LLM Configuration

The New UI reads `cached-model-options` during initialization: supported efforts, retirement metadata, and current panel profiles come from one read-only SQL transaction. Opening the picker never invokes CLI discovery or updates SQL. During picker use, only explicit Refresh invokes `model-options` to rediscover and commit verified choices. Selection saves use the existing runtime authorization and one revision-guarded SQL transaction that validates the effective pair against the cached supported choices, without a metadata worker or CLI launch. The selected controls update immediately; confirmed saves update the shared statusbar without routine saving or success toasts. Failures remain explicit and preserve the draft for retry. No second persistent catalog is introduced.

The launcher's text output shows the effective model and effort for each profile under `LLM AVAILABILITY`. The following `LLM DISCOVERY` section prints selectable models in the same model ID order as the picker. Each `[FOUND]` row lists that model's supported efforts and the CLI version from the same startup check.

V1 has five independently assignable SQL model/effort profiles:

| SQL profile | Workflows using its model and reasoning effort |
| --- | --- |
| `default` | Source assessment/rebuild and explicit reassessment/reconciliation/adjudication |
| `ruleEvaluation` | Rule evaluation, including bounded relationship checks |
| `chat-details` | Candidate Details AI chat |
| `assessment-details` | Assessment Details AI chat |
| `rule-issue` | Rule Issue AI chat |

An unset chat profile inherits the current SQL `default` model/effort pair; an explicit chat override remains independent. These are panel profiles, not conversation-specific overrides. Initial SQL configuration uses GPT-6.2 Astra/high for `default` and GPT-6.2 Sol/high for `ruleEvaluation`; existing databases are never reseeded.

The shared `models` and `reasoning_efforts` lookups identify selections. `model_reasoning_efforts` stores verified CLI-supported pairs using integer foreign keys. Each successful server startup refreshes those associations without deleting configured or historical model identities. Startup and explicit Refresh establish the picker cache from CLI availability, not branding; ordinary selections use that cache. Standalone configuration updates and inference retain their fresh CLI checks. Policy is optional: omitted or `unconfigured` policy does not add a restriction to a CLI-listed model; an explicit `disabled` policy prevents selection, and malformed or unknown supplied policy fails explicitly. The Workbench does not change policy or infer enterprise defaults.

`model_retirement_statuses` defines `0 = None`, `1 = Retiring`, and `2 = Retired`; `models.retirement_status_id` references it. Discovery reads only retirement notice codes from the same CLI catalog's `infoMessages` and `warningMessages`: `model_pending_deprecation` means Retiring, and `model_deprecated` means Retired, taking precedence when both occur. Non-retirement notices do not imply retirement. The projection includes supported-family models even when policy or effort capability excludes them from selectable choices. Startup, explicit Refresh, and validated standalone configuration updates persist notices atomically with supported pairs; ordinary picker saves do not refresh either. Choices expose `retirementStatusId`. Retirement is advisory and does not disable selection or reset a profile. A discovered model without a retirement notice becomes None; an absent model retains its last status rather than being guessed Retired. Malformed metadata or failed persistence preserves the previous catalog. The picker presents retirement badges independently of availability and selection styling.

Both `default` and `ruleEvaluation` must have available models with supported efforts or startup fails. After those required profiles and CLI metadata pass validation, startup atomically refreshes supported pairs and resets only unusable explicit chat-panel overrides in SQL. Unavailable or disabled models and unsupported efforts cause the affected panel to inherit the complete default pair, exactly like Use Default; it follows later default changes rather than retaining a copied assignment. Valid explicit panels, saved work, and in-flight attribution are preserved. Resets are audited and reported by the launcher. Stale configuration revisions or failed metadata validation prevent the refresh and resets from committing. `-StageOnly` remains SQL-read-only and validates every effective profile without resetting overrides.

UI saves reject pairs absent from the cached supported choices, including an inherited default pair that is no longer in that cache. Script saves validate fresh CLI availability and efforts before persisting. Neither substitutes another selection. Startup recovery is not a background fallback during chat execution.

The composer exposes a compact, shared model/effort control for its owning panel. Both segments highlight together, with a lighter highlight on the hovered segment. Its `12px` labels show the model, effort, and `Default` or `User defined` status, separated from the effort by a middle dot. The model tooltip preserves its display-name casing; the effort/status tooltip reads `<Model> details, Effort Level: <Effort>, Chat LLM Settings: Default` or `User Defined` on one comma-separated line, without a context-size claim.

Open the picker to search SQL-cached supported choices or configure a model's supported effort levels; the model name has no chevron. Opening reveals the selected row by scrolling only the list when needed, without resetting later manual scrolling. Search replaces Copilot in the existing header slot. Hiding Search clears its filter; native text editing, undo, redo, and clipboard shortcuts remain local to the textbox. Explicit Refresh queries CLI availability, with its real request driving the animated divider below the header and a trail that enters from the left.

Model selection preserves an applicable panel draft or saved effort; otherwise it uses the first supported effort in Medium, Low, High, Extra High order. Selections save a complete supported pair through the same revision-guarded SQL operation as the script. Selecting the complete default pair or using Use Default removes only that panel's override and restores actual inheritance. Other pairs remain explicit. Effort changes update the existing composer and picker controls without rebuilding them or losing focus. Failed or stale saves preserve settings and unsaved input, with a centered Save selection retry as the only conditional footer content. Active requests keep their captured profile and disable their controls.

The focusable dialog retains keyboard ownership when its header or background is clicked, without adding a Tab stop. First Escape clears and hides visible Search and moves focus into the model list; the next Escape, or Escape from either search-free picker view, closes it and focuses the chat input. Outside clicks dismiss everything without stealing focus from the clicked control. Navigation or hiding the sidebar dismisses the picker without changing selection.

Display the curated command reference without reading SQL or contacting the CLI:

```powershell
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Help
```

The `-h` and `-Detailed` options show the same reference. Native `-?` and `Get-Help -Full` are also supported.

Use [Set-WorkbenchModelConfiguration.ps1](Set-WorkbenchModelConfiguration.ps1) independently of the server. Pass `-List` to show all five effective SQL profiles, model IDs, reasoning efforts, and explicit/inherited status without contacting the CLI or changing SQL:

```powershell
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -List
```

Running without arguments retains the same read-only listing behavior. Listing saved settings does not verify that those models are currently available in the CLI. `-List` cannot be combined with update arguments.

Replace `<MODEL_ID>` with an exact available CLI model ID:

```powershell
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile default -Model '<MODEL_ID>' -ReasoningEffort high
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile ruleEvaluation -Model '<MODEL_ID>' -ReasoningEffort high
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile chat-details -Model '<MODEL_ID>' -ReasoningEffort high
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile rule-issue -InheritDefault
```

- Select one of the five profiles using the workflow mapping above. Omitted effort retains the selected profile's effective effort, which must still be supported by the replacement model; an unsupported effort is an error, not an automatic substitution. `-InheritDefault` is explicit, applies only to chat profiles, and cannot be combined with model or effort arguments.
- Pass the same `-WorkingDatabasePath` used by the launcher when its database location is customized. The script requires an existing initialized SQL configuration and does not initialize or replace working data.
- Validate only the selected replacement against sessionless CLI metadata. An unavailable model in the other profile does not prevent repairing this profile. No inference or conversation is requested.
- Restrict V1 configuration to GPT (`gpt-`), Anthropic/Claude (`claude-`), Gemini (`gemini-`), and Grok (`grok-`) using the SQL `model_families` lookup. An available CLI model from another family is rejected before metadata validation or any SQL update. A recognized family still requires an available exact CLI model without an explicit policy restriction and a supported effort; branding does not prove availability.
- Save through the revision-guarded store operation, preserving all other explicit profiles. A concurrent configuration update requires rereading and retrying rather than overwriting it. Inherited profiles follow later default changes.
- Report previous and requested settings, explicit or retained reasoning effort, and validation progress. A successful save identifies the saved profile and revision and states which values changed or were unchanged. Saving identical values does not imply that a different model was selected.
- Use `-WhatIf` to validate the replacement without saving it. Authentication, policy, model, or effort failures leave SQL unchanged.
- Distinguish a model outside the allowed families, an unavailable exact model, a policy-disabled model, a model without reasoning-effort capability, and an available model that rejects the selected effort. Unsupported-effort errors name the model and effort, identify explicit or retained effort, and show only CLI-reported V1 options. Missing or malformed metadata cannot establish support; unexpected metadata values are not echoed.
- Apply changes to future requests only. Preserve current assessments, recommendations, decisions, Rule Issues, conversations, saved check evidence, and otherwise-valid approval checks. Existing and in-flight results retain their actual model attribution.
- Read SQL-backed runtime metadata before each new AI question, updating the owning panel's brand icon, model text, and reasoning effort in place before sending. Do not poll or refresh because of window focus or visibility changes. Preserve unsaved buffers, focus, history, and scroll; other explicit runtime reads cannot replace an active question's composer profile. Workers validate the captured pair against fresh CLI metadata before inference and retain actual response attribution independently of an earlier frontend read. Metadata requests use a separate bounded worker pool so they do not block assets or wait for an active AI worker.
- Capture model and effort once for the complete assessment/reconciliation/adjudication process. SQL configuration updates are permitted while it runs, but cannot switch that process's model or rewrite its recorded attribution. After completion, subsequent operations read the current SQL settings.
- Start an explicit assessment/reconciliation/adjudication run to produce new analysis with the updated settings. Updating configuration does not perform that run or replace its saved results.

## Local Saves And Recovery

New preserves automatic saves and recovery through its existing local browser session; SQL-backed model settings retain their separate persistence. The [V1 local-work boundary](../NewDocs/HOSTED_RULE_WORKBENCH_UI_SPEC.md#v1-local-work-and-recovery) excludes the Draft options menu and draft-file import/export, including local file backup and restore.

Removing file transfer does not erase saved decisions, migrate browser work into SQL, or change approved-rules output and the catalog/guidance workflow. Legacy remains unchanged.

## Status-Bar Icon Assets

New's status bar uses a 28px row, 12px text with a 16px line height, and 16px icon slots. The shell and narrow assistance drawer follow the shared status-height variable; toasts retain 4px clearance above the bar. The approval slot reserves enough fixed width for Draft, Ready, and Blocked without shifting adjacent entries.

The shared Save Status indicator confirms successful persistence regardless of what was saved, including model settings. It is not limited to draft autosave, export, or a particular storage format, and is not an audit trail. Update its Saved timestamp only after the owning save confirms success; reads, unchanged selections, pending writes, and failed writes cannot claim a new successful save.

The shared [runtime sprite](../workbench/sprite/sprite.svg) supplies these native 16px variants:

| Meaning | Sprite symbol |
| --- | --- |
| Branch | `codicon-git-branch` |
| Warning | `codicon-warning` |
| Excluded | `codicon-circle-slash` |
| Mapped | `fluent-link-multiple-16-regular` |
| Not Mapped | `fluent-link-dismiss-16-regular` |
| Promotion Approval | `codicon-shield` |

The source artwork and family runtime selections live in the shared [tools/internal/icons](../tools/internal/icons/) workflow. Regenerate its single sprite and complete source-inventory previews with:

```powershell
pwsh -NoProfile -File .\hosted_copilot\tools\internal\icons\New-WorkbenchSprite.ps1
```

Both launchers and their browser fixtures stage this same sprite and its manifest-owned legal notices into separate sites; there is no New icon inventory, generator, schema, or generated sprite copy. New's [statusbar.js](../NewWorkbench/statusbar.js) selects the icons above, while its [styles.css](../NewWorkbench/styles.css) owns sizing. Legacy retains its independent selections and styling.
