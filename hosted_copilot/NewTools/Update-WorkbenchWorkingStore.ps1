<#
.SYNOPSIS
Explicitly upgrades an existing New Hosted Workbench SQL database.

.DESCRIPTION
Upgrades schema 5, 6, 7, or 8 to schema 9 in one transaction, allowing maintainers
to record Keep Both as Written for individual checked overlaps without accepting
any existing findings. Schemas before 8 also gain advisory model retirement
statuses. Schemas 5 and 6 also gain named chat profiles and supported
model/effort combinations. Schema 5 also gains chat attribution
references while preserving existing work, configuration, checks,
conversations, composer input, and request states. Older responses retain unknown
attribution; the command does not assign them today's configured model.

Stop the New Workbench server and its workers before upgrading. This command does
not stop processes, initialize or replace databases, recover browser drafts,
restage assets, reload browsers, rebuild assessments, or invoke AI.
Ordinary reads and model-configuration listing never perform this upgrade.
Schema 9 is already current and produces a confirmed no-change result.
Other schema versions are rejected without replacement.

.PARAMETER Upgrade
Explicitly requests the additive upgrade to schema 9. Without this option the
command displays help without opening SQL.

.PARAMETER WorkingDatabasePath
Specifies the existing private database used by the New launcher. The default
uses the environment's local application-data directory.

.PARAMETER WhatIf
Shows the requested operation without opening or changing SQL.

.PARAMETER Confirm
Requests confirmation before opening SQL for the explicit upgrade.

.PARAMETER Help
Shows curated help without opening SQL. The alias -h shows the same reference.

.PARAMETER Detailed
Shows curated help without opening SQL. Native -? and Get-Help -Full are supported.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Update-WorkbenchWorkingStore.ps1 -Help
Shows the upgrade scope and preservation boundaries without accessing SQL.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Update-WorkbenchWorkingStore.ps1 -Upgrade -WhatIf
Previews the explicit upgrade without opening or changing SQL.

.EXAMPLE
pwsh -NoProfile -File .\hosted_copilot\NewTools\Update-WorkbenchWorkingStore.ps1 -Upgrade -Confirm
Requests confirmation before upgrading the existing New database.

.NOTES
Stop only the New Workbench and its workers before use; Legacy is unaffected.
Failures do not report success. An unconfirmed outcome requires inspecting saved
state before retrying. No live database upgrade is implied by a source update.

.LINK
https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_comment_based_help
#>
[CmdletBinding(DefaultParameterSetName = 'Help', SupportsShouldProcess = $true)]
param(
    [Parameter(ParameterSetName = 'Help')]
    [Alias('h')][switch]$Help,
    [Parameter(Mandatory, ParameterSetName = 'Detailed')]
    [switch]$Detailed,
    [Parameter(Mandatory, ParameterSetName = 'Upgrade')]
    [switch]$Upgrade,
    [ValidateNotNullOrEmpty()][string]$WorkingDatabasePath = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'hosted-new-workbench\working.sqlite')
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($PSCmdlet.ParameterSetName -cne 'Upgrade') {
    Import-Module (Join-Path $PSScriptRoot 'modules/shared/HostedCommandHelp.psm1') -Force
    Show-HostedCommandHelp -ScriptPath $PSCommandPath -DisplayName 'New Workbench SQL Upgrade' -ParameterGroups ([ordered]@{
        'Upgrade and database' = @('Upgrade', 'WorkingDatabasePath')
        'Safety' = @('WhatIf', 'Confirm')
    })
    return
}
if (-not $Upgrade) { throw 'Upgrade must be explicitly enabled; SQL was not opened.' }
if (-not $PSCmdlet.ShouldProcess('New Hosted Workbench SQL database', 'Upgrade schema 5, 6, 7, or 8 to 9 while preserving saved work')) {
    Write-Output 'No SQL schema update was performed; SQL was not opened.'
    return
}

Import-Module (Join-Path $PSScriptRoot 'modules/workbench/WorkingStore.psm1')
$result = Invoke-WorkbenchWorkingStore -DatabasePath ([IO.Path]::GetFullPath($WorkingDatabasePath)) -Operation 'upgrade-schema'
if ($result.upgraded) {
    Write-Output "SQL schema upgraded: $($result.previousVersion) -> $($result.schemaVersion)."
    Write-Output 'Existing work, model configuration, checks, conversations, composer input, and request states were preserved. No requests were replayed.'
} else {
    Write-Output "SQL schema $($result.schemaVersion) is already current. No schema update was performed."
}
Write-Output "Retained responses with unknown model attribution: $($result.unattributedResponses). No current model was substituted."
Write-Output 'No assets were restaged, browsers reloaded, assessments rebuilt, or AI invoked.'
