# Main AI Infrastructure Installer for Terraform AzureRM Provider
# Version: see VERSION file
# Description: Interactive installer for AI-powered development infrastructure
# Platform: Cross-platform (Windows, macOS, Linux with PowerShell Core)

#requires -version 5.1

#region Script Configuration

# Installer version is centralized in the VERSION file
$script:InstallerVersion = "dev"

$versionPath = Join-Path $PSScriptRoot "VERSION"
if (Test-Path $versionPath) {
    $candidate = (Get-Content -Path $versionPath -Raw).Trim()
    if ($candidate -match '^(?:\d+\.\d+\.\d+|dev(?:-[0-9a-f]{7,40})?(?:-dirty)?)$' -and $candidate -ne '0.0.0') {
        $script:InstallerVersion = $candidate
    }
}

# If running from a git clone, show a contributor-friendly version even when VERSION is a placeholder.
if ($script:InstallerVersion -eq 'dev' -and (Test-Path $versionPath)) {
    try {
        $candidate = (Get-Content -Path $versionPath -Raw).Trim()
        if ($candidate -eq '0.0.0') {
            $repoRoot = Split-Path $PSScriptRoot -Parent
            if (Test-Path (Join-Path $repoRoot '.git')) {
                $sha = (git -C $repoRoot rev-parse --short HEAD 2>$null).Trim()
                if ($sha) {
                    $script:InstallerVersion = "dev-$sha"
                    $dirty = git -C $repoRoot status --porcelain 2>$null
                    if ($dirty) {
                        $script:InstallerVersion = "$script:InstallerVersion-dirty"
                    }
                }
            }
        }
    }
    catch {
    }
}

#endregion Script Configuration

#region Parameter Parsing and Validation

#region Variable Initialization

$Bootstrap = $false
$RepoDirectory = ""
$LocalPath = ""
$Verify = $false
$Clean = $false
$Help = $false
$VersionOnly = $false

#endregion Variable Initialization

#region Early Helper Functions

# Simple error header for early parameter validation (before modules load)
function Show-EarlyErrorHeader {
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host " Terraform AzureRM Provider - AI Infrastructure Installer" -ForegroundColor Cyan
    Write-Host " Version: $script:InstallerVersion" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host ""
}

