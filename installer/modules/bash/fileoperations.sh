#!/usr/bin/env bash
# FileOperations Module for Terraform AzureRM Provider AI Setup (Bash)
# Handles file operations and installation tasks

# Function to get file size
get_file_size() {
    local filepath="$1"

    if [[ -f "${filepath}" ]]; then
        local file_size
        if command -v stat >/dev/null 2>&1; then
            # Try GNU stat first, then BSD stat
            file_size=$(stat -c%s "${filepath}" 2>/dev/null || stat -f%z "${filepath}" 2>/dev/null || echo "0")
        else
            # Fallback to wc if stat is not available
            file_size=$(wc -c < "${filepath}" 2>/dev/null || echo "0")
        fi
        echo "${file_size}"
    else
        echo "0"
    fi
}

# Function to calculate total directory size
get_directory_size() {
    local dirpath="$1"

    if [[ -d "${dirpath}" ]]; then
        local total_size=0
        while IFS= read -r -d '' file; do
            local file_size
            file_size=$(get_file_size "${file}")
            total_size=$((total_size + file_size))
        done < <(find "${dirpath}" -type f -print0 2>/dev/null)
        echo "${total_size}"
    else
        echo "0"
    fi
}

# Function to create directory structure
create_directory_structure() {
    local target_dir="$1"
    local description="${2:-directory structure}"

    if mkdir -p "${target_dir}"; then
        echo "  Creating: ${description} [OK]"
        return 0
    else
        echo "  Creating: ${description} [FAILED]"
        return 1
    fi
}

# Function to copy a file with consistent status output
copy_file() {
    local source_path="$1"
    local target_path="$2"
    local filename="$3"
    local max_length="${4:-0}"

    if [[ -z "${filename}" ]]; then
        filename="$(basename "${source_path}")"
    fi

    local target_dir
    target_dir="$(dirname "${target_path}")"
    if [[ ! -d "${target_dir}" ]]; then
        mkdir -p "${target_dir}" 2>/dev/null || true
    fi

    local display_name="${filename}"
    if [[ "${max_length}" -gt 0 ]]; then
        display_name="$(printf "%-${max_length}s" "${filename}")"
    fi

    if cp -f "${source_path}" "${target_path}" 2>/dev/null; then
        if declare -f write_file_operation_status >/dev/null 2>&1; then
            write_file_operation_status "Copy" "${display_name}" "OK"
        else
            echo "  Copy: ${display_name} [OK]"
        fi
        return 0
    fi

    if declare -f write_file_operation_status >/dev/null 2>&1; then
        write_file_operation_status "Copy" "${display_name}" "FAILED"
    else
        echo "  Copy: ${display_name} [FAILED]"
    fi
    return 1
}

# Function to remove file or directory
remove_path() {
    local target_path="$1"
    local description="${2:-$(basename "${target_path}")}"

    if [[ -e "${target_path}" ]]; then
        if rm -rf "${target_path}"; then
            echo "  Removed: ${description} [OK]"
            return 0
        else
            echo "  Removed: ${description} [FAILED]"
            return 1
        fi
    else
        echo "  Remove: ${description} [NOT FOUND]"
        return 0
    fi
}

# Function to backup existing file
backup_file() {
    local filepath="$1"
    local backup_suffix="${2:-.backup.$(date +%Y%m%d_%H%M%S)}"

    if [[ -f "${filepath}" ]]; then
        local backup_path="${filepath}${backup_suffix}"

        if cp "${filepath}" "${backup_path}"; then
            echo "  Backup: $(basename "${filepath}") -> $(basename "${backup_path}") [OK]"
            return 0
        else
            echo "  Backup: $(basename "${filepath}") [FAILED]"
            return 1
        fi
    fi

    return 0
}

# Function to verify file exists and is readable
verify_file() {
    local filepath="$1"
    local description="${2:-$(basename "${filepath}")}"

    if [[ -f "${filepath}" ]] && [[ -r "${filepath}" ]]; then
        echo "  [OK] ${description}"
        return 0
    elif [[ -e "${filepath}" ]]; then
        echo "  [UNREADABLE] ${description}"
        return 1
    else
        echo "  [MISSING] ${description}"
        return 1
    fi
}

