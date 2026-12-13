[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string]$ManifestPath
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot '../installer/modules/powershell/ConfigParser.psm1')
$manifest = Get-ManifestConfig -ManifestPath $ManifestPath
foreach ($section in 'MAIN_FILES', 'INSTRUCTION_FILES', 'PROMPT_FILES', 'SKILL_FILES', 'UNIVERSAL_FILES') {
    $manifest.Sections[$section]
}
