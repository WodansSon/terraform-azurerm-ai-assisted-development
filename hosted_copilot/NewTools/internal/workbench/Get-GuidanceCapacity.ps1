[CmdletBinding()]
param(
    [string]$HostedRoot = (Join-Path $PSScriptRoot '../../..'),

    [string]$DescriptorPath = 'NewTools/config/workbench.json',

    [ValidateSet('Text', 'Json')]
    [string]$OutputFormat = 'Text'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$validationOutputModulePath = Join-Path $PSScriptRoot '../../modules/shared/ValidationOutput.psm1'
Import-Module -Name $validationOutputModulePath -Force
Import-Module (Join-Path $PSScriptRoot '../../modules/shared/HostedAdoption.psm1') -Force

$resolvedHostedRoot = [IO.Path]::GetFullPath($HostedRoot)
$result = Get-HostedGuidanceCapacity -HostedRoot $resolvedHostedRoot -DescriptorPath $DescriptorPath

if ($OutputFormat -eq 'Json') {
    $result | ConvertTo-Json -Depth 8
}
else {
    Write-ValidationSectionHeader -Title 'Hosted guidance capacity'
    Write-ValidationSummary -Fields ([ordered]@{
        Status = $result.status.ToUpperInvariant()
        Estimator = $result.estimator
        'Safety Margin' = "$($result.safetyMarginPercent)%"
        Reports = $result.reportCount
    })
    Write-ValidationSectionHeader -Title 'Capacity reports'
    $rows = @($result.reports | ForEach-Object {
        [pscustomobject]@{
            surface = $_.name
            capacity = "$($_.guardedTokens) / $($_.budgetTokens) guarded tokens; $($_.budgetHeadroomTokens) headroom"
        }
    })
    Write-ValidationTwoColumnTable -Rows $rows -FirstHeader 'surface' -FirstProperty 'surface' -SecondHeader 'capacity' -SecondProperty 'capacity'
    Complete-ValidationTextOutput
}

if ($result.status -eq 'failed') {
    exit 1
}
