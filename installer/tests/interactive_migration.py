"""Exercise the installed CLI against an isolated, uncommitted provider fixture."""

import argparse
import os
from pathlib import Path
import shutil
import stat
import subprocess
import uuid


ROOT = Path(__file__).resolve().parents[2]
COMMANDS = ("code-review-committed-changes", "code-review-local-changes",
            "code-review-docs", "draft-pr-description")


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
        result = subprocess.run(args, cwd=cwd, env=env, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, text=True, errors="replace")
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
    skills = [f".github/skills/{name}/SKILL.md" for name in COMMANDS]
    retired = [f".github/prompts/{name}.prompt.md" for name in COMMANDS]
    contract = ".github/instructions/documentation-compliance-contract.instructions.md"
    old_contract = ".github/instructions/docs-compliance-contract.instructions.md"
    assert not sections.get("PROMPT_FILES")
    assert set(retired) == set(sections["RETIRED_PROMPT_FILES"])
    assert old_contract in sections["RETIRED_INSTRUCTION_FILES"]
    assert contract in sections["INSTRUCTION_FILES"] and old_contract not in sections["INSTRUCTION_FILES"]
    retired.append(old_contract)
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
        for path in [*skills, contract]:
            assert (target / path).read_bytes() == (ROOT / path).read_bytes(), path

    run(invoke)
    assert not (target / ".github/prompts").exists()
    assert not (target / old_contract).exists()
    check_installed()
    (target / skills[0]).unlink()
    missing = run([*invoke, "-verify"], success=False)
    assert f"{COMMANDS[0]}/SKILL.md" in missing, missing

    for path in skills[1:]:
        (target / path).unlink()
    prompts = target / ".github/prompts"
    personal = [prompts / "custom.prompt.md", prompts / "personal" / Path(retired[0]).name,
                target / ".github/skills/personal/SKILL.md",
                target / ".github/instructions/local.instructions.md"]
    for path in personal:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"keep this custom file\n")

    def install_retired_files():
        for path in retired:
            (target / path).write_bytes(b"previously installed\n")

    install_retired_files()
    run([*invoke, "-clean"])
    assert all(not (target / path).exists() for path in retired), "clean left retired files"
    assert all(path.read_bytes() == b"keep this custom file\n" for path in personal)

    # A failed copy must leave the previous commands and contract in place for retry.
    install_retired_files()
    blocked = target / skills[0]
    blocked.mkdir(parents=True)
    run(invoke, success=False)
    assert all((target / path).is_file() for path in retired)
    blocked.rmdir()

    if shell == "pwsh":
        custom = personal[0].relative_to(target).as_posix()
        run(["git", "add", "--", skills[1], custom], cwd=target)
    installed = run(invoke)
    if shell == "pwsh":
        assert f"    - {skills[1]} [A]" in installed and custom not in installed, installed
    check_installed()
    assert all(not (target / path).exists() for path in retired)
    assert all(path.read_bytes() == b"keep this custom file\n" for path in personal)
    run([*invoke, "-clean"])
    assert all(not (target / path).exists() for path in [*skills, contract, *retired])
    assert all(path.read_bytes() == b"keep this custom file\n" for path in personal)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("shell", choices=("pwsh", "bash"))
    shell_name = parser.parse_args().shell
    fixture_path = ROOT / (".installer-fixture-" + uuid.uuid4().hex)
    fixture_path.mkdir(exist_ok=False)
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
