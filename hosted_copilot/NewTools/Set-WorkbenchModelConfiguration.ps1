<#
.SYNOPSIS
Lists or explicitly updates the New Hosted Workbench's SQL-owned LLM profiles.

.DESCRIPTION
V1 has five assignable SQL profiles. `default` is used by source
assessment/rebuild and explicit reassessment/reconciliation/adjudication.
`ruleEvaluation` is used by the rule evaluation workflow, including bounded
relationship checks. `chat-details`, `assessment-details`, and `rule-issue` select
independent chat-panel model/effort pairs. Unset chat profiles inherit the current
SQL default; -InheritDefault explicitly removes a chat override.

Use -List to display saved SQL settings without contacting the CLI or changing SQL.
Running without arguments retains the same read-only behavior.
An update reports the previous and requested settings, whether reasoning effort was
retained, validation progress, and the saved outcome. Validation failures stop the
update without saving; no success is reported. Errors distinguish unavailable or
disabled models from missing reasoning-effort support and unsupported effort values.
Supported V1 effort options are reported only from verified CLI metadata.

Reads an existing database without starting the Workbench. An update validates only
the selected replacement profile against sessionless Copilot CLI metadata, then saves
only that profile atomically using the previously read SQL configuration revision.
An unavailable model in the other profile does not prevent repairing this profile.
No inference, browser reload, database initialization, or automatic fallback occurs.
V1 permits only GPT, Anthropic/Claude, Gemini, and Grok model families.

.PARAMETER WorkingDatabasePath
Specifies the existing private working database. Defaults to the launcher's
environment-based local application-data location.

.PARAMETER List
Lists all five effective SQL profiles, model IDs, efforts, and inheritance without contacting
the CLI or changing SQL. This does not verify current CLI availability.
Cannot be combined with update arguments. Running without arguments also lists settings.

.PARAMETER Profile
Selects default, ruleEvaluation, chat-details, assessment-details, or rule-issue.
default serves source assessment/rebuild and explicit reassessment/reconciliation/adjudication.
ruleEvaluation runs the rule evaluation workflow, including bounded relationship checks.
chat-details, assessment-details, and rule-issue select their respective chat panels.
Changing a chat profile preserves all other explicit profile assignments.
Changing default affects future inherited chats but not explicit chat overrides.

.PARAMETER InheritDefault
Removes the selected chat-panel override after validating the current default.
The chat then inherits both model and effort. Cannot target default or ruleEvaluation,
or be combined with Model or ReasoningEffort.

.PARAMETER Model
Specifies the exact replacement CLI model ID to persist in SQL.

.PARAMETER ReasoningEffort
Optionally replaces the selected profile's effort. Otherwise its saved effort is kept
and validated against the replacement model.

.PARAMETER EvaluatorCommand
Specifies the Copilot CLI executable used for metadata validation, not inference.

.PARAMETER WhatIf
Validates the selected replacement against CLI metadata without saving to SQL.

.PARAMETER Confirm
Requests confirmation before saving the validated replacement to SQL.

.PARAMETER Help
Displays the curated command reference without reading SQL or contacting the CLI.
The alias -h displays the same reference.

.PARAMETER Detailed
Displays the curated command reference without reading SQL or contacting the CLI.
Native -? and Get-Help -Full remain available.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Help
Shows the profile-to-workflow mapping, update options, safety rules, and examples.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -List
Shows all five effective SQL profiles without contacting the CLI.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile default -Model 'MODEL_ID' -ReasoningEffort high
Updates the model for assessment/rebuild, explicit reassessment, and inherited chats.
Replace MODEL_ID with an exact enabled CLI model ID.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile ruleEvaluation -Model 'MODEL_ID' -ReasoningEffort medium
Updates rule evaluation without changing the shared default profile.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile chat-details -Model 'MODEL_ID' -ReasoningEffort high
Updates Candidate Details chat independently of the other panels.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile rule-issue -InheritDefault
Resets Rule Issue chat to inherit the current SQL default pair.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Set-WorkbenchModelConfiguration.ps1 -Profile default -Model 'MODEL_ID' -WhatIf
Validates the replacement against CLI metadata without saving it; omitted effort is preserved.