# Early validation error display (before modules are loaded)
function Show-EarlyValidationError {
    param(
        [Parameter(Mandatory)]
        [ValidateSet('BootstrapNoArgs', 'BootstrapRequiresGitRepo', 'VersionNoArgs', 'EmptyLocalPath', 'LocalPathNotFound', 'EmptyRepoDirectory', 'RepoDirectoryNotFound')]
        [string]$ErrorType,

        [string]$Path = ""
    )

    Show-EarlyErrorHeader

    switch ($ErrorType) {
        'BootstrapNoArgs' {
            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " -Bootstrap does not accept any other parameters" -ForegroundColor Cyan
            Write-Host ""
            Write-Host " Run bootstrap from a local git clone (no other flags):" -ForegroundColor Cyan
            Write-Host "   .\install-copilot-setup.ps1 -Bootstrap" -ForegroundColor White
            Write-Host ""
            Write-Host " To install AI infrastructure, run the bootstrapped bundle from your user profile directory with the -RepoDirectory parameter." -ForegroundColor Cyan
        }

        'BootstrapRequiresGitRepo' {
            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " -Bootstrap must be run from a git clone (directory containing .git)" -ForegroundColor Cyan
            Write-Host ""
            if (-not [string]::IsNullOrWhiteSpace($Path)) {
                Write-Host " Checked path: " -ForegroundColor Cyan -NoNewline
                Write-Host "$Path" -ForegroundColor Yellow
                Write-Host ""
            }
            Write-Host " -Bootstrap is for contributors working on this repo. It is not supported from a release bundle or user-profile copy." -ForegroundColor Cyan
        }

        'VersionNoArgs' {
            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " -Version must be used by itself" -ForegroundColor Cyan
            Write-Host ""
            Write-Host " Run the standalone version/provenance command:" -ForegroundColor Cyan
            Write-Host "   .\install-copilot-setup.ps1 -Version" -ForegroundColor White
        }

        'EmptyLocalPath' {
            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " -LocalPath parameter cannot be empty" -ForegroundColor Cyan
            Write-Host ""
            Write-Host " Please provide a valid local directory path:" -ForegroundColor Cyan
            Write-Host "   -LocalPath `"C:\path\to\terraform-azurerm-ai-assisted-development`"" -ForegroundColor White
        }

        'LocalPathNotFound' {
            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " -LocalPath directory does not exist" -ForegroundColor Cyan
            Write-Host ""
            Write-Host " Specified path: " -ForegroundColor Cyan -NoNewline
            Write-Host "$Path" -ForegroundColor Yellow
            Write-Host ""
            Write-Host " Please verify the directory path exists:" -ForegroundColor Cyan
            Write-Host "   -LocalPath `"C:\path\to\terraform-azurerm-ai-assisted-development`"" -ForegroundColor White
        }

        'EmptyRepoDirectory' {
            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " -RepoDirectory parameter cannot be empty" -ForegroundColor Cyan
            Write-Host ""
            Write-Host " Please provide the path to your terraform-provider-azurerm working copy:" -ForegroundColor Cyan
            Write-Host "   -RepoDirectory `"C:\path\to\terraform-provider-azurerm`"" -ForegroundColor White
        }

        'RepoDirectoryNotFound' {
            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " -RepoDirectory path does not exist" -ForegroundColor Cyan
            Write-Host ""
            if (-not [string]::IsNullOrWhiteSpace($Path)) {
                Write-Host " Specified path: " -ForegroundColor Cyan -NoNewline
                Write-Host "$Path" -ForegroundColor Yellow
                Write-Host ""
            }
            Write-Host " Please provide the path to your terraform-provider-azurerm working copy:" -ForegroundColor Cyan
            Write-Host "   -RepoDirectory `"C:\path\to\terraform-provider-azurerm`"" -ForegroundColor White
        }
    }

    Write-Host ""
    Write-Host " For more help, run:" -ForegroundColor Cyan
    Write-Host "   .\install-copilot-setup.ps1 -Help" -ForegroundColor White
    Write-Host ""
}

# Function to get parameter suggestion without exiting
function Get-ParameterSuggestion {
    param([string]$param)

    $lowerParam = $param.ToLower()
    $suggestion = $null

    # Remove leading dashes for comparison
    $cleanParam = $lowerParam.TrimStart('-')

    # Prefix matching (higher priority)
    if ($cleanParam -match '^bo') { $suggestion = 'Bootstrap' }
    elseif ($cleanParam -match '^cl') { $suggestion = 'Clean' }
    elseif ($cleanParam -match '^vers') { $suggestion = 'Version' }
    elseif ($cleanParam -match '^veri|^ve') { $suggestion = 'Verify' }
    elseif ($cleanParam -match '^he') { $suggestion = 'Help' }
    elseif ($cleanParam -match '^re') { $suggestion = 'RepoDirectory' }
    elseif ($cleanParam -match '^lo') { $suggestion = 'LocalPath' }
    # Fuzzy matching (lower priority)
    elseif ($cleanParam -like '*cle*') { $suggestion = 'Clean' }
    elseif ($cleanParam -like '*boo*') { $suggestion = 'Bootstrap' }
    elseif ($cleanParam -like '*version*') { $suggestion = 'Version' }
    elseif ($cleanParam -like '*ver*') { $suggestion = 'Verify' }
    elseif ($cleanParam -like '*hel*') { $suggestion = 'Help' }
    elseif ($cleanParam -like '*repo*') { $suggestion = 'RepoDirectory' }
    elseif ($cleanParam -like '*local*') { $suggestion = 'LocalPath' }
    elseif ($cleanParam -like '*source*') { $suggestion = 'LocalPath' }

    return $suggestion
}

#endregion Early Helper Functions

#region Argument Parsing

