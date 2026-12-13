#!/usr/bin/env bash
# ValidationEngine Module for Terraform AzureRM Provider AI Setup (Bash)
# Handles comprehensive validation, dependency checking, and system requirements
# STREAMLINED VERSION - Contains only functions actually used by main script and dependencies

# Private Functions

# Function to find workspace root by looking for go.mod file
find_workspace_root() {
    local start_path="$1"
    local current_path="${start_path}"
    local max_depth=10
    local depth=0

    # Bash 3.2 compatible while loop (macOS default bash)
    while [ ${depth} -lt ${max_depth} ] && [ -n "${current_path}" ]; do
        # Check for AI dev repo marker (installer directory)
        local installer_path="${current_path}/installer"
        if [[ -d "${installer_path}" ]]; then
            echo "${current_path}"
            return 0
        fi

        # Check for Terraform provider marker (go.mod)
        local go_mod_path="${current_path}/go.mod"
        if [[ -f "${go_mod_path}" ]]; then
            echo "${current_path}"
            return 0
        fi

        # Move to parent directory
        local parent_path=$(dirname "${current_path}")
        if [[ "${parent_path}" == "${current_path}" ]]; then
            # Reached root directory
            break
        fi
        current_path="${parent_path}"
        ((depth++))
    done

    return 1
}

# Function to test bash version (equivalent to PowerShell version test)
test_bash_version() {
    local bash_version="${BASH_VERSION}"
    local version_major=$(echo "${bash_version}" | cut -d. -f1)

    if [[ ${version_major} -ge 3 ]]; then
        echo "Valid=true"
        echo "Version=${bash_version}"
        echo "Reason=Bash version ${bash_version} meets requirements"
    else
        echo "Valid=false"
        echo "Version=${bash_version}"
        echo "Reason=Bash version ${bash_version} is too old. Minimum version 3.2 required"
    fi
}

# Function to test required commands
test_required_commands() {
    local required_commands=("git" "mkdir" "cp" "rm" "dirname" "realpath")
    local missing_commands=()
    local valid=true

    for cmd in "${required_commands[@]}"; do
        if ! command -v "${cmd}" >/dev/null 2>&1; then
            missing_commands+=("${cmd}")
            valid=false
        fi
    done

    if ! command -v sha256sum >/dev/null 2>&1 && ! command -v shasum >/dev/null 2>&1; then
        missing_commands+=("sha256sum|shasum")
        valid=false
    fi

    echo "Valid=${valid}"
    if [[ ${valid} == "true" ]]; then
        echo "Reason=All required commands available"
    else
        echo "Reason=Missing commands: ${missing_commands[*]}"
        echo "MissingCommands=${missing_commands[*]}"
    fi
}

# Function to validate repository structure (pure validation logic)
validate_repository() {
    local repo_dir="$1"

    # Check if directory exists
    if [[ ! -d "${repo_dir}" ]]; then
        return 1
    fi

    # Check for terraform-provider-azurerm repository (comprehensive validation)
    local has_go_mod=false
    local has_azurerm_content=false
    local has_main_go=false
    local has_services_dir=false

    # Check for go.mod and its content
    if [[ -f "${repo_dir}/go.mod" ]]; then
        has_go_mod=true
        if grep -q "module github.com/hashicorp/terraform-provider-azurerm" "${repo_dir}/go.mod" 2>/dev/null; then
            has_azurerm_content=true
        fi
    fi

    # Check for expected structure
    if [[ -f "${repo_dir}/main.go" ]]; then
        has_main_go=true
    fi

    if [[ -d "${repo_dir}/internal/services" ]]; then
        has_services_dir=true
    fi

    # Valid only if we have ALL expected characteristics
    if [[ "${has_go_mod}" == "true" && "${has_azurerm_content}" == "true" &&
          "${has_main_go}" == "true" && "${has_services_dir}" == "true" ]]; then
        return 0
    fi

    return 1
}

