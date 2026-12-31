"""Exercise the installed CLI against an isolated, uncommitted provider fixture."""

import argparse
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[2]
RENAMED_COMMANDS = ("code-review-committed-changes", "code-review-local-changes",
                    "code-review-docs", "draft-pr-description")
RENAMED_SPECIALISTS = ("resource-implementation", "acceptance-testing", "docs-writer", "custom-poller-migration")
COMPANIONS = [f".github/companions/documentation/{name}.md" for name in (
    "shared/evidence-review", "shared/prose-format", "shared/notes", "shared/dependencies",
    "resource", "lookup", "list", "ephemeral", "fields", "behavior", "secrets", "import",
    "timeouts", "upgrades", "functions",
)]
OLD_GUIDES = [f".github/instructions/{name}-guidelines.instructions.md" for name in (
    "documentation", "documentation-shared", "function-documentation",
)]
# Only the original relocated guides have legacy instruction files to remove.
RELOCATED_GUIDES = (
    "api-evolution-patterns", "azure-patterns", "code-clarity-enforcement", "error-patterns",
    "implementation-guide", "migration-guide", "performance-optimization", "provider-guidelines",
    "schema-patterns", "security-compliance", "troubleshooting-decision-trees",
    "provider-changelog", "resource-migration", "testing-guidelines",
)


