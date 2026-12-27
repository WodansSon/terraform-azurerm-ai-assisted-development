#Requires -Version 7.2
[CmdletBinding()]
param([switch]$Update)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$config = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'config/ai-model.json') -Raw | ConvertFrom-Json
if ($config.displayName -isnot [string] -or $config.displayName -cnotmatch '\A[A-Za-z0-9][A-Za-z0-9.-]*( [A-Za-z0-9.-]+)*\z' -or
    $config.modelId -isnot [string] -or $config.modelId -cne $config.displayName.ToLowerInvariant().Replace(' ', '-') -or
    $config.reasoningEffort -isnot [string] -or $config.reasoningEffort -cnotmatch '\A[a-z][a-z0-9-]*\z') {
    throw 'Expected a display name, its lowercase hyphenated modelId and a reasoningEffort in tools/config/ai-model.json'
}

$label = "$($config.displayName) $($config.reasoningEffort)"
$markdown = [regex]'`[^`\r\n]+`<!-- \{\{LLM\}\} -->'
$placeholder = [regex]'(?m)^([ \t]*placeholder: )"[^"\r\n]+" # \{\{LLM\}\}(?=\r?$)'
$required = @('README.md', 'installer/README.md', 'docs/TROUBLESHOOTING.md', '.github/ISSUE_TEMPLATE/bug_report.yml')
$changes = @{}
$files = git -C $root -c core.quotePath=false ls-files --cached --others --exclude-standard -- '*.md' '*.yml' '*.yaml' '*.ps1' '*.psm1' '*.sh' '*.json' `
    ':(exclude)CHANGELOG*.md' ':(exclude).changelog/**' ':(exclude)tools/regression/cases/**' `
    ':(exclude)tools/regression/results/**' ':(exclude)tools/config/ai-model.json' ':(exclude)docs/maintainers/AI_REGRESSION_HARNESS.md'
if ($LASTEXITCODE) { throw 'Cannot list toolkit sources for preferred model validation' }

foreach ($path in $files) {
    $file = Join-Path $root $path
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { continue }
    if ([IO.File]::GetAttributes($file) -band [IO.FileAttributes]::ReparsePoint) {
        throw "${path}: expected a regular file for preferred model validation"
    }
    $text = [IO.File]::ReadAllText($file, [Text.UTF8Encoding]::new($false, $true))
    $pattern = $null
    if ($path -like '*.md') {
        $pattern = $markdown
        $replacement = '`' + $label + '`<!-- {{LLM}} -->'
    }
    elseif ($path -match '\.ya?ml$') {
        $pattern = $placeholder
        $replacement = '${1}"' + $label + '" # {{LLM}}'
    }

    $unmarked = $text
    if ($pattern -and $pattern.IsMatch($text)) {
        $required = @($required | Where-Object { $_ -cne $path })
        $unmarked = $pattern.Replace($text, '')
        $updated = $pattern.Replace($text, $replacement)
        if ($updated -cne $text) { $changes[$path] = $updated }
    }
    if ($pattern -and $unmarked.Replace('`{{LLM}}`', '').Contains('{{LLM}}')) {
        throw "${path}: invalid preferred model marker. See CONTRIBUTING.md"
    }
    if ($unmarked.Contains($config.modelId, [StringComparison]::OrdinalIgnoreCase) -or
        $unmarked.Contains($config.displayName, [StringComparison]::OrdinalIgnoreCase)) {
        throw "${path}: use the configured modelId in code or a marked model label in documentation. See CONTRIBUTING.md"
    }
}

if ($required.Count) { throw "Missing preferred model marker in: $($required -join ', ')" }
if ($changes.Count -and -not $Update) {
    throw "Stale preferred model in $($changes.Keys -join ', '). Run pwsh -File ./tools/Sync-AIModel.ps1 -Update"
}
foreach ($path in $changes.Keys) {
    [IO.File]::WriteAllText((Join-Path $root $path), $changes[$path])
    Write-Output "Updated $path"
}
Write-Output "Preferred model: $label ($($config.modelId))"