.NOTES
V1 has five assignable SQL profiles. Missing chat overrides
inherit the current default pair; partial pairs and invalid explicit choices fail.
Allowed families are GPT, Anthropic/Claude, Gemini, and Grok. The exact replacement
model must be enabled in the CLI and support the selected reasoning effort.
Updates affect future requests only. Saved work, existing analysis, in-flight
attribution, and otherwise-valid completed checks are preserved.
AI chat reads SQL before each new question and updates its composer branding and
effort then, without polling or background refresh.
An assessment/reconciliation/adjudication process keeps its captured model and
effort for the entire run. Configuration updates are allowed while it runs;
subsequent work reads the updated SQL settings after completion.
An explicit assessment/reconciliation/adjudication run is required to replace
analysis; this configuration command never runs that workflow.

.LINK
https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_comment_based_help
#>
[CmdletBinding(DefaultParameterSetName = 'Show', SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory, ParameterSetName = 'Help')]
    [Alias('h')][switch]$Help,
    [Parameter(Mandatory, ParameterSetName = 'Detailed')]
    [switch]$Detailed,
    [Parameter(ParameterSetName = 'Show')]
    [switch]$List,
    [ValidateNotNullOrEmpty()][string]$WorkingDatabasePath = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'hosted-new-workbench\working.sqlite'),
    [Parameter(Mandatory, ParameterSetName = 'Update')]
    [Parameter(Mandatory, ParameterSetName = 'Inherit')]
    [ValidateSet('default', 'ruleEvaluation', 'chat-details', 'assessment-details', 'rule-issue')][string]$Profile,
    [Parameter(Mandatory, ParameterSetName = 'Inherit')]
    [switch]$InheritDefault,
    [Parameter(Mandatory, ParameterSetName = 'Update')]
    [ValidateNotNullOrEmpty()][string]$Model,
    [Parameter(ParameterSetName = 'Update')]
    [ValidateSet('low', 'medium', 'high', 'xhigh')][string]$ReasoningEffort,
    [Parameter(ParameterSetName = 'Update')]
    [Parameter(ParameterSetName = 'Inherit')]
    [ValidateNotNullOrEmpty()][string]$EvaluatorCommand = 'copilot'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($Help -or $Detailed) {
    Import-Module (Join-Path $PSScriptRoot 'modules/shared/HostedCommandHelp.psm1') -Force
    Show-HostedCommandHelp -ScriptPath $PSCommandPath -DisplayName 'New Workbench LLM Configuration' -ParameterGroups ([ordered]@{
        'Profiles and database' = @('List', 'Profile', 'Model', 'ReasoningEffort', 'InheritDefault', 'WorkingDatabasePath')
        'Validation and safety' = @('EvaluatorCommand', 'WhatIf', 'Confirm')
    })
    return
}
Import-Module (Join-Path $PSScriptRoot 'modules/workbench/WorkingStore.psm1')
Import-Module (Join-Path $PSScriptRoot 'modules/shared/HostedCli.psm1')
Import-Module (Join-Path $PSScriptRoot 'modules/shared/HostedToolkit.Helpers.psm1')