def exercise(shell, fixture):
    home = fixture / "home"
    bundle = home / ".terraform-azurerm-ai-installer"
    target = fixture / "target workspace"
    scratch = fixture / "scratch"
    scratch.mkdir()
    bundle.mkdir(parents=True)
    target.mkdir()
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env.update(HOME=str(home), USERPROFILE=str(home), TMPDIR=str(scratch),
               TMP=str(scratch), TEMP=str(scratch), GIT_CONFIG_NOSYSTEM="1",
               XDG_CONFIG_HOME=str(home / "config"), XDG_CACHE_HOME=str(home / "cache"),
               POWERSHELL_TELEMETRY_OPTOUT="1")

    def run(args, *, success=True, cwd=fixture):
        agents = target / "AGENTS.md"
        before = agents.read_bytes() if agents.exists() else None
        result = subprocess.run(args, cwd=cwd, env=env, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, text=True, errors="replace")
        assert (agents.read_bytes() if agents.exists() else None) == before, args
        if (result.returncode == 0) != success:
            raise RuntimeError(f"{args} returned {result.returncode}:\n{result.stdout}")
        return result.stdout

    source = ROOT / "installer"
    manifest = source / "file-manifest.config"
    sections = {}
    for line in map(str.strip, manifest.read_text(encoding="utf-8").splitlines()):
        if not line or line.startswith("#"):
            continue
        if line.startswith("["):
            files = sections.setdefault(line.strip("[]"), [])
        else:
            files.append(line)
    commands = [f".github/skills/aztf-{name}/SKILL.md" for name in (*RENAMED_COMMANDS, "migrate")]
    specialists = (*RENAMED_SPECIALISTS, "function-docs-writer", "unit-testing", "provider-changelog")
    skills = commands + [f".github/skills/{name}/SKILL.md" for name in specialists]
    old_skills = [f".github/skills/{name}/SKILL.md" for name in RENAMED_COMMANDS]
    old_skills.extend(f".github/skills/aztf-{name}/SKILL.md" for name in RENAMED_SPECIALISTS)
    retired = [f".github/prompts/{name}.prompt.md" for name in RENAMED_COMMANDS]
    contract = ".github/contracts/documentation.md"
    contracts = [p for p in sections["INSTRUCTION_FILES"] if p.startswith(".github/contracts/")]
    guides = [p for p in sections["INSTRUCTION_FILES"] if p.startswith(".github/companions/")
              and not p.startswith(".github/companions/documentation/")]
    moved = [f".github/instructions/{Path(p).stem}-compliance-contract.instructions.md" for p in contracts]
    assert set(RELOCATED_GUIDES) <= {Path(p).stem for p in guides}
    assert ".github/companions/pr-description/pr-description.md" in guides
    moved.extend(f".github/instructions/{name}.instructions.md" for name in RELOCATED_GUIDES)
    assert set(moved) <= set(sections["RETIRED_INSTRUCTION_FILES"])
    assert not set(moved).intersection(sections["INSTRUCTION_FILES"])
    changelog_router = ".github/instructions/ai-skill-routing-provider-changelog.instructions.md"
    old_contract = ".github/instructions/docs-compliance-contract.instructions.md"
    companions = [path for path in sections["INSTRUCTION_FILES"]
                  if path.startswith(".github/companions/documentation/")]
    assert sorted(companions) == sorted(COMPANIONS)
    rules = [path for path in sections["INSTRUCTION_FILES"] if path.startswith(".github/rules/documentation/")]
    assert rules and sorted(rules) == sorted(path.relative_to(ROOT).as_posix()
                                             for path in (ROOT / ".github/rules/documentation").glob("*.md"))
    assert set(OLD_GUIDES) <= set(sections["RETIRED_INSTRUCTION_FILES"])
    assert not set(OLD_GUIDES).intersection(sections["INSTRUCTION_FILES"])
    assert not sections.get("PROMPT_FILES")
    assert set(retired) == set(sections["RETIRED_PROMPT_FILES"])
    assert old_contract in sections["RETIRED_INSTRUCTION_FILES"]
    assert contract in sections["INSTRUCTION_FILES"] and old_contract not in sections["INSTRUCTION_FILES"]
    assert set(old_skills) == set(sections["RETIRED_SKILL_FILES"])
    retired.extend([old_contract, *old_skills, *OLD_GUIDES, *moved])
    assert set(skills) <= set(sections["SKILL_FILES"])

    shutil.copyfile(manifest, bundle / manifest.name)
    shutil.copytree(source / "modules", bundle / "modules")
    for section in ("MAIN_FILES", "INSTRUCTION_FILES", "PROMPT_FILES", "SKILL_FILES", "UNIVERSAL_FILES"):
        for path in sections.get(section, []):
            dest = bundle / "aii" / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / path, dest)

    if shell == "pwsh":
        entry = "install-copilot-setup.ps1"
        invoke = ["pwsh", "-NoProfile", "-NonInteractive", "-File", str(bundle / entry),
                  "-RepoDirectory", str(target)]
        checksum = ["pwsh", "-NoProfile", "-NonInteractive", "-Command",
                    "Import-Module ./modules/powershell/ValidationEngine.psm1; "
                    "if (-not (Write-InstallerChecksum -InstallerRoot (Get-Location).Path).Valid) { exit 1 }"]
    else:
        entry = "install-copilot-setup.sh"
        invoke = ["bash", str(bundle / entry), "-repo-directory", str(target)]
        checksum = ["bash", "-ec", 'source ./modules/bash/validationengine.sh; write_installer_checksum "$PWD"']
    shutil.copyfile(source / entry, bundle / entry)
    run(checksum, cwd=bundle)
    run(["git", "init", "--quiet", str(target)])
    run(["git", "-C", str(target), "symbolic-ref", "HEAD", "refs/heads/fixture"])
    run(["git", "-C", str(target), "remote", "add", "origin", "."])
    (target / "internal/services").mkdir(parents=True)
    (target / "internal/provider").mkdir()
    (target / "internal/provider/provider.go").touch()
    (target / "main.go").touch()
    (target / "go.mod").write_text("module github.com/hashicorp/terraform-provider-azurerm\n")

    def check_installed():
        run([*invoke, "-verify"])
        for path in [*skills, *sections["INSTRUCTION_FILES"]]:
            assert (target / path).read_bytes() == (ROOT / path).read_bytes(), path
        assert all(not (target / path).exists() for path in retired)
        for path in sections["SKILL_FILES"]:
            header = (target / path).read_text(encoding="utf-8").split("---", 2)[1].splitlines()
            name = Path(path).parent.name
            assert f"name: {name}" in header, path
            assert ("user-invocable: false" in header) == (path not in commands), path
            assert ("disable-model-invocation: true" in header) == (path in commands), path

    run(invoke)
    assert not (target / ".github/prompts").exists()
    assert not (target / old_contract).exists()
    check_installed()
    (target / skills[0]).unlink()
    (target / changelog_router).unlink()
    (target / contract).unlink()
    (target / COMPANIONS[0]).unlink()
    (target / rules[0]).unlink()
    missing = run([*invoke, "-verify"], success=False)
    assert commands[0] in missing, missing
    assert Path(changelog_router).name in missing, missing
    assert Path(contract).name in missing, missing
    assert Path(COMPANIONS[0]).name in missing, missing
    assert Path(rules[0]).name in missing, missing

    for path in skills[1:]:
        (target / path).unlink()
    prompts = target / ".github/prompts"
    personal = [prompts / "custom.prompt.md", prompts / "personal" / Path(retired[0]).name,
                (target / old_skills[0]).with_name(".notes"),
                target / ".github/skills/personal/SKILL.md",
                target / ".github/contracts/personal.md",
                target / ".github/companions/implementation/personal.md",
                target / ".github/companions/documentation/shared/personal.md",
                target / ".github/companions/other/resource.md",
                target / ".github/rules/documentation/personal.md",
                target / ".github/instructions/local.instructions.md"]
    for path in personal:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"keep this custom file\n")

    def install_retired_files():
        for path in retired:
            (target / path).parent.mkdir(parents=True, exist_ok=True)
            (target / path).write_bytes(b"previously installed\n")

    install_retired_files()
    run(invoke)
    check_installed()
    install_retired_files()
    run([*invoke, "-clean"])
    assert all(not (target / path).exists() for path in retired), "clean left retired files"
    assert all(path.read_bytes() == b"keep this custom file\n" for path in personal)

    # A failed copy must leave all previous files in place for retry.
    (target / "AGENTS.md").write_bytes(b"provider-owned\r\n")
    install_retired_files()
    blocked = target / COMPANIONS[0]
    blocked.mkdir(parents=True)
    run(invoke, success=False)
    assert all((target / path).is_file() for path in retired)
    blocked.rmdir()

    if shell == "pwsh":
        custom = personal[0].relative_to(target).as_posix()
        run(["git", "add", "--", skills[1], custom], cwd=target)
    installed = run(invoke)
    assert not (target / old_skills[1]).parent.exists()
    if shell == "pwsh":
        assert f"    - {skills[1]} [A]" in installed and custom not in installed, installed
    check_installed()
    assert all(path.read_bytes() == b"keep this custom file\n" for path in personal)
    run(invoke)
    check_installed()
    if os.name != "nt":
        linked = (target / old_skills[1]).parent
        outside = fixture / "outside"
        outside.mkdir()
        (outside / "SKILL.md").write_bytes(b"never touch\n")
        linked.symlink_to(outside, target_is_directory=True)
        for operation in (invoke, [*invoke, "-clean"]):
            assert "linked path" in run(operation, success=False)
            assert (outside / "SKILL.md").read_bytes() == b"never touch\n"
        linked.unlink()
        linked.mkdir()
        (linked / "SKILL.md").symlink_to(outside / "SKILL.md")
        assert "linked path" in run(invoke, success=False)
        (linked / "SKILL.md").unlink()
        for path in (contract, guides[0], COMPANIONS[0], rules[0]):
            linked_file = target / path
            linked_file.unlink()
            linked_file.symlink_to(target / "AGENTS.md")
            for operation in (invoke, [*invoke, "-clean"]):
                assert "linked path" in run(operation, success=False)
            linked_file.unlink()
            shutil.copyfile(ROOT / path, linked_file)
    run([*invoke, "-clean"])
    assert all(not (target / path).exists() for path in [*skills, *retired, *sections["INSTRUCTION_FILES"]])
    assert (target / "AGENTS.md").read_bytes() == b"provider-owned\r\n"
    assert all(path.read_bytes() == b"keep this custom file\n" for path in personal)
    config = manifest.read_text(encoding="utf-8")
    for invalid in (skills[0], ".github/skills/../SKILL.md", ".github/skills/demo/other.md"):
        (bundle / manifest.name).write_text(config.replace(old_skills[0], invalid), encoding="utf-8")
        run(checksum, cwd=bundle)
        assert "Invalid path in RETIRED_SKILL_FILES" in run([*invoke, "-clean"], success=False)
    for invalid in (COMPANIONS[0], ".github/companions/documentation/shared/personal.md",
                    ".github/companions/other/resource.md", ".github/companions/documentation/../AGENTS.md"):
        (bundle / manifest.name).write_text(config.replace(old_contract, invalid), encoding="utf-8")
        run(checksum, cwd=bundle)
        assert "Invalid path in RETIRED_INSTRUCTION_FILES" in run([*invoke, "-clean"], success=False)

    # Simulate a later version retiring the exact paths, including nested files.
    shutil.copyfile(manifest, bundle / manifest.name)
    run(checksum, cwd=bundle)
    run(invoke)
    for path in COMPANIONS:
        config = config.replace(path + "\n", "")
    config = config.replace(old_contract, "\n".join(COMPANIONS))
    (bundle / manifest.name).write_text(config, encoding="utf-8")
    run(checksum, cwd=bundle)
    if os.name != "nt":
        shared = (target / COMPANIONS[0]).parent
        shared.rename(outside / "shared")
        shared.symlink_to(outside / "shared", target_is_directory=True)
        assert "linked path" in run([*invoke, "-clean"], success=False)
        assert (target / COMPANIONS[0]).is_file()
        shared.unlink()
        (outside / "shared").rename(shared)
    run(invoke)
    assert all(not (target / path).exists() for path in COMPANIONS)
    run([*invoke, "-clean"])
    assert all(path.read_bytes() == b"keep this custom file\n" for path in personal)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("shell", choices=("pwsh", "bash"))
    shell_name = parser.parse_args().shell
    fixture_path = Path(tempfile.mkdtemp(prefix="aztf-installer-"))
    try:
        exercise(shell_name, fixture_path)
    finally:
        if os.name == "nt":
            # Git marks staged objects read-only on Windows.
            for obj in (fixture_path / "target workspace/.git/objects").glob("*/*"):
                if obj.is_file():
                    obj.chmod(stat.S_IWRITE)
        shutil.rmtree(fixture_path)
    print(f"PASS ({shell_name}): fresh install, verification, upgrade, and clean")