# Function to make file executable
make_executable() {
    local filepath="$1"
    local description="${2:-$(basename "${filepath}")}"

    if [[ -f "${filepath}" ]]; then
        if chmod +x "${filepath}"; then
            echo "  Make executable: ${description} [OK]"
            return 0
        else
            echo "  Make executable: ${description} [FAILED]"
            return 1
        fi
    else
        echo "  Make executable: ${description} [FILE NOT FOUND]"
        return 1
    fi
}

# Function to validate operation is allowed on current branch
validate_operation_allowed() {
    local workspace_root="$1"
    local operation_name="${2:-operation}"
    local current_branch="$3"
    local branch_type="$4"

    # CRITICAL: Source branch protection - prevent operations on source branches
    # Check if we're on a protected source branch (main, master)
    case "${current_branch}" in
        "main"|"master")
            show_safety_violation "${current_branch}" "${operation_name}" "false" "${workspace_root}"
            return 1
            ;;
    esac

    # Repository structure validation using validation engine if available
    if declare -f validate_repository >/dev/null 2>&1; then
        # Check repository validation (returns 0 for valid, 1 for invalid)
        if ! validate_repository "${workspace_root}"; then
            if declare -f show_workspace_validation_error >/dev/null 2>&1; then
                show_workspace_validation_error "Missing required files (go.mod with azurerm content, main.go, or internal/services directory)" "false"
            else
                echo ""
                write_error_message "WORKSPACE VALIDATION FAILED: Missing required files"
                echo ""
            fi

            # Show help menu for guidance (matching PowerShell behavior)
            if declare -f show_usage >/dev/null 2>&1; then
                show_usage "${branch_type:-feature}" "false" "Missing required files"
            fi
            return 1
        fi
    fi

    # Operation is allowed
    return 0
}

