#!/usr/bin/env python3
import fcntl
import hashlib
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path
from urllib.parse import quote

REPOSITORY = "https://github.com/dzackgarza/dzackgarza-site-v2026.git"
RELEASES = Path("/var/www/site-releases")
PROBES = (
    "assets/site-revision.txt",
    "_collections/notes.json",
    "_collections/talks.json",
    "about/index.html",
    "courses/2022/Spring/2250/index.html",
    "undergrad_advice/index.html",
    "assets/conferences/UCSD-Algebraic-Geometry-Conference-2019.html",
    "rawnotes/Class_Notes/2021/Fall/Schemes/Schemes.html",
    "rawnotes/WriteNotes/1113/ClassCalendar.html",
    "rawnotes/WriteNotes/1113/ClassCalendar_page001.svg",
    "assets/pdfs/HartshorneMegadoc.pdf",
    "assets/tex/HartshorneMegadoc.tex",
    "assets/tex/HartshorneMegadoc-source.zip",
)


def activate(current, target):
    link = RELEASES / ".next"
    link.unlink(missing_ok=True)
    link.symlink_to(target)
    link.replace(current)


def verify_public(site, revision):
    for name in PROBES:
        route = quote(name.removesuffix("index.html") if name.endswith("/index.html") else name)
        url = f"https://dzackgarza.com/{route}?revision={revision}"
        data = subprocess.check_output(["curl", "--fail", "--silent", "--show-error", "--location", url])
        if hashlib.sha256(data).digest() != hashlib.sha256((site / name).read_bytes()).digest():
            raise ValueError(f"Production differs from the checked artifact at {route}")


def receive(revision):
    if not re.fullmatch("[a-f0-9]{40}", revision):
        raise ValueError("Expected the full Git commit ID")
    current = Path("/var/www/html")
    previous = current.resolve(strict=True)
    with tempfile.TemporaryDirectory(dir=RELEASES, prefix=".incoming-") as staging:
        candidate = Path(staging)
        candidate.chmod(0o755)
        site = candidate / "site"
        site.mkdir()
        with tarfile.open(mode="r|gz", fileobj=sys.stdin.buffer) as bundle:
            for member in bundle:
                if not (member.isfile() or member.isdir()):
                    raise ValueError(f"Unexpected archive entry {member.name}")
                bundle.extract(member, site, filter="data")
        if (site / "assets/site-revision.txt").read_text().strip() != revision:
            raise ValueError("Artifact revision differs from the requested commit")
        for name in PROBES:
            if not (site / name).is_file():
                raise FileNotFoundError(name)
        latest = subprocess.check_output(
            ["git", "ls-remote", "--exit-code", REPOSITORY, "refs/heads/main"], text=True
        ).split()[0]
        if latest != revision:
            raise ValueError(f"Refusing obsolete release {revision}; main is {latest}")
        release = RELEASES / f"release-{revision}-{candidate.name.removeprefix('.incoming-')}"
        candidate.rename(release)
        activate(current, release / "site")
        try:
            verify_public(release / "site", revision)
        except BaseException:
            activate(current, previous)
            shutil.rmtree(release)
            raise
        if previous.parent.parent == RELEASES and previous.parent.name.startswith("release-"):
            shutil.rmtree(previous.parent)
        print(f"Verified production release {revision}")


if __name__ == "__main__":
    with (RELEASES / "publish.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        receive(os.environ.get("SSH_ORIGINAL_COMMAND", ""))
