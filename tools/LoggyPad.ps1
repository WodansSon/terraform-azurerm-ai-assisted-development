#Requires -Version 7.2
[CmdletBinding(DefaultParameterSetName = 'Validate')]
param(
    [Parameter(Mandatory, ParameterSetName = 'Types')]
    [switch]$Types,
    [Parameter(Mandatory, ParameterSetName = 'Interactive')]
    [switch]$Interactive,
    [Parameter(Mandatory, ParameterSetName = 'Add')]
    [switch]$Add,
    [Parameter(Mandatory, ParameterSetName = 'Add')]
    [string]$Section,
    [Parameter(Mandatory, ParameterSetName = 'Add')]
    [string]$Tag,
    [Parameter(Mandatory, ParameterSetName = 'Add')]
    [string]$Body,
    [Parameter(ParameterSetName = 'Add')]
    [Parameter(ParameterSetName = 'Interactive')]
    [Parameter(ParameterSetName = 'Validate')]
    [ValidatePattern('\A(0|[1-9][0-9]*)\z')]
    [string]$PR = '0',
    [Parameter(ParameterSetName = 'Validate')]
    [switch]$Validate,
    [Parameter(ParameterSetName = 'Validate')]
    [switch]$CheckBranch,
    [Parameter(ParameterSetName = 'Validate')]
    [string]$ChangelogReason,
    [Parameter(Mandatory, ParameterSetName = 'Preview')]
    [switch]$Preview,
    [Parameter(ParameterSetName = 'Preview')]
    [string]$Version,
    [Parameter(Mandatory, ParameterSetName = 'Release')]
    [string]$Release,
    [Parameter(Mandatory, ParameterSetName = 'Extract')]
    [string]$Extract,
    [Parameter(ParameterSetName = 'Extract')]
    [switch]$ForPublication
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$pending = Join-Path $root '.changelog'
$current = Join-Path $root 'CHANGELOG.md'
$repository = 'https://github.com/WodansSon/terraform-azurerm-ai-assisted-development'
$versionPattern = '[1-9][0-9]*\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)'

function Read-JsonFile([string]$Path) {
    $json = [IO.File]::ReadAllText($Path)
    $document = $null
    try {
        $document = [System.Text.Json.JsonDocument]::Parse($json)
        return $document.RootElement.Clone()
    }
    catch [System.Management.Automation.MethodInvocationException] {
        $source = [IO.Path]::GetRelativePath($root, $Path).Replace('\', '/')
        throw [IO.InvalidDataException]::new("${source}: invalid JSON: $($_.Exception.InnerException.Message)")
    }
    finally {
        if ($document) { $document.Dispose() }
    }
}

function Assert-FieldSet($Object, [string[]]$Fields, $Source) {
    if ($Object.ValueKind -eq 'Object') {
        $names = @($Object.EnumerateObject() | ForEach-Object Name)
        if ($names.Count -eq $Fields.Count -and !($Fields | Where-Object { $_ -cnotin $names })) { return }
    }
    throw [IO.InvalidDataException]::new("${Source}: expected an object with exactly these fields: $($Fields -join ', ')")
}

function Get-ArrayItem($Array, $Source) {
    if ($Array.ValueKind -ne 'Array' -or $Array.GetArrayLength() -eq 0) {
        throw [IO.InvalidDataException]::new("${Source}: expected a nonempty array")
    }
    $Array.EnumerateArray()
}

function Get-Label($Value, $Source) {
    if ($Value.ValueKind -ne 'String' -or $Value.GetString() -cnotmatch '\A[A-Za-z]+(?:[ /-][A-Za-z]+)*\z') {
        throw "${Source}: invalid label '$Value'"
    }
    $Value.GetString()
}

function Read-Catalog {
    $source = Join-Path $PSScriptRoot 'config/loggypad.json'
    $config = Read-JsonFile $source
    Assert-FieldSet $config @('notes', 'sections', 'groups') $source
    $notes = @()
    $sections = @()
    $groups = [ordered]@{}
    $tags = @()
    foreach ($item in Get-ArrayItem $config.GetProperty('notes') $source) {
        $label = Get-Label $item $source
        if ($label -in $notes) { throw "${source}: duplicate note tag '$label'" }
        $notes += $label
    }
    foreach ($item in Get-ArrayItem $config.GetProperty('sections') $source) {
        $name = Get-Label $item $source
        if ($name -eq 'Notes' -or $name -in $sections) { throw "${source}: duplicate section '$name'" }
        $sections += $name
    }
    foreach ($group in Get-ArrayItem $config.GetProperty('groups') $source) {
        Assert-FieldSet $group @('name', 'tags') $source
        $name = Get-Label $group.GetProperty('name') $source
        if ($groups.Contains($name)) { throw "${source}: duplicate group '$name'" }
        $groups[$name] = @()
        foreach ($item in Get-ArrayItem $group.GetProperty('tags') $source) {
            $label = Get-Label $item $source
            if ($label -in $tags -or $label -in $notes) { throw "${source}: duplicate tag '$label'" }
            $tags += $label
            $groups[$name] += $label
        }
        [array]::Sort($groups[$name], [StringComparer]::OrdinalIgnoreCase)
    }
    [pscustomobject]@{ Notes = $notes; Sections = $sections; Groups = $groups; Tags = $tags }
}

function Read-Choice([string]$Label, [string[]]$Options) {
    Write-Host "`n$Label"
    for ($i = 0; $i -lt $Options.Count; $i++) {
        Write-Host "  $($i + 1). $($Options[$i])"
    }
    while ($true) {
        $answer = Read-Host 'Choose a number or press Enter to cancel'
        if ([string]::IsNullOrWhiteSpace($answer)) {
            Write-Host 'Cancelled. No entry was added.'
            return
        }
        $index = 0
        if ([int]::TryParse($answer, [ref]$index) -and $index -ge 1 -and $index -le $Options.Count) {
            return $Options[$index - 1]
        }
        Write-Host "Enter a number from 1 to $($Options.Count)."
    }
}

function Test-Entry($Entry, $Source) {
    $issues = @()
    $isNote = $Entry.section -ceq 'Notes'
    $isSection = $Entry.section -cin $catalog.Sections
    if ($Entry.section -isnot [string]) {
        $issues += 'section must be a string'
    } elseif (!$isNote -and !$isSection) {
        $issues += "Unknown section: '$($Entry.section)'"
        $script:showTypes = $true
    }
    if ($Entry.tag -isnot [string]) {
        $issues += 'tag must be a string'
    } elseif ($Entry.tag -cnotin $catalog.Notes -and $Entry.tag -cnotin $catalog.Tags) {
        $issues += "Unknown tag: '$($Entry.tag)'"
        $script:showTypes = $true
    } elseif (($isNote -and $Entry.tag -cnotin $catalog.Notes) -or ($isSection -and $Entry.tag -cnotin $catalog.Tags)) {
        $issues += "Tag '$($Entry.tag)' is not valid for section '$($Entry.section)'"
        $script:showTypes = $true
    }
    if ($Entry.body -isnot [string]) {
        $issues += 'body must be a string'
    } elseif ([string]::IsNullOrWhiteSpace($Entry.body) -or $Entry.body -cne $Entry.body.Trim() -or
        $Entry.body -match '[\p{Cc}\p{Zl}\p{Zp}]') {
        $issues += 'body must be a nonempty, trimmed, single line'
    } elseif ($Entry.body -match '[\u2300-\u23FF\u2600-\u27BF\uFE0F\u20E3]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDD00-\uDEFF]') {
        $issues += 'use text instead of emoji or decorative symbols'
    } elseif (!$seen.Add($Entry.body)) {
        $issues += 'duplicate pending body'
    }
    if ($issues.Count) {
        $problems.Add("[FAILED] $Source`n  $($issues -join "`n  ")")
    }
}

function Read-PendingChange {
    if (!(Test-Path -LiteralPath $pending)) { return }
    if (!(Test-Path -LiteralPath $pending -PathType Container) -or (Get-Item -Force -LiteralPath $pending).LinkType) {
        throw "Expected an ordinary directory: $pending"
    }
    $files = @(Get-ChildItem -LiteralPath $pending -Force)
    foreach ($file in $files | Sort-Object { $_.BaseName.Length }, BaseName) {
        $source = ".changelog/$($file.Name)"
        if ($file.PSIsContainer -or $file.LinkType -or $file.Name -cnotmatch '\A(0|[1-9][0-9]*)\.json\z') {
            $problems.Add("[FAILED] ${source}: expected .changelog/<PR number>.json")
            continue
        }
        try {
            $array = Read-JsonFile $file.FullName
            $entries = Get-ArrayItem $array $source
        } catch [IO.InvalidDataException] {
            $problems.Add("[FAILED] $($_.Exception.Message)")
            continue
        }
        $index = 0
        $items = foreach ($item in $entries) {
            $index++
            $location = "$source (Entry $index)"
            try {
                Assert-FieldSet $item @('section', 'tag', 'body') $location
            } catch [IO.InvalidDataException] {
                $problems.Add("[FAILED] $($_.Exception.Message)")
                continue
            }
            $entry = [ordered]@{}
            foreach ($field in $item.EnumerateObject()) {
                $entry[$field.Name] = if ($field.Value.ValueKind -eq 'String') { $field.Value.GetString() }
            }
            Test-Entry $entry $location
            $entry
        }
        $fragments[$file.BaseName] = @($items)
    }
}

function Format-Section([string]$Heading, [string[]]$Labels) {
    $isNote = $Heading -ceq 'Notes'
    $indent = "`u{2003}"
    $bullet = if ($isNote) { '*' } else { "$indent$indent`u{2022}" }
    $separator = if ($isNote) { ': ' } else { ' - ' }
    $lines = foreach ($label in $Labels) {
        foreach ($id in $fragments.Keys) {
            foreach ($entry in $fragments[$id]) {
                if ($entry.section -ceq $Heading -and $entry.tag -ceq $label) {
                    $link = if ($id -ne '0') { " ([#$id]($repository/pull/$id))" }
                    "$bullet **$label**$separator$($entry.body)$link"
                }
            }
        }
    }
    if (!$lines) { return }
    if ($isNote) { return "**NOTES:**`n`n$($lines -join "`n")" }

    "$indent**$($Heading.ToUpperInvariant()):**`n`n$($lines -join "\`n")"
}

function Format-ReleaseBody {
    $blocks = @(
        Format-Section 'Notes' $catalog.Notes
        foreach ($group in $catalog.Groups.Keys) {
            $sections = foreach ($heading in $catalog.Sections) {
                Format-Section $heading $catalog.Groups[$group]
            }
            if ($sections) {
                "### $($group.ToUpperInvariant()):"
                $sections
            }
        }
    )
    $blocks -join "`n`n"
}

function Format-ArchiveIndex([int]$Major) {
    $links = for ($i = $Major - 1; $i -gt 0; $i--) { "[v$i](CHANGELOG-v$i.md)" }
    if ($links) { "Archives: $($links -join ' | ')`n`n" }
}

function Format-Footer($Versions, [switch]$Active) {
    $links = @(
        if ($Active) { "[Unreleased]: $repository/compare/v$($Versions[0])...HEAD" }
        foreach ($number in $Versions) { "[${number}]: $repository/releases/tag/v$number" }
    )
    ($links -join "`n") + "`n"
}

function Read-History([string]$Path, [int]$ArchiveMajor = 0) {
    if ((Get-Item -LiteralPath $Path).LinkType) { throw "Unexpected changelog link: $Path" }
    $text = [IO.File]::ReadAllText($Path).Replace("`r`n", "`n")
    $parts = $text -csplit '(?m)^---\n\n'
    if ($parts.Count -ne 2) { throw "${Path}: expected one release history separator" }
    $sections = $parts[0] -csplit '(?m)(?=^## )'
    $prefix = $sections[0]
    $start = 1
    if (!$ArchiveMajor) {
        if ($sections.Count -lt 3 -or $sections[1] -cne $unreleased) {
            throw "${Path}: keep pending entries in .changelog, not in Unreleased"
        }
        $start++
    }
    $records = [ordered]@{}
    $previous = $null
    for ($i = $start; $i -lt $sections.Count; $i++) {
        $heading, $body = $sections[$i] -split "`n", 2
        if ($heading -cmatch "^## \[($versionPattern)\] \(([A-Za-z]+ [0-9]{1,2}, [0-9]{4})\)$") {
            $dateFormat = 'MMMM d, yyyy'
        } elseif ($heading -cmatch "^## \[($versionPattern)\] - ([0-9]{4}-[0-9]{2}-[0-9]{2})$") {
            $dateFormat = 'yyyy-MM-dd'
        } else {
            throw "${Path}: invalid release '$heading'"
        }
        if ([string]::IsNullOrWhiteSpace($body)) { throw "${Path}: empty release '$heading'" }
        $number = $Matches[1]
        $null = [datetime]::ParseExact($Matches[2], $dateFormat, [cultureinfo]::InvariantCulture)
        $version = [version]$number
        if ($previous -and ($version -ge $previous -or $version.Major -ne $previous.Major)) {
            throw "${Path}: duplicate, misplaced or out-of-order version '$number'"
        }
        $records[$number] = $body.Trim()
        $previous = $version
    }
    if (!$previous -or ($ArchiveMajor -and $previous.Major -ne $ArchiveMajor)) {
        throw "${Path}: missing releases or incorrect archive major"
    }
    $major = $previous.Major
    $versions = @($records.Keys)
    $footer = Format-Footer $versions -Active:(!$ArchiveMajor)
    $notes = ''
    if (!$ArchiveMajor) {
        $navigation = [string](Format-ArchiveIndex $major)
        if (!$prefix.EndsWith($navigation, [StringComparison]::Ordinal)) { throw "${Path}: invalid archive navigation" }
        $prefix = $prefix.Substring(0, $prefix.Length - $navigation.Length)
        $notes = ($parts[1] -csplit '(?m)(?=^\[)', 2)[0]
        if (!$notes.StartsWith("## Version History Notes`n")) { throw "${Path}: missing version history notes" }
    }
    if ($parts[1] -cne "$notes$footer") { throw "${Path}: release links or comparison footer do not match the headings" }
    [pscustomobject]@{
        Major = $major; Versions = $versions; Records = $records; Prefix = $prefix; Notes = $notes
        History = $parts[0].Substring($parts[0].IndexOf("## [$($versions[0])]", [StringComparison]::Ordinal))
    }
}

function Invoke-Git {
    $result = git -C $root @args
    if ($LASTEXITCODE -ne 0) { throw "Cannot establish changelog scope: git $args failed" }
    $result
}

function Test-Branch {
    $base = $null
    foreach ($ref in 'origin/main', 'upstream/main', 'main') {
        & git -C $root rev-parse --verify --quiet $ref | Out-Null
        if ($LASTEXITCODE -eq 0) {
            $base = Invoke-Git merge-base $ref HEAD
            break
        }
    }
    if (!$base) { throw 'Cannot check the changelog decision without a local main comparison base' }
    $paths = @(Invoke-Git diff --name-only --no-renames $base --)
    $paths += @(Invoke-Git ls-files --others --exclude-standard)
    if ($PR -ne '0' -and $fragments.Contains('0')) { throw "Rename .changelog/0.json to .changelog/$PR.json" }
    if (!$paths.Count -and $PR -eq '0') { return }
    foreach ($id in $fragments.Keys) {
        if (($PR -eq '0' -or $PR -eq $id) -and ".changelog/$id.json" -cin $paths) { return }
    }
    if (![string]::IsNullOrWhiteSpace($ChangelogReason)) {
        "Explicit changelog waiver: $ChangelogReason"
        return
    }
    throw "Add a pending .changelog/$PR.json entry for this change or supply an explicit waiver."
}

function Write-Text([string]$Path, [string]$Text, [bool]$Replace) {
    $temp = "$Path.$([guid]::NewGuid()).tmp"
    try {
        [IO.File]::WriteAllText($temp, $Text)
        [IO.File]::Move($temp, $Path, $Replace)
    }
    finally { [IO.File]::Delete($temp) }
}

function Assert-NextVersion([string]$Number) {
    $latest = [version]$active.Versions[0]
    if ($Number -cnotmatch "\A$versionPattern\z" -or [version]$Number -le $latest) {
        throw "Expected an X.Y.Z version newer than $latest"
    }
    if (([version]$Number).Major -ne $latest.Major -and $Number -ne "$($latest.Major + 1).0.0") {
        throw 'Start the next major at X.0.0'
    }
}

function New-Release {
    Assert-NextVersion $Release
    $latest = [version]$active.Versions[0]
    $major = ([version]$Release).Major
    $rollover = $major -ne $latest.Major
    if (!$fragments.Count -or $fragments.Contains('0')) { throw 'Release requires numbered entries and no 0.json placeholder' }
    if ((Invoke-Git branch --show-current) -cne 'main' -or
        (Invoke-Git rev-parse HEAD) -ne (Invoke-Git rev-parse origin/main) -or
        (Invoke-Git status --porcelain --untracked-files=all) -or (Invoke-Git tag --list "v$Release")) {
        throw 'Release preparation requires clean main matching origin/main and an unused tag'
    }
    $tracked = @(Invoke-Git ls-files -- .changelog)
    foreach ($id in $fragments.Keys) {
        if (".changelog/$id.json" -cnotin $tracked) {
            throw "Refusing to consume untracked entry .changelog/$id.json"
        }
    }
    $date = [datetime]::UtcNow.ToString('MMMM d, yyyy', [cultureinfo]::InvariantCulture)
    $history = "## [$Release] ($date)`n`n$(Format-ReleaseBody)`n`n"
    $versions = @($Release)
    if (!$rollover) {
        $history += $active.History
        $versions += $active.Versions
    }
    $text = "$($active.Prefix)$(Format-ArchiveIndex $major)$unreleased$history---`n`n$($active.Notes)$(Format-Footer $versions -Active)"
    $archiveCreated = $false
    $original = [IO.File]::ReadAllText($current)
    $consumed = @{}
    try {
        if ($rollover) {
            $archive = Join-Path $root "CHANGELOG-v$($latest.Major).md"
            $archiveText = "# Changelog v$($latest.Major)`n`n$($active.History)---`n`n$(Format-Footer $active.Versions)"
            Write-Text $archive $archiveText $false
            $archiveCreated = $true
            $null = Read-History $archive $latest.Major
        }
        Write-Text $current $text $true
        $null = Read-History $current
        foreach ($id in $fragments.Keys) {
            $path = Join-Path $pending "$id.json"
            $content = [IO.File]::ReadAllBytes($path)
            [IO.File]::Delete($path)
            $consumed[$path] = $content
        }
    }
    catch {
        foreach ($path in $consumed.Keys) { [IO.File]::WriteAllBytes($path, $consumed[$path]) }
        if ([IO.File]::ReadAllText($current) -cne $original) { Write-Text $current $original $true }
        if ($archiveCreated) { [IO.File]::Delete($archive) }
        throw
    }
    "Prepared $Release. Review the changelog changes and consumed entries before committing."
}

$catalog = Read-Catalog
if ($Types) {
    "Notes: $($catalog.Notes -join ', ')"
    "Sections: $($catalog.Sections -join ', ')"
    foreach ($group in $catalog.Groups.Keys) { "${group}: $($catalog.Groups[$group] -join ', ')" }
    return
}

if ($Interactive) {
    Write-Host 'LoggyPad - Add a changelog entry'
    if (!$PSBoundParameters.ContainsKey('PR')) {
        while ($true) {
            $number = ([string](Read-Host 'PR number (press Enter if the PR is not open yet)')).Trim()
            if (!$number) { break }
            if ($number -cmatch '\A[1-9][0-9]*\z') {
                $PR = $number
                break
            }
            Write-Host 'Enter a positive PR number without a # or leading zeros.'
        }
    }
    $Section = Read-Choice 'Section' ($catalog.Sections + 'Notes')
    if (!$Section) { return }
    if ($Section -ceq 'Notes') {
        $Tag = Read-Choice 'Release note type' $catalog.Notes
    } else {
        $group = Read-Choice 'Who is affected?' $catalog.Groups.Keys
        if (!$group) { return }
        $Tag = Read-Choice 'Capability' $catalog.Groups[$group]
    }
    if (!$Tag) { return }
    $Body = ([string](Read-Host 'Describe the change in one line (no emoji or PR link)')).Trim()
    if (!$Body) {
        'Cancelled. No entry was added.'
        return
    }
    Write-Host "`n$Section [$Tag] $Body"
    if ((Read-Host "Add this entry to .changelog/$PR.json? [y/N]") -notin 'y', 'yes') {
        'Cancelled. No entry was added.'
        return
    }
    $Add = $true
}

$seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$fragments = [ordered]@{}
$problems = [Collections.Generic.List[string]]::new()
$showTypes = $false
Read-PendingChange
if ($Add -and !$problems.Count) {
    $entry = [ordered]@{ section = $Section; tag = $Tag; body = $Body }
    $exists = $fragments.Contains($PR)
    $items = @(if ($exists) { $fragments[$PR] })
    Test-Entry $entry ".changelog/$PR.json (Entry $($items.Count + 1))"
}
if ($problems.Count) {
    if ($showTypes) {
        $problems.Add("`nUse -Types to list supported values or define new ones in tools/config/loggypad.json in this PR.")
    }
    $failure = [IO.InvalidDataException]::new($problems -join "`n")
    $PSCmdlet.ThrowTerminatingError([System.Management.Automation.ErrorRecord]::new(
        $failure, 'InvalidPendingEntries', [System.Management.Automation.ErrorCategory]::InvalidData, $pending))
}
if ($Add) {
    $json = ConvertTo-Json -InputObject ($items + $entry) -Depth 4
    $null = [IO.Directory]::CreateDirectory($pending)
    Write-Text (Join-Path $pending "$PR.json") ($json.Replace("`r`n", "`n") + "`n") $exists
    "Added $Section [$Tag] to .changelog/$PR.json"
    if ($Interactive -and $PR -eq '0') {
        'After opening the PR, rename .changelog/0.json to .changelog/<PR number>.json and commit it on this branch.'
    }
    return
}

$unreleased = "## [Unreleased]`n`nPreview pending changes with ``pwsh -File ./tools/LoggyPad.ps1 -Preview``.`n`n"
$active = Read-History $current
$releases = $active.Records
$archives = @(Get-ChildItem -LiteralPath $root -Filter 'CHANGELOG-v*.md')
if ($archives.Count -ne $active.Major - 1) { throw 'Missing or unexpected changelog archives' }
for ($i = 1; $i -lt $active.Major; $i++) {
    $archive = Read-History (Join-Path $root "CHANGELOG-v$i.md") $i
    $releases += $archive.Records
}
switch ($PSCmdlet.ParameterSetName) {
    'Validate' {
        if ($CheckBranch) { Test-Branch }
        elseif ($PR -ne '0' -or $ChangelogReason) { throw 'Use -CheckBranch to check a PR or waive a missing entry' }
        "LoggyPad: $($seen.Count) pending notes, $($releases.Count) releases, $($archives.Count) archives. Latest: $($active.Versions[0])."
    }
    'Preview' {
        $heading = '## Unreleased'
        if ($PSBoundParameters.ContainsKey('Version')) {
            Assert-NextVersion $Version
            $heading = "## $Version (Unreleased)"
        }
        if ($fragments.Count) { "$heading`n`n$(Format-ReleaseBody)" } else { $heading }
    }
    'Release' { New-Release }
    'Extract' {
        if (!$releases.Contains($Extract)) { throw "No release section for '$Extract'" }
        if ($ForPublication -and ($Extract -cne $active.Versions[0] -or $fragments.Count)) {
            throw 'Publication requires the latest release cut with no pending entries'
        }
        $releases[$Extract]
    }
}