# Manual argument parsing (like bash version)
$i = 0
while ($i -lt $args.Count) {
    # Early detection of incomplete/bare dash parameters (only -- can be detected, - is caught by PowerShell)
    if ($args[$i] -eq '--') {
        Show-EarlyErrorHeader
        Write-Host " Error:" -ForegroundColor Red -NoNewline
        Write-Host " Invalid parameter '$($args[$i])' (incomplete parameter)" -ForegroundColor Cyan
        Write-Host ""
        Write-Host " Valid parameters:" -ForegroundColor Cyan
        Write-Host "   -Bootstrap, -Verify, -Version, -Clean, -Help, -RepoDirectory <path>" -ForegroundColor White
        Write-Host "   -LocalPath <path>" -ForegroundColor White
        Write-Host ""
        Write-Host " Examples:" -ForegroundColor Green
        Write-Host "   .\install-copilot-setup.ps1 -Help" -ForegroundColor White
        Write-Host "   .\install-copilot-setup.ps1 -Bootstrap" -ForegroundColor White
        Write-Host ""
        exit 1
    }

    switch ($args[$i].ToLower()) {
        '-bootstrap' {
            $Bootstrap = $true
            $i++
        }
        '-repodirectory' {
            if (($i + 1) -ge $args.Count -or $args[$i + 1].StartsWith('-')) {
                Show-EarlyValidationError -ErrorType 'EmptyRepoDirectory'
                exit 1
            }
            $RepoDirectory = $args[$i + 1]
            $i += 2
        }
        '-localpath' {
            if (($i + 1) -ge $args.Count -or $args[$i + 1].StartsWith('-')) {
                Show-EarlyValidationError -ErrorType 'EmptyLocalPath'
                exit 1
            }
            $LocalPath = $args[$i + 1]
            $i += 2
        }
        '-verify' {
            $Verify = $true
            $i++
        }
        '-version' {
            $VersionOnly = $true
            $i++
        }
        '--version' {
            $VersionOnly = $true
            $i++
        }
        '-clean' {
            $Clean = $true
            $i++
        }
        '-help' {
            $Help = $true
            $i++
        }
        default {
            # Show header for error cases (happens before modules are loaded)
            Show-EarlyErrorHeader

            # Check for typos and if found, show suggestion and exit
            if ($args[$i].StartsWith('-')) {
                $suggestion = Get-ParameterSuggestion $args[$i]
                if ($suggestion) {
                    Write-Host " Error:" -ForegroundColor Red -NoNewline
                    Write-Host " Failed to parse command-line argument:" -ForegroundColor Cyan
                    Write-Host " Argument provided but not defined: " -ForegroundColor Cyan -NoNewline
                    Write-Host "$($args[$i])" -ForegroundColor Yellow
                    Write-Host " Did you mean: " -ForegroundColor Cyan -NoNewline
                    Write-Host "-${suggestion}" -ForegroundColor Green -NoNewline
                    Write-Host "?" -ForegroundColor Cyan
                    Write-Host ""
                    Write-Host " For more help on using this command, run:" -ForegroundColor Cyan
                    Write-Host "   .\install-copilot-setup.ps1 -Help" -ForegroundColor White
                    Write-Host ""
                    exit 1
                }
            }

            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " Failed to parse command-line argument:" -ForegroundColor Cyan
            Write-Host " Unknown option: " -ForegroundColor Cyan -NoNewline
            Write-Host "$($args[$i])" -ForegroundColor Yellow
            Write-Host ""
            Write-Host " For more help on using this command, run:" -ForegroundColor Cyan
            Write-Host "   .\install-copilot-setup.ps1 -Help" -ForegroundColor White
            Write-Host ""
            exit 1
        }
    }
}

# POWERSHELL LIMITATION: Handle edge case where PowerShell consumes arguments before our script sees them
# PowerShell treats both '-' and '--' as special parameter markers and removes them from $args
# If $args is empty but no parameters were set, user likely passed:
#   - Nothing (show help - user-friendly default behavior)
#   - A single dash '-' (PowerShell consumed it)
#   - A double dash '--' (PowerShell consumed it)
# In all cases, showing help is the appropriate response
if ($args.Count -eq 0 -and -not ($Bootstrap -or $RepoDirectory -or $LocalPath -or $Verify -or $Clean -or $Help)) {
    $Help = $true
}

#endregion Argument Parsing

#region Parameter Validation

