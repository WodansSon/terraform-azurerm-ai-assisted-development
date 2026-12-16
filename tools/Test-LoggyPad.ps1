#Requires -Version 7.2
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$sourceRoot = Split-Path -Parent $PSScriptRoot
$fixture = Join-Path ([IO.Path]::GetTempPath()) "loggypad-$([guid]::NewGuid())"
$tool = Join-Path $fixture 'tools/LoggyPad.ps1'
$config = Join-Path $fixture 'tools/config/loggypad.json'
$changelog = Join-Path $fixture 'CHANGELOG.md'
$entry = Join-Path $fixture '.changelog/2.json'

function Assert-Rejected([scriptblock]$Command, [string]$Expected) {
    try { $null = & $Command }
    catch {
        if ($_.Exception.Message -notmatch $Expected) { throw }
        return
    }
    throw "Expected rejection matching '$Expected': $Command"
}

function Get-Snapshot {
    (Get-ChildItem -LiteralPath $fixture -Recurse -File -Force | Sort-Object FullName |
        ForEach-Object { "$($_.FullName):$((Get-FileHash -LiteralPath $_.FullName).Hash)" }) -join "`n"
}

function Invoke-Wizard([string[]]$Answers, [string]$Number) {
    $responses = [Collections.Generic.Queue[string]]::new($Answers)
    function Read-Host([string]$Prompt) {
        if (!$responses.Count) { throw "Unexpected prompt: $Prompt" }
        $responses.Dequeue()
    }
    $options = @{}
    if ($Number) { $options.PR = $Number }
    & $tool -Interactive @options 6>$null
    if ($responses.Count) { throw 'LoggyPad did not ask all expected questions' }
}

# Only simulate Git's read-only answers. Never create or change a branch, tag or index.
function git {
    if ($args[0] -ne '-C' -or $args[1] -ne $fixture) { throw "Unexpected Git root: $args" }
    $script:LASTEXITCODE = 0
    switch ($args[2]) {
        'branch' { 'main' }
        'rev-parse' { 'head' }
        'merge-base' { 'base' }
        'status' { if ($dirty) { ' M CHANGELOG.md' } }
        'tag' { }
        'diff' { 'CHANGELOG.md' }
        'ls-files' { $tracked }
        default { throw "Unexpected Git command: $args" }
    }
}

try {
    $null = [IO.Directory]::CreateDirectory((Split-Path -Parent $config))
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'LoggyPad.ps1') -Destination $tool
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'config/loggypad.json') -Destination $config
    Copy-Item -Path (Join-Path $sourceRoot 'CHANGELOG*.md') -Destination $fixture
    $original = [IO.File]::ReadAllText($changelog).Replace("`r`n", "`n")
    $latest = [version]([regex]::Match($original, '(?m)^## \[([0-9.]+)\]').Groups[1].Value)
    $next = "$($latest.Major + 1).0.0"
    $patch = "$($latest.Major + 1).0.1"
    $archive = Join-Path $fixture "CHANGELOG-v$($latest.Major).md"
    $dirty = $false
    $tracked = @('.changelog/2.json')

    Assert-Rejected { & $tool -Validate -CheckBranch } 'pending'
    $null = & $tool -Validate -CheckBranch -ChangelogReason 'Test-only change'
    $null = & $tool -Add -Section 'Bug Fixes' -Tag Dependencies -Body 'Last group.'
    $pendingPreview = & $tool -Preview
    $em = "`u{2003}"
    $item = "$em$em`u{2022}"
    if ($pendingPreview -cne "## Unreleased`n`n### INTERNAL CHANGES:`n`n$em**BUG FIXES:**`n`n$item **Dependencies** - Last group.") {
        throw "Unexpected placeholder link, empty section or incorrect nesting: $pendingPreview"
    }
    Assert-Rejected { & $tool -Release $next } 'placeholder'
    Assert-Rejected { & $tool -Validate -CheckBranch -PR 2 } 'Rename'
    Move-Item -LiteralPath (Join-Path $fixture '.changelog/0.json') -Destination $entry
    $null = & $tool -Add -PR 10 -Section 'Bug Fixes' -Tag Review -Body 'Second review.'
    $null = & $tool -Add -PR 2 -Section 'Bug Fixes' -Tag Review -Body 'First review.'
    $null = & $tool -Add -PR 2 -Section 'Bug Fixes' -Tag Review -Body 'Another finding.'
    $null = & $tool -Add -PR 10 -Section 'Bug Fixes' -Tag Documentation -Body 'Correct examples.'
    $null = & $tool -Add -PR 2 -Section Enhancements -Tag Testing -Body 'Improve coverage.'
    $null = & $tool -Add -PR 10 -Section 'Bug Fixes' -Tag LoggyPad -Body 'Correct preview.'
    $null = & $tool -Add -PR 2 -Section Features -Tag Implementation -Body 'First section.'
    $null = & $tool -Add -PR 2 -Section Notes -Tag 'Major Version' -Body 'Upgrade first.'
    $before = Get-Snapshot
    $null = & $tool -Validate -CheckBranch -PR 2
    Assert-Rejected { & $tool -Validate -CheckBranch -PR 10 } '10.json'
    Assert-Rejected { & $tool -Add -Section 'Bug Fixes' -Tag Review -Body 'First review.' } 'duplicate'
    Assert-Rejected { & $tool -Add -Section Features -Tag Wrong -Body 'Invalid.' } 'unknown'
    Assert-Rejected { & $tool -Add -Section Notes -Tag Review -Body 'Invalid.' } "Tag 'Review' is not valid for section 'Notes'"
    Assert-Rejected { & $tool -Add -Section Features -Tag Upgrade -Body 'Invalid.' } "Tag 'Upgrade' is not valid for section 'Features'"
    Assert-Rejected { & $tool -Add -Section Features -Tag Review -Body "Icon `u{1F680}" } 'emoji'
    Assert-Rejected { & $tool -Preview -Version $latest } 'newer'
    Assert-Rejected { & $tool -Extract $latest -ForPublication } 'pending'
    Assert-Rejected { & $tool -Release $latest } 'newer'
    $dirty = $true
    Assert-Rejected { & $tool -Release $next } 'clean main'
    $dirty = $false
    Assert-Rejected { & $tool -Release $next } 'untracked entry .changelog/10.json'
    $tracked += '.changelog/10.json'
    $preview = & $tool -Preview -Version $next
    $repo = 'https://github.com/WodansSon/terraform-azurerm-ai-assisted-development'
    $expectedBody = @"