# Function to test system requirements (comprehensive version)
test_system_requirements() {
    local bash_result=$(test_bash_version)
    local commands_result=$(test_required_commands)

    # Parse results
    local bash_valid=$(echo "${bash_result}" | grep "Valid=" | cut -d= -f2)
    local commands_valid=$(echo "${commands_result}" | grep "Valid=" | cut -d= -f2)

    # Overall validation
    if [[ "${bash_valid}" == "true" && "${commands_valid}" == "true" ]]; then
        echo "OverallValid=true"
    else
        echo "OverallValid=false"
    fi

    echo "Bash=${bash_result}"
    echo "Commands=${commands_result}"
}

get_installer_checksum_metadata() {
    local installer_root="$1"
    local checksum_file="${installer_root}/aii.checksum"

    if [[ ! -f "${checksum_file}" ]]; then
        echo "valid=false"
        echo "reason=Installer checksum file not found"
        return 1
    fi

    echo "valid=true"
    while IFS= read -r line; do
        [[ -z "${line}" ]] && continue
        if [[ "${line}" == *=* ]]; then
            echo "${line%$'\r'}"
        fi
    done < "${checksum_file}"

    return 0
}

# Function to test workspace validity
test_workspace_valid() {
    local workspace_path="${1:-$(pwd)}"

    # Initialize result variables
    local valid=false
    local is_terraform_provider=false
    local is_azurerm_provider=false
    local is_ai_dev_repo=false
    local workspace_root=""
    local reason=""

    # Find workspace root
    workspace_root=$(find_workspace_root "${workspace_path}")

    if [[ -n "${workspace_root}" ]]; then
        # Check for installer directory (AI development repo)
        local installer_path="${workspace_root}/installer"
        local instructions_path="${workspace_root}/.github/instructions"

        if [[ -d "${installer_path}" && -d "${instructions_path}" ]]; then
            is_ai_dev_repo=true
            valid=true
            reason="Valid AI development repository workspace"

            # Output results and return early
            echo "Valid=${valid}"
            echo "IsTerraformProvider=${is_terraform_provider}"
            echo "IsAzureRMProvider=${is_azurerm_provider}"
            echo "IsAIDevRepo=${is_ai_dev_repo}"
            echo "WorkspaceRoot=${workspace_root}"
            echo "Reason=${reason}"
            return 0
        fi

        # Check if it's a Terraform provider
        if [[ -f "${workspace_root}/main.go" ]] && [[ -d "${workspace_root}/internal" ]]; then
            is_terraform_provider=true

            # Check if it's specifically the AzureRM provider
            if grep -q "terraform-provider-azurerm" "${workspace_root}/go.mod" 2>/dev/null; then
                is_azurerm_provider=true
                valid=true
                reason="Valid AzureRM provider workspace detected"
            else
                reason="Terraform provider detected but not AzureRM provider"
            fi
        else
            reason="Directory contains go.mod but is not a Terraform provider"
        fi
    else
        reason="No workspace root found (missing go.mod)"
    fi

    # Output results in structured format
    echo "Valid=${valid}"
    echo "IsTerraformProvider=${is_terraform_provider}"
    echo "IsAzureRMProvider=${is_azurerm_provider}"
    echo "IsAIDevRepo=${is_ai_dev_repo}"
    echo "WorkspaceRoot=${workspace_root}"
    echo "Reason=${reason}"

    [[ "${valid}" == "true" ]]
}

# Public Functions