# PRIORITY 1: -Bootstrap must be a standalone operation (no additional flags)
if ($Bootstrap -and ($RepoDirectory -or $LocalPath -or $Verify -or $Clean -or $Help)) {
    Show-EarlyValidationError -ErrorType 'BootstrapNoArgs'
    exit 1
}

if ($VersionOnly -and ($Bootstrap -or $RepoDirectory -or $LocalPath -or $Verify -or $Clean -or $Help)) {
    Show-EarlyValidationError -ErrorType 'VersionNoArgs'
    exit 1
}

# PRIORITY 1.2: -Bootstrap must be run from a git clone (repo root contains .git)
if ($Bootstrap) {
    $repoRoot = Split-Path $PSScriptRoot -Parent
    if (-not (Test-Path (Join-Path $repoRoot '.git'))) {
        Show-EarlyValidationError -ErrorType 'BootstrapRequiresGitRepo' -Path $repoRoot
        exit 1
    }
}

# PRIORITY 4: Validate -LocalPath is not empty and exists when provided
# Check if parameter was actually passed by looking at the argument list
$localPathArgIndex = -1
for ($idx = 0; $idx -lt $args.Count; $idx++) {
    if ($args[$idx] -eq '-localpath') {
        $localPathArgIndex = $idx
        break
    }
}

if ($localPathArgIndex -ge 0) {
    # -LocalPath was explicitly provided, validate it's not empty
    if ([string]::IsNullOrWhiteSpace($LocalPath)) {
        Show-EarlyValidationError -ErrorType 'EmptyLocalPath'
        exit 1
    }

    # Validate path exists
    if (-not (Test-Path $LocalPath)) {
        Show-EarlyValidationError -ErrorType 'LocalPathNotFound' -Path $LocalPath
        exit 1
    }
}

# PRIORITY 4.1: Validate -RepoDirectory exists when provided
$repoDirectoryArgIndex = -1
for ($idx = 0; $idx -lt $args.Count; $idx++) {
    if ($args[$idx] -eq '-repodirectory') {
        $repoDirectoryArgIndex = $idx
        break
    }
}

if ($repoDirectoryArgIndex -ge 0) {
    if ([string]::IsNullOrWhiteSpace($RepoDirectory)) {
        Show-EarlyValidationError -ErrorType 'EmptyRepoDirectory'
        exit 1
    }

    if (-not (Test-Path -LiteralPath $RepoDirectory)) {
        Show-EarlyValidationError -ErrorType 'RepoDirectoryNotFound' -Path $RepoDirectory
        exit 1
    }
}

#endregion Parameter Validation

#endregion Parameter Parsing and Validation

#region Cross-Platform Utilities

function Get-UserHomeDirectory {
    # Cross-platform home directory detection
    if ($IsWindows -or $env:OS -eq "Windows_NT" -or (-not $PSVersionTable.Platform)) {
        # Windows (including PowerShell 5.1 which doesn't have $IsWindows)
        return $env:USERPROFILE
    } else {
        # macOS and Linux
        return $env:HOME
    }
}

#endregion Cross-Platform Utilities

#region Module Loading

function Get-ModulesPath {
    param([string]$ScriptDirectory)

    # Simple logic: modules are always in the same relative location
    $ModulesPath = Join-Path $ScriptDirectory "modules\powershell"

    # If not found, try from workspace root (for direct repo execution)
    if (-not (Test-Path $ModulesPath)) {
        $currentPath = $ScriptDirectory
        while ($currentPath -and $currentPath -ne (Split-Path $currentPath -Parent)) {
            # Look for installer directory marker (AI development repo)
            if (Test-Path (Join-Path $currentPath "installer")) {
                $ModulesPath = Join-Path $currentPath "installer\modules\powershell"
                break
            }
            $currentPath = Split-Path $currentPath -Parent
        }
    }

    return $ModulesPath
}