**NOTES:**

* **Major Version**: Upgrade first. ([#2]($repo/pull/2))

### USER-FACING CHANGES:

$em**FEATURES:**

$item **Implementation** - First section. ([#2]($repo/pull/2))

$em**ENHANCEMENTS:**

$item **Testing** - Improve coverage. ([#2]($repo/pull/2))

$em**BUG FIXES:**

$item **Documentation** - Correct examples. ([#10]($repo/pull/10))\
$item **Review** - First review. ([#2]($repo/pull/2))\
$item **Review** - Another finding. ([#2]($repo/pull/2))\
$item **Review** - Second review. ([#10]($repo/pull/10))

### INTERNAL CHANGES:

$em**BUG FIXES:**

$item **Dependencies** - Last group. ([#2]($repo/pull/2))\
$item **LoggyPad** - Correct preview. ([#10]($repo/pull/10))
"@
    $expectedBody = $expectedBody.Replace("`r`n", "`n")
    if ($preview -cne "## $next (Unreleased)`n`n$expectedBody") {
        throw "Incorrect preview order or formatting: $preview"
    }
    if ((Get-Snapshot) -ne $before) { throw 'Preview, validation or a failed write changed the fixture' }

    $good = [IO.File]::ReadAllText($entry)
    foreach ($bad in @('[]', '{}', '[{}]', '[null]', '[{"section":"Features","tag":"Review","body":" "}]',
        '[{"section":"Bug Fixes","tag":"Review","body":"two\nlines"}]', '[{"section":"Features","tag":"Documentation","body":4}]',
        '[{"section":"Features","tag":"Review","body":"one","body":"two"}]', '[')) {
        [IO.File]::WriteAllText($entry, $bad)
        Assert-Rejected { & $tool -Validate } '2\.json'
    }
    $catalogText = [IO.File]::ReadAllText($config)
    $other = Join-Path $fixture '.changelog/10.json'
    $otherGood = [IO.File]::ReadAllText($other)
    [IO.File]::WriteAllText($entry, @'
[
  {"section":"Features","tag":"Review","body":"Valid."},
  {"section":"Updates","tag":"Reports","body":"Both new."},
  {"section":"Updates","tag":"Review","body":"New section."}
]
'@)
    [IO.File]::WriteAllText($other, '[{"section":"Features","tag":"Reports","body":"New tag."}]')
    $expectedFailure = @'
[FAILED] .changelog/2.json (Entry 2)
  Unknown section: 'Updates'
  Unknown tag: 'Reports'
[FAILED] .changelog/2.json (Entry 3)
  Unknown section: 'Updates'
[FAILED] .changelog/10.json (Entry 1)
  Unknown tag: 'Reports'

Use -Types to list supported values or define new ones in tools/config/loggypad.json in this PR.
'@
    $before = Get-Snapshot
    Assert-Rejected { & $tool -Validate -CheckBranch -PR 2 -ChangelogReason 'Test waiver' } `
        ('\A' + [regex]::Escape($expectedFailure.Replace("`r`n", "`n")) + '\z')
    Assert-Rejected { & $tool -Release $next } 'Unknown section'
    if ((Get-Snapshot) -ne $before) { throw 'Rejected entries changed the fixture' }

    $extended = $catalogText | ConvertFrom-Json
    $extended.sections += 'Updates'
    $extended.groups[0].tags += 'Reports'
    [IO.File]::WriteAllText($config, ($extended | ConvertTo-Json -Depth 5))
    $null = & $tool -Validate -CheckBranch -PR 2
    if ((& $tool -Preview) -cnotmatch '(?s)UPDATES:.*\*\*Reports\*\* - Both new\.') {
        throw 'Preview did not use the new section and tag from the same change'
    }
    $before = Get-Snapshot
    $null = Invoke-Wizard @('1', '2', '1', 'Do not save.', '') -Number 2
    $null = Invoke-Wizard @('', '')
    Assert-Rejected { Invoke-Wizard @('1', '1', '1', 'Valid.', 'y') -Number 2 } 'duplicate pending body'
    if ((Get-Snapshot) -cne $before) { throw 'Cancelled or invalid interactive entry changed the fixture' }

    $null = Invoke-Wizard @('02', '2', 'wrong', '4', '1', '0', '4', 'New report.', 'yes')
    $updated = Get-Content -LiteralPath $entry -Raw | ConvertFrom-Json
    if ($updated.Count -ne 4 -or $updated[0].body -cne 'Valid.' -or $updated[-1].section -cne 'Updates' -or
        $updated[-1].tag -cne 'Reports' -or $updated[-1].body -cne 'New report.') {
        throw 'Interactive entry did not append the selected catalog values to the numbered file'
    }
    $message = Invoke-Wizard @('', '5', '2', ' Upgrade guidance. ', 'Y')
    $placeholder = Join-Path $fixture '.changelog/0.json'
    $note = Get-Content -LiteralPath $placeholder -Raw | ConvertFrom-Json
    if ($note.section -cne 'Notes' -or $note.tag -cne 'Upgrade' -or $note.body -cne 'Upgrade guidance.' -or
        !($message -match 'rename .changelog/0.json')) {
        throw 'Interactive release note did not use the placeholder and explain the rename'
    }
    [IO.File]::Delete($placeholder)
    [IO.File]::WriteAllText($entry, '[')
    [IO.File]::WriteAllText($other, '[{},{"section":"Features","tag":"Review","body":4}]')
    Assert-Rejected { & $tool -Validate } '(?s)2\.json: invalid JSON.*10\.json \(Entry 1\): expected an object.*10\.json \(Entry 2\).*body must be a string'
    [IO.File]::WriteAllText($entry, $good)
    [IO.File]::WriteAllText($other, $otherGood)
    [IO.File]::WriteAllText($config, $catalogText.Replace('"Documentation"', '"Review"'))
    Assert-Rejected { & $tool -Types } 'duplicate tag'
    [IO.File]::WriteAllText($config, $catalogText)
    [IO.File]::WriteAllText($archive, 'Existing archive')
    Assert-Rejected { & $tool -Release $next } 'unexpected changelog archives'
    if ([IO.File]::ReadAllText($archive) -cne 'Existing archive') { throw 'Overwrote an archive' }
    [IO.File]::Delete($archive)

    $oldBody = & $tool -Extract $latest
    $null = & $tool -Release $next
    if ((& $tool -Extract $next -ForPublication) -cne $expectedBody -or (& $tool -Extract $latest) -cne $oldBody) {
        throw 'Published notes or archived history changed during rollover'
    }
    if (Get-ChildItem -LiteralPath (Split-Path -Parent $entry) -Force) { throw 'Consumed entries left behind' }
    Assert-Rejected { & $tool -Release $next } 'newer'
    Assert-Rejected { & $tool -Release $patch } 'numbered entries'
    Assert-Rejected { & $tool -Extract $patch } 'No release'
    $null = & $tool -Add -PR 11 -Section 'Bug Fixes' -Tag Review -Body 'Patch note.'
    $tracked = @('.changelog/11.json')
    $null = & $tool -Release $patch
    if ((& $tool -Extract $next) -cne $expectedBody -or (& $tool -Extract $patch -ForPublication) -notmatch 'Patch note') {
        throw 'Same-major release extraction failed'
    }
    Assert-Rejected { & $tool -Extract $next -ForPublication } 'latest'
    $cut = [IO.File]::ReadAllText($changelog)
    if ($cut -cnotmatch "## \[$([regex]::Escape($patch))\] \([A-Z][a-z]+ [0-9]{1,2}, [0-9]{4}\)") {
        throw 'Expected a linked release heading with a full English date'
    }
    [IO.File]::WriteAllText($changelog, $cut.Replace("## [$patch]", "## [$next]"))
    Assert-Rejected { & $tool -Extract $next } 'duplicate'
    [IO.File]::WriteAllText($changelog, $cut.Replace("/compare/v$patch", "/compare/v$next"))
    Assert-Rejected { & $tool -Validate } 'footer'
    'LoggyPad fixture checks passed.'
}
finally {
    if (Test-Path -LiteralPath $fixture) { Remove-Item -LiteralPath $fixture -Recurse -Force }
}