# Function to verify AI infrastructure installation
verify_installation() {
    local workspace_root="${1:-$(get_workspace_root)}"

    write_section "Workspace Verification"

    local all_good=true
    local manifest_file=""
    # Prefer the manifest shipped with the running installer to avoid using a stale user-profile manifest.
    local module_dir
    module_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    local installer_dir
    installer_dir="$(cd "${module_dir}/../.." && pwd)"

    if [[ -f "${installer_dir}/file-manifest.config" ]]; then
        manifest_file="${installer_dir}/file-manifest.config"
    elif [[ -f "${HOME}/.terraform-azurerm-ai-installer/file-manifest.config" ]]; then
        manifest_file="${HOME}/.terraform-azurerm-ai-installer/file-manifest.config"
    else
        write_error_message "Manifest file not found"
        write_plain "Expected one of:"
        write_plain "  ${installer_dir}/file-manifest.config"
        write_plain "  ${HOME}/.terraform-azurerm-ai-installer/file-manifest.config"
        echo ""
        write_plain "TIP: If running from user profile, ensure the release bundle is extracted into:"
        write_plain "  ${HOME}/.terraform-azurerm-ai-installer"
        echo ""
        write_plain "Run bootstrap from a local git clone:"
        write_plain "  ./install-copilot-setup.sh -bootstrap"
        return 1
    fi

    # Offline-only verification: no remote manifest checks.

    write_cyan " Using manifest: ${manifest_file}"
    echo ""
    local files_checked=0
    local dirs_checked=0
    local files_passed=0
    local files_failed=0
    local missing_items=()  # Array to track specific missing files/directories

    # Check main files
    local main_files
    main_files=$(get_manifest_files "MAIN_FILES" "${manifest_file}")
    if [[ $? -eq 0 && -n "${main_files}" ]]; then
        while IFS= read -r file; do
            [[ -z "${file}" ]] && continue
            local full_path="${workspace_root}/${file}"
            files_checked=$((files_checked + 1))
            if [[ -f "${full_path}" ]]; then
                write_green "  [FOUND  ] ${file}"
                files_passed=$((files_passed + 1))
            else
                write_red "  [MISSING] ${file}"
                files_failed=$((files_failed + 1))
                missing_items+=("${file}")
                all_good=false
            fi
        done <<< "${main_files}"
    fi

    # Check instruction files
    local instruction_files
    instruction_files=$(get_manifest_files "INSTRUCTION_FILES" "${manifest_file}")
    if [[ $? -eq 0 && -n "${instruction_files}" ]]; then
        # Check if instructions directory exists
        local instructions_dir="${workspace_root}/.github/instructions"
        dirs_checked=$((dirs_checked + 1))
        if [[ -d "${instructions_dir}" ]]; then
            write_green "  [FOUND  ] .github/instructions/"
            files_passed=$((files_passed + 1))

            while IFS= read -r file; do
                [[ -z "${file}" ]] && continue
                local full_path="${workspace_root}/${file}"
                local filename=$(basename "${file}")
                files_checked=$((files_checked + 1))
                if [[ -f "${full_path}" ]]; then
                    write_green "    [FOUND  ] ${filename}"
                    files_passed=$((files_passed + 1))
                else
                    write_red "    [MISSING] ${filename}"
                    files_failed=$((files_failed + 1))
                    missing_items+=("${file}")
                    all_good=false
                fi
            done <<< "${instruction_files}"
        else
            write_red "  [MISSING] .github/instructions/"
            files_failed=$((files_failed + 1))
            missing_items+=(".github/instructions")
            all_good=false
        fi
    fi

    # Check prompt files
    local prompt_files
    prompt_files=$(get_manifest_files "PROMPT_FILES" "${manifest_file}")
    if [[ $? -eq 0 && -n "${prompt_files}" ]]; then
        # Check if prompts directory exists
        local prompts_dir="${workspace_root}/.github/prompts"
        dirs_checked=$((dirs_checked + 1))
        if [[ -d "${prompts_dir}" ]]; then
            write_green "  [FOUND  ] .github/prompts/"
            files_passed=$((files_passed + 1))

            while IFS= read -r file; do
                [[ -z "${file}" ]] && continue
                local full_path="${workspace_root}/${file}"
                local filename=$(basename "${file}")
                files_checked=$((files_checked + 1))
                if [[ -f "${full_path}" ]]; then
                    write_green "    [FOUND  ] ${filename}"
                    files_passed=$((files_passed + 1))
                else
                    write_red "    [MISSING] ${filename}"
                    files_failed=$((files_failed + 1))
                    missing_items+=("${file}")
                    all_good=false
                fi
            done <<< "${prompt_files}"
        else
            write_red "  [MISSING] .github/prompts/"
            files_failed=$((files_failed + 1))
            missing_items+=(".github/prompts")
            all_good=false
        fi
    fi

    # Check skill files
    local skill_files
    skill_files=$(get_manifest_files "SKILL_FILES" "${manifest_file}" 2>/dev/null || true)
    if [[ -n "${skill_files}" ]]; then
        # Check if skills directory exists
        local skills_dir="${workspace_root}/.github/skills"
        dirs_checked=$((dirs_checked + 1))
        if [[ -d "${skills_dir}" ]]; then
            write_green "  [FOUND  ] .github/skills/"
            files_passed=$((files_passed + 1))

            while IFS= read -r file; do
                [[ -z "${file}" ]] && continue
                local full_path="${workspace_root}/${file}"
                local skill_name
                skill_name=$(basename "$(dirname "${file}")")
                files_checked=$((files_checked + 1))
                if [[ -f "${full_path}" ]]; then
                    write_green "    [FOUND  ] ${skill_name}/SKILL.md"
                    files_passed=$((files_passed + 1))
                else
                    write_red "    [MISSING] ${skill_name}/SKILL.md"
                    files_failed=$((files_failed + 1))
                    missing_items+=("${file}")
                    all_good=false
                fi
            done <<< "${skill_files}"
        else
            write_red "  [MISSING] .github/skills/"
            files_failed=$((files_failed + 1))
            missing_items+=(".github/skills")
            all_good=false
        fi
    fi

    # Check universal files
    local universal_files
    universal_files=$(get_manifest_files "UNIVERSAL_FILES" "${manifest_file}")
    if [[ $? -eq 0 && -n "${universal_files}" ]]; then
        while IFS= read -r file; do
            [[ -z "${file}" ]] && continue
            local full_path="${workspace_root}/${file}"
            local dir_path=$(dirname "${file}")
            local filename=$(basename "${file}")

            # Special handling for .vscode/settings.json
            if [[ "${file}" == ".vscode/settings.json" ]]; then
                files_checked=$((files_checked + 1))
                if [[ -f "${full_path}" ]]; then
                    write_green "  [FOUND  ] .vscode/settings.json"
                    files_passed=$((files_passed + 1))
                else
                    write_red "  [MISSING] .vscode/settings.json"
                    files_failed=$((files_failed + 1))
                    missing_items+=(".vscode/settings.json")
                    all_good=false
                fi
            else
                # Regular file processing
                # Count directory first (like PowerShell does)
                dirs_checked=$((dirs_checked + 1))
                if [[ -d "${workspace_root}/${dir_path}" ]]; then
                    write_green "  [FOUND  ] ${dir_path}/"
                    files_passed=$((files_passed + 1))
                else
                    write_red "  [MISSING] ${dir_path}/"
                    files_failed=$((files_failed + 1))
                    missing_items+=("${dir_path}")
                    all_good=false
                fi

                # Count file separately (like PowerShell does)
                files_checked=$((files_checked + 1))
                if [[ -f "${full_path}" ]]; then
                    write_green "    [FOUND  ] ${filename}"
                    files_passed=$((files_passed + 1))
                else
                    write_red "    [MISSING] ${filename}"
                    files_failed=$((files_failed + 1))
                    missing_items+=("${file}")
                    all_good=false
                fi
            fi
        done <<< "${universal_files}"
    fi

    if [[ "${all_good}" == "true" ]]; then
        # Show verification summary using dynamic show_operation_summary
        if declare -f show_operation_summary >/dev/null 2>&1; then
            # Get dynamic branch information
            local current_branch="unknown"
            local branch_type="feature"
            if command -v git >/dev/null 2>&1 && [[ -d "${workspace_root}/.git" ]]; then
                current_branch=$(cd "${workspace_root}" && git branch --show-current 2>/dev/null || echo "unknown")
                # Determine branch type
                local source_branches=("main" "master")
                for branch in "${source_branches[@]}"; do
                    if [[ "$current_branch" == "$branch" ]]; then
                        branch_type="source"
                        break
                    fi
                done
            fi
            local issues_found=0

            # Match PowerShell order: Branch Type, Target Branch, Files Verified, Directories Verified, Issues Found, Location
            # Clean branch_type variable to remove any potential line breaks or whitespace
            branch_type=$(echo "${branch_type}" | tr -d '\r\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')

            show_operation_summary "Verification" "true" \
                "Branch Type: ${branch_type}" \
                "Target Branch: ${current_branch}" \
                "Files Verified: ${files_checked}" \
                "Directories Verified: ${dirs_checked}" \
                "Issues Found: ${issues_found}" \
                "Location: ${workspace_root}"
            show_source_branch_welcome
        fi
    else
        echo ""
        write_red " Some AI infrastructure files are missing!"
        write_issues_block "${missing_items[@]}"
        echo ""
        write_cyan " TIP: To install missing files, run the installer from user profile"

        # Show verification summary using dynamic show_operation_summary
        if declare -f show_operation_summary >/dev/null 2>&1; then
            # Get dynamic branch information
            local current_branch="unknown"
            local branch_type="feature"
            if command -v git >/dev/null 2>&1 && [[ -d "${workspace_root}/.git" ]]; then
                current_branch=$(cd "${workspace_root}" && git branch --show-current 2>/dev/null || echo "unknown")
                # Determine branch type
                local source_branches=("main" "master")
                for branch in "${source_branches[@]}"; do
                    if [[ "$current_branch" == "$branch" ]]; then
                        branch_type="source"
                        break
                    fi
                done
            fi

            local issues_found=${#missing_items[@]}
            # Clean branch_type variable to remove any potential line breaks or whitespace
            branch_type=$(echo "${branch_type}" | tr -d '\r\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')

            show_operation_summary "Verification" "false" \
                "Branch Type: ${branch_type}" \
                "Target Branch: ${current_branch}" \
                "Files Verified: ${files_checked}" \
                "Directories Verified: ${dirs_checked}" \
                "Issues Found: ${issues_found}" \
                "Location: ${workspace_root}"

            write_next_steps_block \
                "Run installation if components are missing" \
                "Use -clean option to remove installation if needed"
            show_source_branch_welcome
        else
            echo "Run the installer to restore missing files."
        fi
        return 1
    fi
}

# Function to test if directory is AI dev repo or Terraform provider repo
test_is_azurerm_provider_repo() {
    local repo_dir="$1"
    local require_provider_repo="${2:-false}"

    # Initialize result variables
    local valid=false
    local is_ai_dev_repo=false
    local is_azurerm_provider=false
    local reason=""

    # Define markers
    local installer_dir="${repo_dir}/installer"
    local instructions_dir="${repo_dir}/.github/instructions"
    local go_mod="${repo_dir}/go.mod"
    local internal_services="${repo_dir}/internal/services"
    local provider_file="${repo_dir}/internal/provider/provider.go"

    # Check if this is the AI development repository
    if [[ -d "${installer_dir}" && -d "${instructions_dir}" ]]; then
        is_ai_dev_repo=true

        # If we require a provider repo, reject AI dev repo
        if [[ "${require_provider_repo}" == "true" ]]; then
            valid=false
            reason="Target directory is the AI development repository, not a Terraform provider repository. Use -repo-directory to point to your terraform-provider-azurerm working copy."
            echo "Valid=${valid}"
            echo "IsAIDevRepo=${is_ai_dev_repo}"
            echo "IsAzureRMProvider=${is_azurerm_provider}"
            echo "Reason=${reason}"
            return
        fi

        valid=true
        echo "Valid=${valid}"
        echo "IsAIDevRepo=${is_ai_dev_repo}"
        echo "IsAzureRMProvider=${is_azurerm_provider}"
        echo "Reason=${reason}"
        return
    fi

    # Check if this is the Terraform AzureRM provider repository
    # Check if go.mod exists
    if [[ ! -f "${go_mod}" ]]; then
        reason="Not a valid repository - missing installer/ and .github/instructions/ directories, or go.mod file"
        echo "Valid=${valid}"
        echo "IsAIDevRepo=${is_ai_dev_repo}"
        echo "IsAzureRMProvider=${is_azurerm_provider}"
        echo "Reason=${reason}"
        return
    fi

    # Read go.mod and check for azurerm provider module
    if grep -q "module github.com/hashicorp/terraform-provider-azurerm" "${go_mod}" 2>/dev/null; then
        is_azurerm_provider=true
    else
        reason="go.mod exists but does not declare terraform-provider-azurerm module"
        echo "Valid=${valid}"
        echo "IsAIDevRepo=${is_ai_dev_repo}"
        echo "IsAzureRMProvider=${is_azurerm_provider}"
        echo "Reason=${reason}"
        return
    fi

    # Check for internal/services directory
    if [[ ! -d "${internal_services}" ]]; then
        reason="Missing internal/services directory structure"
        echo "Valid=${valid}"
        echo "IsAIDevRepo=${is_ai_dev_repo}"
        echo "IsAzureRMProvider=${is_azurerm_provider}"
        echo "Reason=${reason}"
        return
    fi

    # Check for provider file
    if [[ ! -f "${provider_file}" ]]; then
        reason="Missing internal/provider/provider.go file"
        echo "Valid=${valid}"
        echo "IsAIDevRepo=${is_ai_dev_repo}"
        echo "IsAzureRMProvider=${is_azurerm_provider}"
        echo "Reason=${reason}"
        return
    fi

    # All checks passed
    valid=true
    reason="Validated as Terraform AzureRM provider repository"
    echo "Valid=${valid}"
    echo "IsAIDevRepo=${is_ai_dev_repo}"
    echo "IsAzureRMProvider=${is_azurerm_provider}"
    echo "Reason=${reason}"
}

compute_installer_checksum() {
    local installer_root="$1"
    local manifest_file="${installer_root}/file-manifest.config"
    local payload_root="${installer_root}/aii"

    if [[ ! -f "${manifest_file}" ]]; then
        write_error_message "Installer manifest not found"
        return 1
    fi
    if [[ ! -d "${payload_root}" ]]; then
        write_error_message "Installer payload not found"
        return 1
    fi

    hash_file() {
        local file_path="$1"
        if command -v sha256sum >/dev/null 2>&1; then
            sha256sum "${file_path}" | awk '{print $1}'
        else
            shasum -a 256 "${file_path}" | awk '{print $1}'
        fi
    }

    local tmp_file
    tmp_file="$(mktemp)"

    local manifest_hash
    manifest_hash="$(hash_file "${manifest_file}")"
    printf "%s  %s\n" "${manifest_hash}" "file-manifest.config" > "${tmp_file}"

    while IFS= read -r file; do
        local rel_path
        rel_path="${file#${payload_root}/}"
        local file_hash
        file_hash="$(hash_file "${file}")"
        printf "%s  %s\n" "${file_hash}" "aii/${rel_path}" >> "${tmp_file}"
    done < <(find "${payload_root}" -type f | LC_ALL=C sort)

    # IMPORTANT: hash the tmp file bytes directly so the trailing newline is
    # preserved (command substitution strips trailing newlines).
    local overall_hash
    overall_hash="$(hash_file "${tmp_file}")"
    rm -f "${tmp_file}"

    printf "%s" "${overall_hash}"
}

get_installer_managed_payload_paths() {
    local manifest_file="$1"

    awk '
        { sub(/^[[:space:]]+/, ""); sub(/[[:space:]]+$/, "") }
        /^\[/ {
            in_section = ($0 == "[MAIN_FILES]" || $0 == "[INSTRUCTION_FILES]" || $0 == "[PROMPT_FILES]" || $0 == "[SKILL_FILES]" || $0 == "[UNIVERSAL_FILES]")
            next
        }
        in_section {
            if ($0 ~ /^#/ || $0 ~ /^[[:space:]]*$/) next
            print $0
        }
    ' "${manifest_file}"
}

prune_stale_installer_payload() {
    local installer_root="$1"
    local manifest_file="${installer_root}/file-manifest.config"
    local payload_root="${installer_root}/aii"

    if [[ ! -f "${manifest_file}" ]]; then
        write_error_message "Installer manifest not found"
        return 1
    fi
    if [[ ! -d "${payload_root}" ]]; then
        write_error_message "Installer payload not found"
        return 1
    fi

    local allowed_file
    allowed_file="$(mktemp)"
    get_installer_managed_payload_paths "${manifest_file}" | LC_ALL=C sort -u > "${allowed_file}"

    while IFS= read -r file; do
        local rel_path
        rel_path="${file#${payload_root}/}"
        if ! grep -Fxq "${rel_path}" "${allowed_file}"; then
            rm -f "${file}"
        fi
    done < <(find "${payload_root}" -type f | LC_ALL=C sort)

    find "${payload_root}" -depth -type d -empty -not -path "${payload_root}" -exec rmdir {} + 2>/dev/null || true
    rm -f "${allowed_file}"
}

write_installer_checksum() {
    local installer_root="$1"
    local commit="${2:-}"
    local checksum_file="${installer_root}/aii.checksum"

    prune_stale_installer_payload "${installer_root}" || return 1

    local version="dev"
    if [[ -f "${installer_root}/VERSION" ]]; then
        version="$(tr -d '\r\n' < "${installer_root}/VERSION")"
    fi

    if [[ -z "${commit}" && "${version}" =~ ^dev-([0-9a-f]{7,40})(-dirty)?$ ]]; then
        commit="${BASH_REMATCH[1]}"
    fi

    local timestamp
    timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

    local overall_hash
    overall_hash="$(compute_installer_checksum "${installer_root}")" || return 1

    printf "version=%s\ntimestamp=%s\nhash=%s\n" "${version}" "${timestamp}" "${overall_hash}" > "${checksum_file}"
    if [[ -n "${commit}" ]]; then
        printf "commit=%s\n" "${commit}" >> "${checksum_file}"
    fi
}

verify_installer_checksum() {
    local installer_root="$1"
    local checksum_file="${installer_root}/aii.checksum"

    if [[ ! -f "${checksum_file}" ]]; then
        write_error_message "Installer checksum file not found"
        write_plain "Fix: re-extract the latest release bundle, or re-run -bootstrap from a local clone."
        return 1
    fi

    local expected
    expected="$(grep '^hash=' "${checksum_file}" | head -n 1 | cut -d= -f2-)"
    if [[ -z "${expected}" ]]; then
        write_error_message "Installer checksum file missing hash"
        return 1
    fi

    prune_stale_installer_payload "${installer_root}" || return 1

    local actual
    actual="$(compute_installer_checksum "${installer_root}")" || return 1

    if [[ "${expected}" != "${actual}" ]]; then
        write_error_message "Installer checksum mismatch"
        write_plain "Fix: re-extract the latest release bundle, or re-run -bootstrap from a local clone."
        return 1
    fi

    return 0
}

# Export functions for use in other scripts
export -f test_system_requirements validate_repository test_is_azurerm_provider_repo
export -f test_workspace_valid verify_installation
export -f write_installer_checksum verify_installer_checksum