validate_nested_paths() {
    local workspace_root="$1" paths="$2" path current part
    local -a parts
    while IFS= read -r path; do
        [[ "${path}" == .github/skills/* || "${path}" == .github/contracts/* || "${path}" == .github/companions/* || "${path}" == .github/rules/* ]] || continue
        current="${workspace_root}"
        IFS=/ read -r -a parts <<< "${path}"
        for part in "${parts[@]}"; do
            current="${current}/${part}"
            if [[ -L "${current}" ]]; then
                write_error_message "Cannot manage files through a linked path: ${path}" >&2
                return 1
            fi
        done
    done <<< "${paths}"
}

get_retired_files() {
    local workspace_root="$1"
    local manifest_file="$2"
    local section directory pattern retired active path
    for section in PROMPT_FILES INSTRUCTION_FILES SKILL_FILES; do
        retired=$(get_manifest_files "RETIRED_${section}" "${manifest_file}") || return 1
        [[ -n "${retired}" ]] || continue
        if [[ "${section}" == PROMPT_FILES ]]; then
            directory=.github/prompts
            pattern='^\.github/prompts/[a-z0-9][a-z0-9-]*\.prompt\.md$'
        elif [[ "${section}" == SKILL_FILES ]]; then
            directory=.github/skills
            pattern='^\.github/skills/[a-z0-9][a-z0-9-]*/SKILL\.md$'
        else
            directory=.github/instructions
            pattern='^\.github/(instructions/[a-z0-9][a-z0-9-]*\.instructions|companions/documentation/(shared/(evidence-review|prose-format|notes|dependencies)|resource|lookup|list|ephemeral|fields|behavior|secrets|import|timeouts|upgrades|functions))\.md$'
        fi
        if [[ -L "${workspace_root}/.github" || -L "${workspace_root}/${directory}" ]]; then
            write_error_message "Cannot retire files through a linked directory: ${directory}" >&2
            return 1
        fi
        active=$(get_manifest_files "${section}" "${manifest_file}") || return 1
        while IFS= read -r path; do
            if [[ ! "${path}" =~ ${pattern} ]] || grep -Fxiq -- "${path}" <<< "${active}"; then
                write_error_message "Invalid path in RETIRED_${section}: ${path}" >&2
                return 1
            fi
            validate_nested_paths "${workspace_root}" "${path}" || return 1
            if [[ -f "${workspace_root}/${path}" ]]; then
                printf '%s\n' "${path}"
            fi
        done <<< "${retired}"
    done
}

remove_deprecated_files() {
    local workspace_root="$1"
    local manifest_file="${2:-${HOME}/.terraform-azurerm-ai-installer/file-manifest.config}"
    local quiet="${3:-false}" retired path
    retired=$(get_retired_files "${workspace_root}" "${manifest_file}") || return 1
    while IFS= read -r path; do
        [[ -n "${path}" ]] || continue
        rm -f -- "${workspace_root}/${path}" || return 1
        if [[ "${path}" == .github/skills/*/SKILL.md ]]; then
            local directory="${workspace_root}/${path%/*}"
            if [[ -z "$(ls -A "${directory}")" ]]; then
                rmdir "${directory}" || return 1
            fi
        fi
        if [[ "${quiet}" == "false" ]]; then echo "  Removed retired file: ${path}"; fi
    done <<< "${retired}"
}

# Note: Function exports moved to end of script

# Function to install AI infrastructure (moved from main script)
install_infrastructure() {
    local workspace_root="$1"
    local current_branch="$2"
    local branch_type="$3"
    local local_source_path="${4:-}"

    write_section "Installing AI Infrastructure"

    # Validate operation is allowed on current branch
    if ! validate_operation_allowed "${workspace_root}" "installation" "${current_branch}" "${branch_type}"; then
        return 1
    fi

    # Verify manifest file exists
    local manifest_file=""
    if [[ -n "${INSTALLER_DIR:-}" ]] && [[ -f "${INSTALLER_DIR}/file-manifest.config" ]]; then
        manifest_file="${INSTALLER_DIR}/file-manifest.config"
    elif [[ -f "${HOME}/.terraform-azurerm-ai-installer/file-manifest.config" ]]; then
        manifest_file="${HOME}/.terraform-azurerm-ai-installer/file-manifest.config"
    else
        manifest_file="${HOME}/.terraform-azurerm-ai-installer/file-manifest.config"
    fi
    if [[ ! -f "${manifest_file}" ]]; then
        write_error_message "Manifest file not found: ${manifest_file}"
        echo "Please run with -bootstrap first to set up the installer."
        return 1
    fi

    export INSTALLER_MANIFEST_FILE="${manifest_file}"

    write_cyan "Installing current AI infrastructure files..."

    # Step 4: Validation phase
    write_cyan "Validating installation prerequisites..."

    # Basic validation - workspace exists and is writable
    if [[ ! -d "${workspace_root}" ]]; then
        write_error_message "Workspace directory does not exist: ${workspace_root}"
        return 1
    fi

    if [[ ! -w "${workspace_root}" ]]; then
        write_error_message "Workspace directory is not writable: ${workspace_root}"
        return 1
    fi

    write_green "All prerequisites validated successfully!"
    echo ""

    # Step 4.5: Configure source repository (offline-only)
    if [[ -n "${local_source_path}" ]]; then
        # Use local source path (file:// protocol)
        # Expand to absolute path if needed
        if [[ "${local_source_path}" != /* ]]; then
            local_source_path="$(cd "${local_source_path}" 2>/dev/null && pwd)"
        fi
        export SOURCE_REPOSITORY="file://${local_source_path}"
        export SOURCE_LOCAL_PATH="${local_source_path}"
        write_cyan "Installing from local path: ${local_source_path}"
        echo ""
    else
        local payload_root=""
        if [[ -n "${INSTALLER_DIR:-}" ]]; then
            payload_root="${INSTALLER_DIR}/aii"
        else
            payload_root="${HOME}/.terraform-azurerm-ai-installer/aii"
        fi
        if [[ ! -d "${payload_root}" ]]; then
            write_error_message "bundled payload directory not found"
            write_plain ""
            write_plain " Expected payload at: ${payload_root}"
            write_plain ""
            write_plain " Fix: extract the official release bundle into your user profile, re-run -bootstrap from a git clone, or use -local-path."
            return 1
        fi

        export SOURCE_REPOSITORY="file://${payload_root}"
        export SOURCE_LOCAL_PATH="${payload_root}"
        write_cyan "Installing from bundled payload: ${payload_root}"
        echo ""
    fi

    local all_files=() file payload_paths
    payload_paths=$(get_installer_managed_payload_paths "${manifest_file}") || return 1
    validate_nested_paths "${workspace_root}" "${payload_paths}" || return 1
    if [[ -z "${payload_paths}" ]]; then
        write_error_message "No files found in manifest to install"
        return 1
    fi
    while IFS= read -r file; do
        all_files+=("${file}")
    done <<< "${payload_paths}"
    local total_files=${#all_files[@]}
    write_cyan "Preparing to install ${total_files} files..."
    echo ""

    local successful_files=0
    local failed_files=0
    local total_bytes=0 target_path percentage i=0

    for file in "${all_files[@]}"; do
        target_path="${workspace_root}/${file}"
        i=$((i + 1))
        percentage=$((i * 100 / total_files))
        printf "  ${CYAN}Copying ${GREEN}[%3d%%]${CYAN}: ${NC}%s\n" "${percentage}" "${file}"
        if [[ ! -d "${target_path}" ]] && mkdir -p "${target_path%/*}" && cp -f "${SOURCE_LOCAL_PATH}/${file}" "${target_path}"; then
            successful_files=$((successful_files + 1))
            total_bytes=$((total_bytes + $(get_file_size "${target_path}")))
        else
            failed_files=$((failed_files + 1))
        fi
    done

    if [[ "${failed_files}" -eq 0 ]]; then
        remove_deprecated_files "${workspace_root}" "${manifest_file}" || return 1
    fi
    show_installation_summary "${workspace_root}" "${successful_files}" "${failed_files}" "${total_files}" "${current_branch}" "${branch_type}" "$(((total_bytes + 1023) / 1024))"
    [[ "${failed_files}" -eq 0 ]]
}

# Comprehensive installation summary (matching PowerShell style)
show_installation_summary() {
    local workspace_root="$1"
    local successful_files="$2"
    local failed_files="$3"
    local total_files="$4"
    local current_branch="$5"
    local branch_type="$6"

    local total_size_kb="$7"
    local skipped_files=0

    skipped_files=$((total_files - successful_files - failed_files))

    # Show detailed summary using the sophisticated show_operation_summary function
    # Clean branch_type variable to remove any potential line breaks or whitespace
    branch_type=$(echo "${branch_type}" | tr -d '\r\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')

    local success_status="true"
    if [[ "${failed_files}" -gt 0 ]]; then
        success_status="false"
    fi

    local source_value=""
    if [[ "${SOURCE_REPOSITORY:-}" == file://* ]]; then
        source_value="${SOURCE_REPOSITORY#file://}"
    else
        source_value="${SOURCE_REPOSITORY:-}"
    fi

    local manifest_value="${INSTALLER_MANIFEST_FILE:-}"
    if [[ -n "${manifest_value}" ]]; then
        local installer_root="$(dirname "${manifest_value}")"
        local metadata_output=""
        metadata_output="$(get_installer_checksum_metadata "${installer_root}" 2>/dev/null || true)"
        local manifest_composite="Unavailable"
        if [[ -n "${metadata_output}" ]]; then
            local metadata_manifest
            metadata_manifest="$(printf '%s\n' "${metadata_output}" | awk -F= '/^manifest_composite=/{print $2; exit}' | tr -d '\r\n')"
            if [[ -n "${metadata_manifest}" ]]; then
                manifest_composite="${metadata_manifest}"
            fi
        fi
        manifest_value="${manifest_value} (${manifest_composite})"
    fi

    show_operation_summary "Installation" "${success_status}" \
        "Branch Type: ${branch_type}" \
        "Target Branch: ${current_branch}" \
        "Source: ${source_value}" \
        "Manifest: ${manifest_value}" \
        "Command: ${INSTALLER_COMMAND_LINE:-${INSTALLER_ATTEMPTED_COMMAND:-}}" \
        "Files Installed: ${successful_files}" \
        "Total Size: ${total_size_kb} KB" \
        "Files Skipped: ${skipped_files}" \
        "Location: ${workspace_root}"

    # Always end with a single trailing blank line so the prompt does not run into output.
    show_source_branch_welcome
}

# Function to clean AI infrastructure files with empty directory cleanup
clean_infrastructure() {
    local workspace_root="$1"
    local current_branch="$2"
    local branch_type="$3"

    # CRITICAL: Clean operations are FORBIDDEN on source branches for safety
    # Validate operation is allowed on current branch BEFORE showing section header
    if ! validate_operation_allowed "${workspace_root}" "cleanup" "${current_branch}" "${branch_type}"; then
        return 1
    fi

    # Show section header for cleanup operation
    write_section "Clean Workspace"
    if [[ -z "${workspace_root}" ]]; then
        write_error_message "Workspace root directory not specified"
        return 1
    fi

    # Get files from manifest
    local manifest_file="${INSTALLER_DIR:-${HOME}/.terraform-azurerm-ai-installer}/file-manifest.config"
    local cleanup_files=() file payload_paths retired
    payload_paths=$(get_installer_managed_payload_paths "${manifest_file}") || return 1
    validate_nested_paths "${workspace_root}" "${payload_paths}" || return 1
    retired=$(get_retired_files "${workspace_root}" "${manifest_file}") || return 1
    while IFS= read -r file; do
        [[ -n "${file}" ]] || continue
        cleanup_files+=("${file}")
    done <<< "${payload_paths}"$'\n'"${retired}"

    if [[ ${#cleanup_files[@]} -eq 0 ]]; then
        write_error_message "No files found in manifest to clean"
        return 1
    fi
    local files_to_remove=()
    local existing_files=()
    local directories_to_check=()
    local existing_directories=()

    # Directories that should NEVER be removed (important repository infrastructure)
    local protected_directories=(
        ".github"  # Main GitHub directory contains workflows, issue templates, etc.
        ".vscode"  # VS Code workspace settings and configurations
        "internal" # Core provider code
        "vendor"   # Go dependencies
        "scripts"  # Build and maintenance scripts
        "website"  # Documentation
        "examples" # Example configurations
        "helpers"  # Helper utilities
    )

    # AI directories that are safe to clean up (matches PowerShell version)
    local ai_directories=(
        ".github/contracts"
        ".github/companions"
        ".github/companions/documentation"
        ".github/rules"
        ".github/instructions"
        ".github/prompts"
        ".github/skills"
    )

    # Prepare file and directory lists
    for file in "${cleanup_files[@]}"; do
        local full_path="${workspace_root}/${file}"
        files_to_remove+=("${full_path}")

        # Track existing files for progress calculation
        if [[ -e "${full_path}" ]]; then
            existing_files+=("${file}")
        fi

        # Add parent directory to list for empty directory cleanup
        local parent_dir="$(dirname "${full_path}")"
        if [[ "${parent_dir}" != "${workspace_root}" ]]; then
            # Only allow cleanup of specific AI infrastructure directories
            # This prevents accidental removal of important repository directories
            local relative_dir="${parent_dir#${workspace_root}/}"
            local allowed_for_cleanup=false

            # Check if directory is in our safe AI directories list
            for ai_dir in "${ai_directories[@]}"; do
                if [[ "${relative_dir}" == "${ai_dir}" ]] || [[ "${relative_dir}" == "${ai_dir}/"* ]]; then
                    allowed_for_cleanup=true
                    break
                fi
            done

            if [[ "${allowed_for_cleanup}" == "true" ]]; then
                directories_to_check+=("${parent_dir}")
            fi
        fi
    done

    # Also include the base AI directories (e.g. `.github/skills`) so they can be removed
    # after child directories are deleted and they become empty.
    for ai_dir in "${ai_directories[@]}"; do
        local ai_dir_full_path="${workspace_root}/${ai_dir}"

        local ai_dir_needed=false
        for file in "${cleanup_files[@]}"; do
            if [[ "${file}" == "${ai_dir}/"* ]]; then
                ai_dir_needed=true
                break
            fi
        done

        if [[ "${ai_dir_needed}" == "true" ]] && [[ -d "${ai_dir_full_path}" ]]; then
            directories_to_check+=("${ai_dir_full_path}")
        fi
    done

    # Check for existing directories
    for dir in "${directories_to_check[@]}"; do
        if [[ -d "${dir}" ]]; then
            existing_directories+=("${dir}")
        fi
    done

    # Remove duplicates and sort by depth (deepest first)
    local sorted_dirs
    sorted_dirs=$(printf '%s\n' ${existing_directories[@]+"${existing_directories[@]}"} | sort -u | awk -F'/' 'NF {print NF":"$0}' | sort -t: -k1,1nr -k2,2 | cut -d: -f2-)
    existing_directories=()
    while IFS= read -r dir; do
        [[ -z "${dir}" ]] || existing_directories+=("${dir}")
    done <<< "${sorted_dirs}"

    # If nothing exists, show clean message and exit early (match PowerShell behavior)
    if [[ ${#existing_files[@]} -eq 0 ]] && [[ ${#existing_directories[@]} -eq 0 ]]; then
        write_green " No AI infrastructure files found to remove."
        write_green " Workspace is already clean!"

        # Show detailed cleanup summary using the sophisticated show_operation_summary function
        # for "already clean" scenario - follows PowerShell master order
        show_operation_summary "Cleanup" "true" \
            "Branch Type: ${branch_type}" \
            "Target Branch: ${current_branch}" \
            "Operation Type: Live cleanup" \
            "Files Removed: 0" \
            "Directories Cleaned: 0" \
            "Location: ${workspace_root}"

        show_source_branch_welcome

        return 0
    fi

    # Show scanning message
    write_cyan "Scanning for AI infrastructure files..."
    write_yellow "Found ${#existing_files[@]} AI files and ${#existing_directories[@]} directories to remove."

    # Calculate maximum filename length for aligned output
    local max_name_length=0
    for file in "${existing_files[@]}"; do
        local filename=$(basename "${file}")
        local length=${#filename}
        if [[ $length -gt $max_name_length ]]; then
            max_name_length=$length
        fi
    done

    # Also check directory names for padding
    for dir in "${existing_directories[@]}"; do
        local dirname=$(basename "${dir}")
        local length=${#dirname}
        if [[ $length -gt $max_name_length ]]; then
            max_name_length=$length
        fi
    done

    # Display header
    write_section "Removing AI Infrastructure Files"

    # Calculate total work for progress - add safety check
    local total_work=$((${#existing_files[@]} + ${#existing_directories[@]}))
    local work_completed=0

    # Remove files (only process existing ones)
    for file in "${existing_files[@]}"; do
        # Increment work completed
        work_completed=$((work_completed + 1))

        # Safe arithmetic with explicit error handling
        local percent_complete=0
        if [[ $total_work -gt 0 ]]; then
            percent_complete=$(( (work_completed * 100) / total_work ))
        fi

        # Extract just the filename for cleaner display
        local filename=$(basename "${file}")
        local full_path="${workspace_root}/${file}"

        # Calculate padding for filename alignment (same as PowerShell)
        local filename_padding=""
        local padding_needed=$((max_name_length - ${#filename}))
        if [[ $padding_needed -gt 0 ]]; then
            filename_padding=$(printf "%*s" $padding_needed "")
        fi

        # Dynamic padding for progress percentage alignment (matches PowerShell)
        local progress_padding=""
        if [[ $percent_complete -lt 10 ]]; then
            progress_padding="  "  # 1-digit: 2 spaces
        elif [[ $percent_complete -lt 100 ]]; then
            progress_padding=" "   # 2-digit: 1 space
        else
            progress_padding=""    # 3-digit: 0 spaces
        fi

        # Display removal operation using exact PowerShell format
        printf "  ${CYAN}Removing File      ${GREEN}[%s%%%s]${CYAN}: ${NC}%s%s " "${percent_complete}" "${progress_padding}" "${filename}" "${filename_padding}"

        if rm -f -- "${full_path}"; then
            echo -e "${GREEN}[OK]${NC}"
        else
            echo -e "${RED}[FAILED]${NC}"
            return 1
        fi
    done

    # Process directories (already depth-sorted)
    for dir in "${existing_directories[@]}"; do
        # Always increment work_completed for progress tracking (whether we remove or skip)
        work_completed=$((work_completed + 1))

        # Safe arithmetic with explicit error handling
        local percent_complete=0
        if [[ $total_work -gt 0 ]]; then
            percent_complete=$(( (work_completed * 100) / total_work ))
        fi

        local dirname=$(basename "${dir}")

        # Calculate padding for directory name alignment (same as files)
        local dirname_padding=""
        local padding_needed=$((max_name_length - ${#dirname}))
        if [[ $padding_needed -gt 0 ]]; then
            dirname_padding=$(printf "%*s" $padding_needed "")
        fi

        # Dynamic padding for progress percentage alignment (matches PowerShell)
        local progress_padding=""
        if [[ $percent_complete -lt 10 ]]; then
            progress_padding="  "  # 1-digit: 2 spaces
        elif [[ $percent_complete -lt 100 ]]; then
            progress_padding=" "   # 2-digit: 1 space
        else
            progress_padding=""    # 3-digit: 0 spaces
        fi

        # Display directory removal using exact PowerShell format
        printf "  ${CYAN}Removing Directory ${GREEN}[%s%%%s]${CYAN}: ${NC}%s%s " "${percent_complete}" "${progress_padding}" "${dirname}" "${dirname_padding}"

        # Only actually try to remove if directory exists and is empty
        if [[ -d "${dir}" ]] && [[ -z "$(ls -A "${dir}" 2>/dev/null)" ]]; then
            if rmdir "${dir}" 2>/dev/null; then
                echo -e "${GREEN}[OK]${NC}"
            else
                echo -e "${YELLOW}[NOT EMPTY]${NC}"
            fi
        else
            # Directory doesn't exist or isn't empty - show as skipped
            echo -e "${YELLOW}[SKIPPED]${NC}"
        fi
    done

    # Count actual removed items for summary
    local files_removed=${#existing_files[@]}
    local dirs_removed=${#existing_directories[@]}

    # Determine success status
    local success_status="true"  # Cleanup operations are considered successful unless there was an error

    # Show detailed cleanup summary using the sophisticated show_operation_summary function
    # follows PowerShell master order
    branch_type=$(echo "${branch_type}" | tr -d '\r\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')

    show_operation_summary "Cleanup" "${success_status}" \
        "Branch Type: ${branch_type}" \
        "Target Branch: ${current_branch}" \
        "Operation Type: Live cleanup" \
        "Files Removed: ${files_removed}" \
        "Directories Cleaned: ${dirs_removed}" \
        "Location: ${workspace_root}"

    show_source_branch_welcome

    # Disable error tracing
    set +e
    set +x
}

# Note: Function exports moved to end of script

validate_bootstrap_prerequisites() {
    local current_dir="$1"
    local user_profile="$2"
    local current_branch="$3"
    local branch_type="$4"

    if [[ -n "${user_profile}" ]] && [[ "${current_dir}" == "${user_profile}"* ]]; then
        show_bootstrap_location_error "${current_dir}" "${user_profile}"
        return 1
    fi

    return 0
}

# Function to perform bootstrap operation (copy installer files to user profile)
bootstrap_files_to_profile() {
    local current_dir="$1"
    local user_profile="$2"
    local manifest_file="$3"
    local current_branch="$4"
    local branch_type="$5"
    local script_dir="$6"

    # Validate bootstrap prerequisites before proceeding
    if ! validate_bootstrap_prerequisites "${current_dir}" "${user_profile}" "${current_branch}" "${branch_type}"; then
        return 1
    fi

    # Get bootstrap files from configuration
    local bootstrap_files_list
    bootstrap_files_list=$(get_manifest_files "INSTALLER_FILES_BOOTSTRAP" "${manifest_file}")

    if [[ -z "${bootstrap_files_list}" ]]; then
        write_error_message "No bootstrap files found in manifest: ${manifest_file}"
        write_plain "Expected section: [INSTALLER_FILES_BOOTSTRAP]"
        return 1
    fi

    # Convert to array
    local -a bootstrap_files
    while IFS= read -r line; do
        if [[ -n "${line}" ]]; then
            bootstrap_files+=("${line}")
        fi
    done <<< "${bootstrap_files_list}"

    # Count files for progress
    local total_files=${#bootstrap_files[@]}
    echo -e "${CYAN}Copying installer files from current repository...${NC}"
    echo ""

    # Calculate max filename length for formatting
    local -a bootstrap_filenames
    for file in "${bootstrap_files[@]}"; do
        bootstrap_filenames+=("$(basename "${file}")")
    done
    local max_length
    max_length=$(calculate_max_filename_length "${bootstrap_filenames[@]}")

    # Statistics tracking
    local files_copied=0
    local files_failed=0
    local total_size=0

    # Copy each file according to configuration
    for file_path in "${bootstrap_files[@]}"; do
        # Remove installer/ prefix to get relative path within installer directory
        local relative_path="${file_path#installer/}"
        # For this repository, script_dir is already the installer directory
        local source_path="${script_dir}/${relative_path}"
        local filename=$(basename "${relative_path}")

        # Determine target path based on file type and maintain directory structure
        local target_path
        if [[ "${filename}" == *.psm1 ]]; then
            # PowerShell modules go in modules/powershell/ subdirectory
            mkdir -p "${user_profile}/modules/powershell"
            target_path="${user_profile}/modules/powershell/${filename}"
        elif [[ "${filename}" == *.sh ]] && [[ "${relative_path}" == modules/bash/* ]]; then
            # Bash modules go in modules/bash/ subdirectory
            mkdir -p "${user_profile}/modules/bash"
            target_path="${user_profile}/modules/bash/${filename}"
        else
            # Main files (config, scripts) go directly in target directory
            target_path="${user_profile}/${filename}"
        fi

        if copy_file "${source_path}" "${target_path}" "${filename}" "${max_length}"; then
            files_copied=$((files_copied + 1))
            # Calculate file size
            if [[ -f "${target_path}" ]]; then
                local file_size
                file_size=$(get_file_size "${target_path}")
                total_size=$((total_size + file_size))
            fi
        else
            files_failed=$((files_failed + 1))
        fi
    done

    # Stage the offline payload (aii/) so the bootstrapped installer is fully self-contained.
    echo ""
    write_cyan "Staging offline payload (aii/) from current repository..."

    local payload_root="${user_profile}/aii"
    mkdir -p "${payload_root}"

    local payload_files_list
    payload_files_list=$(get_installer_managed_payload_paths "${manifest_file}") || return 1

    local payload_copied=0
    local payload_failed=0
    local payload_size=0

    while IFS= read -r relpath; do
        [[ -z "${relpath}" ]] && continue

        local source_file="${current_dir}/${relpath}"
        local dest_file="${payload_root}/${relpath}"

        if [[ ! -f "${source_file}" ]]; then
            payload_failed=$((payload_failed + 1))
            continue
        fi

        mkdir -p "$(dirname "${dest_file}")"
        if cp -f "${source_file}" "${dest_file}"; then
            payload_copied=$((payload_copied + 1))
            local file_size
            file_size=$(get_file_size "${dest_file}")
            payload_size=$((payload_size + file_size))
        else
            payload_failed=$((payload_failed + 1))
        fi
    done <<< "${payload_files_list}"

    total_size=$((total_size + payload_size))
    BOOTSTRAP_STATS_PAYLOAD_FILES_COPIED=${payload_copied}
    BOOTSTRAP_STATS_PAYLOAD_FILES_FAILED=${payload_failed}

    # Stamp a dev version into the bootstrapped installer directory
    # so contributors can distinguish bootstrapped builds from releases.
    local bootstrap_version="dev"
    if command -v git >/dev/null 2>&1; then
        local sha
        sha=$(git -C "${current_dir}" rev-parse --short HEAD 2>/dev/null | tr -d '\r\n')
        if [[ -n "${sha}" ]]; then
            bootstrap_version="dev-${sha}"
        fi
        if [[ -n "$(git -C "${current_dir}" status --porcelain 2>/dev/null)" ]]; then
            bootstrap_version="${bootstrap_version}-dirty"
        fi
    fi
    echo "${bootstrap_version}" > "${user_profile}/VERSION"

    if ! write_installer_checksum "${user_profile}" "${sha:-}"; then
        write_error_message "Failed to generate installer checksum"
        return 1
    fi

    # Make installer script executable
    chmod +x "${user_profile}/install-copilot-setup.sh"

    # Validate critical files were copied
    local critical_files=(
        "${user_profile}/install-copilot-setup.sh"
        "${user_profile}/file-manifest.config"
    )

    local validation_failed=false
    for critical_file in "${critical_files[@]}"; do
        if [[ ! -f "${critical_file}" ]]; then
            write_error_message "Critical file missing: ${critical_file}"
            validation_failed=true
        fi
    done

    if [[ "${validation_failed}" == "true" ]]; then
        write_error_message "Bootstrap validation failed - critical files missing"
        return 1
    fi

    # Return statistics via global variables
    BOOTSTRAP_STATS_FILES_COPIED=${files_copied}
    BOOTSTRAP_STATS_FILES_FAILED=${files_failed}
    BOOTSTRAP_STATS_TOTAL_SIZE=${total_size}

    return $([[ ${files_failed} -eq 0 ]] && echo 0 || echo 1)
}

# ==============================================================================
# FUNCTION EXPORTS - PowerShell-like pattern (all exports at end)
# ==============================================================================

# Export all functions for use in other scripts
export -f validate_operation_allowed
export -f get_file_size get_directory_size create_directory_structure
export -f remove_path backup_file verify_file make_executable
export -f validate_nested_paths get_retired_files remove_deprecated_files install_infrastructure clean_infrastructure bootstrap_files_to_profile