function Import-RequiredModule {
    param([string]$ModulesPath)

    # Define all required modules in dependency order
    $modules = @(
        "CommonUtilities",
        "ConfigParser",
        "UI",
        "ValidationEngine",
        "FileOperations"
    )

    # Load each module cleanly
    foreach ($module in $modules) {
        $modulePath = Join-Path $ModulesPath "$module.psm1"

        if (-not (Test-Path $modulePath)) {
            throw "Required module '$module' not found at: $modulePath"
        }

        try {
            Remove-Module $module -Force -ErrorAction SilentlyContinue
            Import-Module $modulePath -Force -DisableNameChecking -Global -ErrorAction Stop
        }
        catch {
            throw "Failed to import module '$module': $_"
        }
    }

    # Verify critical functions are available
    $requiredFunctions = @("Get-ManifestConfig", "Get-InstallerConfig", "Write-Header", "Invoke-VerifyWorkspace")
    foreach ($func in $requiredFunctions) {
        if (-not (Get-Command $func -ErrorAction SilentlyContinue)) {
            throw "Required function '$func' not available after module loading"
        }
    }
}

# Get script directory with robust detection
$ScriptDirectory = if ($PSScriptRoot) {
    $PSScriptRoot
} elseif ($MyInvocation.MyCommand.Path) {
    Split-Path $MyInvocation.MyCommand.Path -Parent
} else {
    # Fallback: assume we're in the installer directory
    Get-Location | ForEach-Object { $_.Path }
}

# Load modules with clear error handling
try {
    $ModulesPath = Get-ModulesPath -ScriptDirectory $ScriptDirectory
    Import-RequiredModule -ModulesPath $ModulesPath
}
catch {
    Write-Host " FATAL ERROR: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host " Cannot continue without required modules." -ForegroundColor Red
    exit 1
}

# Initialize workspace root after module loading
# Note: Using script-scoped globals for workspace state management
$Global:WorkspaceRoot = $null
$Global:ScriptRoot = $null

# Configuration will be loaded on-demand in functions that need it
$Global:ManifestConfig = $null
$Global:InstallerConfig = $null
$Global:InstallerCommandLine = $MyInvocation.Line
$Global:InstallerManifestPath = $null
$Global:InstallerManifestHash = $null

function Get-InstallerSupportInfo {
    param(
        [Parameter(Mandatory)]
        [string]$InstallerRoot,

        [Parameter(Mandatory)]
        [string]$Version
    )

    $metadataResult = Get-InstallerChecksumInfo -InstallerRoot $InstallerRoot

    $displayVersion = 'Unavailable'
    $displayManifest = 'Unavailable'
    $metadataAvailable = $false

    if ($metadataResult.Valid) {
        $metadata = $metadataResult.Metadata
        if ($metadata['version']) {
            $displayVersion = $metadata['version']
        }
        if ($metadata['manifest_composite']) {
            $displayManifest = $metadata['manifest_composite']
        }
        $metadataAvailable = ($displayVersion -ne 'Unavailable' -and $displayManifest -ne 'Unavailable')
    }

    $info = [ordered]@{
        Version = $displayVersion
        Manifest = $displayManifest
    }

    $sourcePath = Join-Path $InstallerRoot 'aii'
    if (Test-Path $sourcePath) {
        $info['Source'] = $sourcePath
    }
    else {
        $info['Source'] = $InstallerRoot
    }

    $info['MetadataAvailable'] = $metadataAvailable

    return $info
}

function Show-InstallerVersionInfo {
    param(
        [Parameter(Mandatory)]
        [string]$InstallerRoot,

        [Parameter(Mandatory)]
        [string]$Version
    )

    $supportInfo = Get-InstallerSupportInfo -InstallerRoot $InstallerRoot -Version $Version

    $displayVersion = $supportInfo['Version']
    Write-Header -Title "Terraform AzureRM Provider - AI Infrastructure Installer" -Version $displayVersion
    Write-Host "VERSION INFORMATION:" -ForegroundColor Cyan

    foreach ($entry in $supportInfo.GetEnumerator()) {
        if ($entry.Key -eq 'MetadataAvailable') {
            continue
        }
        Write-Host ("  {0,-8}: " -f $entry.Key) -NoNewline -ForegroundColor White
        Write-Host $entry.Value -ForegroundColor Yellow
    }

    if (-not $supportInfo['MetadataAvailable']) {
        Write-Host ""
        Write-Host "  Reinstall the official bundle to restore installer metadata." -ForegroundColor Cyan
    }

    Write-Host ""
}

#endregion Module Loading

#region Workspace Detection