$databasePath = [IO.Path]::GetFullPath($WorkingDatabasePath)
$configuration = Invoke-WorkbenchWorkingStore -DatabasePath $databasePath -Operation 'model-selections'
if ($PSCmdlet.ParameterSetName -cin @('Update', 'Inherit')) {
    if ($PSCmdlet.ParameterSetName -ceq 'Inherit' -and (-not $InheritDefault -or $Profile -cin @('default', 'ruleEvaluation'))) {
        throw 'Only the three chat profiles can explicitly inherit default. No SQL update was performed.'
    }
    $profiles = [ordered]@{}
    foreach ($entry in $configuration.profiles.PSObject.Properties) { $profiles[$entry.Name] = $entry.Value }
    $replacement = if ($InheritDefault) { $configuration.effectiveProfiles.default } else {
        Resolve-HostedLlmProfile -Profile $Profile -Profiles $profiles -Model $Model -ReasoningEffort $ReasoningEffort
    }
    $previous = $configuration.effectiveProfiles.$Profile
    Write-Output "Requested update for profile '$Profile': model '$($replacement.model)', reasoning effort '$($replacement.reasoningEffort)'."
    Write-Output "Previously saved setting: model '$($previous.model)', reasoning effort '$($previous.reasoningEffort)'."
    if ($PSBoundParameters.ContainsKey('ReasoningEffort')) {
        Write-Output "Reasoning effort explicitly requested: '$($replacement.reasoningEffort)'."
    } else {
        Write-Output "Reasoning effort omitted: retaining saved '$($replacement.reasoningEffort)' and validating it against the requested model."
    }
    Write-Output 'Validating the allowed model family, CLI availability, enabled policy, and reasoning-effort support. SQL has not been changed; no inference is requested.'
    try {
        $metadata = Test-WorkbenchModelSelection -DatabasePath $databasePath -Profile $Profile -Settings $replacement -EvaluatorCommand $EvaluatorCommand
    } catch {
        Write-Output "CLI validation failed for profile '$Profile'. No SQL update was performed; see the error for the validation failure."
        $failure = $_.Exception.GetBaseException()
        $detail = switch -CaseSensitive ($failure.Data['HostedCliFailureKind']) {
            'model-unavailable' { "Model '$($replacement.model)' was not found in the installed CLI model catalog. No fallback model was selected." }
            'model-disabled' { "Model '$($replacement.model)' is listed by the CLI but disabled by account policy. Choose an enabled model or resolve the policy restriction." }
            'reasoning-effort-unavailable' { "Model '$($replacement.model)' is available and enabled but does not support reasoning effort. Requested effort: '$($replacement.reasoningEffort)'." }
            'reasoning-effort-unsupported' {
                $supported = @($failure.Data['HostedCliSupportedReasoningEfforts'])
                $options = if ($supported.Count) { $supported -join ', ' } else { 'none' }
                $source = if ($PSBoundParameters.ContainsKey('ReasoningEffort')) {
                    'The effort was explicitly requested.'
                } else {
                    'The effort was retained from SQL because -ReasoningEffort was omitted.'
                }
                "Model '$($replacement.model)' is available and enabled in the CLI.`nIt does not support reasoning effort '$($replacement.reasoningEffort)'.`nSupported V1 efforts reported by the CLI: $options.`n$source Specify a supported -ReasoningEffort and retry; no fallback was selected."
            }
        }
        if ($detail) {
            throw [InvalidOperationException]::new("Cannot update profile '$Profile'.`n$detail`nNo SQL update was performed. Previously saved setting: '$($previous.model)/$($previous.reasoningEffort)'.", $failure)
        }
        throw
    }
    Write-Output "Validation passed: model '$($replacement.model)' is enabled and supports reasoning effort '$($replacement.reasoningEffort)'."
    if ($PSCmdlet.ShouldProcess('New Hosted Workbench SQL configuration', "Update the $Profile LLM profile")) {
        Write-Output "Saving the validated profile using SQL configuration revision $($configuration.revision)."
        $null = Invoke-WorkbenchWorkingStore -DatabasePath $databasePath -Operation 'save-supported-model-efforts' -Arguments @{
            models = @($metadata.models); retirementStatuses = @($metadata.retirementStatuses)
        }
        $configuration = Invoke-WorkbenchWorkingStore -DatabasePath $databasePath -Operation 'save-model-profile' -Arguments @{
            expectedRevision = $configuration.revision
            profile = $Profile
            settings = $(if ($InheritDefault) { $null } else { $replacement })
        }
        $saved = $configuration.effectiveProfiles.$Profile
        Write-Output "SQL model configuration saved for profile '$Profile' (revision $($configuration.revision))."
        if ($previous.model -ceq $saved.model) {
            Write-Output "Model unchanged: '$($saved.model)'."
        } else {
            Write-Output "Model changed: '$($previous.model)' -> '$($saved.model)'."
        }
        if ($previous.reasoningEffort -ceq $saved.reasoningEffort) {
            Write-Output "Reasoning effort unchanged: '$($saved.reasoningEffort)'."
        } else {
            Write-Output "Reasoning effort changed: '$($previous.reasoningEffort)' -> '$($saved.reasoningEffort)'."
        }
        Write-Output 'Other explicit profiles, saved work, and check evidence were preserved. Inherited chats follow default on future requests; existing analysis was not rerun.'
    } else {
        Write-Output 'No SQL update was performed. Validation passed, but the save was not performed; the table below shows the previously read SQL settings.'
    }
} else {
    Write-Output 'Listing saved SQL settings only. No SQL update was performed; CLI availability was not checked.'
}

Write-Output "SQL model configuration (revision $($configuration.revision)):"
@('default', 'ruleEvaluation', 'chat-details', 'assessment-details', 'rule-issue') | ForEach-Object {
    [pscustomobject]@{
        Profile = $_
        Model = $configuration.effectiveProfiles.$_.model
        ReasoningEffort = $configuration.effectiveProfiles.$_.reasoningEffort
        Setting = $(if ($null -eq $configuration.profiles.PSObject.Properties[$_]) { 'Inherited default' } else { 'Explicit' })
    }
} | Format-Table -AutoSize
