"""Fetch only the pinned upstream sources and asset packs needed by this lab."""

import argparse
import hashlib
import json
import subprocess
import tarfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE / "workspace"
REPOS = {
    "robocasa": ("robocasa/robocasa", "8471065f52d088a0070d310c0d6ed599d099089e"),
    "robosuite": (
        "ARISE-Initiative/robosuite",
        "5ce6643f3092639d08f7b0f90ed1c6a84f50552c",
    ),
}
DEMO = "pretrain/atomic/PickPlaceCounterToCabinet/20250819/lerobot.tar"


def checkout(name, repo, revision):
    dest = ROOT / name
    dest.mkdir(exist_ok=True)

    def git(*args):
        subprocess.run(["git", *args], cwd=dest, check=True)

    if not (dest / ".git").exists():
        if any(dest.iterdir()):
            raise RuntimeError(f"Expected empty directory at {dest}")
        git("init", "-q")
        git("remote", "add", "origin", f"https://github.com/{repo}.git")
    head = subprocess.run(
        ["git", "rev-parse", "--verify", "-q", "HEAD"],
        cwd=dest,
        text=True,
        capture_output=True,
    )
    if head.returncode:
        git("fetch", "--depth=1", "origin", revision)
        git("checkout", "--detach", "FETCH_HEAD")
    elif head.stdout.strip() != revision:
        raise RuntimeError(
            f"Unexpected revision at {dest}. Move this directory aside and retry."
        )


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archives", type=Path, default=ROOT / "archives")
    parser.add_argument(
        "--verify-only", action="store_true", help="only verify existing downloads"
    )
    args = parser.parse_args()
    entries = [
        line.split()
        for line in (HERE / "sha256.txt").read_text().splitlines()
        if line.strip()
    ]
    if not args.verify_only:
        ROOT.mkdir(exist_ok=True)
        args.archives.mkdir(exist_ok=True, parents=True)
        for repo, (url, revision) in REPOS.items():
            checkout(repo, url, revision)
        assets = ROOT / "robocasa/robocasa/models/assets"
        box = assets / "box_links"
        links = json.loads((box / "box_links_assets.json").read_text())
        links["demo"] = json.loads((box / "box_links_ds.json").read_text())[DEMO]

    for expected, filename in entries:
        path = args.archives / filename
        key = path.stem
        if args.verify_only:
            if digest(path) != expected:
                raise RuntimeError(f"Checksum mismatch: {path}")
            print("Verified", key)
            continue
        target = ROOT if key == "demo" else assets
        if key in ("objects_lightwheel", "objaverse"):
            target = target / "objects"
        marker = target / f".{key}.ready"
        if marker.exists() and marker.read_text() == expected:
            print("Already extracted", key)
            continue
        if not path.exists():
            url = links[key].replace("/s/", "/shared/static/") + (
                ".tar" if key == "demo" else ".zip"
            )
            print("Downloading", url, flush=True)
            part = path.with_suffix(".part")
            subprocess.run(
                [
                    "curl",
                    "--fail",
                    "--location",
                    "--retry",
                    "3",
                    "--progress-bar",
                    "--output",
                    str(part),
                    url,
                ],
                check=True,
            )
            if digest(part) != expected:
                raise RuntimeError(
                    f"Checksum mismatch for {part}. Check upstream asset version."
                )
            part.replace(path)
        elif digest(path) != expected:
            raise RuntimeError(f"Checksum mismatch. Move {path} aside before retrying.")
        print("Extracting", key, flush=True)
        if key == "demo":
            with tarfile.open(path) as archive:
                archive.extractall(target, filter="data")
        else:
            with zipfile.ZipFile(path) as archive:
                archive.extractall(target)
        marker.write_text(expected)
    if not args.verify_only:
        print("Ready. Next run: python lab.py check")


if __name__ == "__main__":
    main()