function Get-WorkspaceRoot {
    param([string]$RepoDirectory, [string]$ScriptDirectory)

    # If RepoDirectory is provided, use it (validation happens later)
    if ($RepoDirectory) {
        return $RepoDirectory
    }

    # When running from installer directory, find the repository root
    # Start from script directory and walk up to find installer directory marker
    $currentPath = $ScriptDirectory
    while ($currentPath -and $currentPath -ne (Split-Path $currentPath -Parent)) {
        # Look for installer directory (AI development repo marker)
        if (Test-Path (Join-Path $currentPath "installer")) {
            return $currentPath
        }
        $currentPath = Split-Path $currentPath -Parent
    }

    # Fallback: use current directory
    # This allows fast-fail workspace validation to handle invalid directories
    return Get-Location
}

#endregion Workspace Detection

#region Main Execution

function Main {
    <#
    .SYNOPSIS
    Main entry point for the installer
    #>

     try {
        if ($VersionOnly) {
            Show-InstallerVersionInfo -InstallerRoot $ScriptDirectory -Version $script:InstallerVersion
            return
        }

        # Step 1: Initialize workspace
        # Detect workspace root from -RepoDirectory or current script directory.
        $Global:WorkspaceRoot = Get-WorkspaceRoot -RepoDirectory $RepoDirectory -ScriptDirectory $ScriptDirectory
        $Global:ScriptRoot = $ScriptDirectory

        # Step 2: Early workspace validation before doing anything else
        $workspaceValidation = Test-WorkspaceValid -WorkspacePath $Global:WorkspaceRoot

        # Step 3: Manifest is always sourced locally from the installer directory.
        # AI infrastructure files are sourced from the bundled payload (aii/) or from -LocalPath.
        $effectiveBranch = "main"

        # Step 4: Initialize global configuration
        # IMPORTANT: -Help should never require network access or remote manifest validation.
        if ($workspaceValidation.Valid) {
            if ($Help) {
                $Global:InstallerConfig = @{ Version = $script:InstallerVersion }
                $Global:ManifestConfig = @{}
            }
            else {
            # Manifest is always in the same directory as the script
            # - When running from source repo: repo/installer/file-manifest.config
            # - When running after bootstrap: ~/.terraform-azurerm-ai-installer/file-manifest.config
            $manifestPath = Join-Path $ScriptDirectory "file-manifest.config"
            $Global:InstallerManifestPath = $manifestPath
            if (Test-Path $manifestPath) {
                try {
                    $Global:InstallerManifestHash = (Get-FileHash -Path $manifestPath -Algorithm SHA256 -ErrorAction Stop).Hash
                }
                catch {
                    $Global:InstallerManifestHash = $null
                }
            }

            try {
                # Remote manifest validation is no longer required; this installer does not download AI files from GitHub.
                $Global:ManifestConfig = Get-ManifestConfig -ManifestPath $manifestPath -Branch $effectiveBranch -SkipRemoteValidation:$true
            }
            catch {
                Show-ValidationError -ErrorType 'BranchValidation' -Branch $effectiveBranch
                exit 1
            }

            $Global:InstallerConfig = Get-InstallerConfig -WorkspaceRoot $Global:WorkspaceRoot -ManifestConfig $Global:ManifestConfig -Branch $Global:ManifestConfig.Branch
            }
        } else {
            # Invalid workspace - provide minimal configuration for UI display
            $Global:InstallerConfig = @{ Version = $script:InstallerVersion }
            $Global:ManifestConfig = @{}
        }

        # Step 4: Get branch information for UI display and safety checks
        if ($RepoDirectory) {
            # Get current branch of the target repository (only if workspace exists)
            $originalLocation = Get-Location
            $currentBranch = "Unknown"
            try {
                if (Test-Path $Global:WorkspaceRoot) {
                    Set-Location $Global:WorkspaceRoot
                    $currentBranch = git branch --show-current 2>$null
                    if (-not $currentBranch -or $currentBranch.Trim() -eq "") {
                        $currentBranch = "Unknown"
                    }
                }
            }
            catch {
                $currentBranch = "Unknown"
            }
            finally {
                if (Test-Path $originalLocation) {
                    Set-Location $originalLocation
                }
            }
        } else {
            # Not using -RepoDirectory, get branch info from current location
            try {
                $currentBranch = git branch --show-current 2>$null
                if (-not $currentBranch -or $currentBranch.Trim() -eq "") {
                    $currentBranch = "Unknown"
                }
            }
            catch {
                $currentBranch = "Unknown"
            }
        }

        # Check if current branch is a source branch (main, master)
        # Source branches are protected from AI infrastructure installation for safety
        $sourceBranches = @("main", "master")
        $isSourceRepo = ($currentBranch -in $sourceBranches)
        $branchType = if ($isSourceRepo) { "source" } else {
            if ($currentBranch -eq "Unknown") { "Unknown" } else { "feature" }
        }

        # CONSISTENT PATTERN: Every operation gets the same header and branch detection
        Write-Header -Title "Terraform AzureRM Provider - AI Infrastructure Installer"
        Show-BranchDetection -BranchName $currentBranch -BranchType $branchType

        $operationName = if ($Clean) { 'Clean' } else { 'Install' }

        # SAFETY CHECK 1 - Never allow -RepoDirectory to target the AI dev repo for operations that are
        # intended to validate/modify a terraform-provider-azurerm working copy.
        if ($RepoDirectory) {
            $repoCheck = Test-IsAzureRMProviderRepo -Path $Global:WorkspaceRoot -RequireProviderRepo
            if (-not $repoCheck.Valid -and $repoCheck.IsAIDevRepo) {
                if ($Verify) {
                    Show-AIDevRepoViolation -WorkspaceRoot $Global:WorkspaceRoot -Operation 'Verify'
                    exit 1
                }

                if (-not ($Help -or $Bootstrap)) {
                    Show-AIDevRepoViolation -WorkspaceRoot $Global:WorkspaceRoot -Operation $operationName
                    exit 1
                }
            }
        }

        # SAFETY CHECK 2 - Block operations on source branch when using -RepoDirectory (except Verify, Help, Bootstrap)
        if ($RepoDirectory) {
            if ($currentBranch -in $sourceBranches -and -not ($Verify -or $Help -or $Bootstrap)) {
                Show-SafetyViolation -BranchName $currentBranch -Operation $operationName -FromUserProfile
                exit 1
            }
        }

        # Detect if we're running from user profile directory (needed for all help contexts)
        # Use the script location, not the current working directory, since users often run
        # the installer from any directory via a fully-qualified path.
        $userProfileInstallerDir = Join-Path (Get-UserHomeDirectory) ".terraform-azurerm-ai-installer"

        $scriptDirPath = try {
            (Resolve-Path -LiteralPath $ScriptDirectory -ErrorAction Stop).Path
        } catch {
            [System.IO.Path]::GetFullPath($ScriptDirectory)
        }

        $userProfileInstallerDirPath = try {
            (Resolve-Path -LiteralPath $userProfileInstallerDir -ErrorAction Stop).Path
        } catch {
            [System.IO.Path]::GetFullPath($userProfileInstallerDir)
        }

        $isFromUserProfile = $scriptDirPath -eq $userProfileInstallerDirPath -or [bool]$RepoDirectory

        # When running from the user profile installer, we require -RepoDirectory for operations
        # that target a workspace (install/clean). -Verify without -RepoDirectory is allowed and
        # performs an installer bundle self-check.
        if ($isFromUserProfile -and -not ($Help -or $Bootstrap -or $Verify) -and -not $RepoDirectory) {
            Write-Host ""
            Write-Host " Error:" -ForegroundColor Red -NoNewline
            Write-Host " -RepoDirectory is required when running from your user profile" -ForegroundColor Cyan
            Write-Host ""
            Write-Host " Example:" -ForegroundColor Cyan
            $invokedPath = if ($PSCommandPath) {
                $PSCommandPath
            }
            elseif ($MyInvocation.MyCommand.Path) {
                $MyInvocation.MyCommand.Path
            }
            else {
                Join-Path $userProfileInstallerDir 'install-copilot-setup.ps1'
            }

            $cmdExample = if ($Verify) { "-Verify" }
            elseif ($Clean) { "-Clean" }
            elseif ($LocalPath) { "-LocalPath `"$LocalPath`"" }
            else { "-Help" }
            Write-Host "   & `"$invokedPath`" -RepoDirectory `"<path-to-terraform-provider-azurerm>`" $cmdExample" -ForegroundColor White
            Write-Host ""
            exit 1
        }

        # Detect what command was attempted (for better error messages)
        $attemptedCommand = ""
        if ($Bootstrap) { $attemptedCommand = "-Bootstrap" }
        elseif ($Verify) { $attemptedCommand = "-Verify" }
        elseif ($Clean) { $attemptedCommand = "-Clean" }
        elseif ($Help) { $attemptedCommand = "-Help" }
        elseif ($LocalPath) { $attemptedCommand = "-LocalPath `"$LocalPath`"" }
        elseif ($RepoDirectory -and -not ($Help -or $Verify -or $Bootstrap -or $Clean)) {
            $attemptedCommand = "-RepoDirectory `"$RepoDirectory`""
        }

        # Simple parameter handling
        if ($Help) {
            Show-Help -BranchType $branchType -WorkspaceValid $workspaceValidation.Valid -WorkspaceIssue $workspaceValidation.Reason -FromUserProfile $isFromUserProfile -AttemptedCommand $attemptedCommand
            return
        }

        # VERIFY MODE (no -RepoDirectory from user profile): verify the local installer bundle.
        # This is a self-check and does not require the current directory to be a provider repo.
        if ($Verify -and $isFromUserProfile -and -not $RepoDirectory) {
            $bundleResult = Invoke-VerifyInstallerBundle -InstallerRoot $ScriptDirectory
            if (-not $bundleResult.Success) {
                exit 1
            }
            exit 0
        }

        # For all other operations, workspace must be valid
        if (-not $workspaceValidation.Valid) {
            Show-WorkspaceValidationError -Reason $workspaceValidation.Reason -FromUserProfile:$isFromUserProfile

            # Show help menu for guidance
            Show-Help -BranchType $branchType -WorkspaceValid $false -WorkspaceIssue $workspaceValidation.Reason -FromUserProfile $isFromUserProfile -AttemptedCommand $attemptedCommand
            exit 1
        }

        $needsChecksumCheck = $Verify -or ($RepoDirectory -and -not ($Help -or $Bootstrap -or $Clean))
        if ($needsChecksumCheck) {
            $checksum = Test-InstallerChecksum -InstallerRoot $ScriptDirectory
            if (-not $checksum.Valid) {
                Show-ValidationError -ErrorType 'InstallerChecksum' -Reason $checksum.Reason
                exit 1
            }
        }

        if ($Verify) {
            $verifyResult = Invoke-VerifyWorkspace -BranchType $branchType
            if (-not $verifyResult.Success) {
                exit 1
            }
            exit 0
        }

        if ($Bootstrap) {
            $result = Invoke-Bootstrap -CurrentBranch $currentBranch -BranchType $branchType
            if ($result.Success) {
                exit 0
            } else {
                exit 1
            }
        }

        if ($Clean) {
            $cleanResult = Invoke-CleanWorkspace -WorkspaceRoot $Global:WorkspaceRoot -CurrentBranch $currentBranch -BranchType $branchType -FromUserProfile:$isFromUserProfile

            # Return clean result without automatic verification
            # The clean operation provides its own success/failure messaging
            if ($cleanResult.Success) {
                exit 0
            } else {
                exit 1
            }
        }

        # Installation path (when -RepoDirectory is provided and not other specific operations)
        if ($RepoDirectory -and -not ($Help -or $Verify -or $Bootstrap -or $Clean)) {
            # Proceed with installation - require that target is a Terraform provider repo
            $installed = Invoke-InstallInfrastructure -WorkspaceRoot $Global:WorkspaceRoot -ManifestConfig $Global:ManifestConfig -TargetBranch $currentBranch -RequireProviderRepo $true -LocalSourcePath $LocalPath
            if (-not $installed.Success) { exit 1 }
            exit 0
        }

        # Default: show source branch help only (no welcome message for help display)
        Show-SourceBranchHelp
        return
    }
    catch {
        Write-Host ""
        Write-Host " ERROR: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host ""
        exit 1
    }
}

#endregion Main Execution

# Execute main function
Main
