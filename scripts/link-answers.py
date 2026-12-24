#!/usr/bin/env python3
"""Tell an outside host's outage from a dead link.

usage: link-answers.py ANSWERS CACHE REPORT
       link-answers.py ANSWERS < ADDRESSES

The second form prints the ADDRESSES that ANSWERS has no row for from the last
MAX_AGE_DAYS: a push asks only these.

CACHE is lychee's cache of this run: the addresses that answered just now.
REPORT is lychee's JSON report of the addresses that failed just now.
ANSWERS records when each address last answered, over the past runs, and for one
that never has, when it was first asked.

An address that got no answer from its host now (a timeout, 429 or 5xx) is
printed and added to CACHE, so the full check does not fail for it, until its
host has given no answer for MAX_AGE_DAYS. Every other failure stays one at
once: 404, 410 and an unknown host. An address that was not asked now is added to
CACHE on its row in ANSWERS. ANSWERS is rewritten. On a GitHub runner the
addresses are also listed on the run's summary page.
"""

import csv
import json
import os
import sys
import time
from datetime import UTC, datetime
from pathlib import Path

MAX_AGE_DAYS = 14
NEVER = "0"  # the status of an address that has not answered yet


def read(path: Path) -> dict[str, tuple[str, int]]:
    """Read lychee's cache format: address, status, time of the answer."""
    if not path.exists():
        return {}
    with path.open(newline="") as file:
        return {url: (status, int(when)) for url, status, when in csv.reader(file)}


def write(path: Path, rows: dict[str, tuple[str, int]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerows((url, *row) for url, row in sorted(rows.items()))


def failures(report: Path) -> tuple[set[str], set[str]]:
    """The addresses whose host gave no answer about them, and the dead ones."""
    if not report.stat().st_size:
        return set(), set()
    found = json.loads(report.read_text())
    timeouts = {
        entry["url"] for page in found["timeout_map"].values() for entry in page
    }
    errors = [entry for page in found["error_map"].values() for entry in page]
    codes = {entry["url"]: entry["status"].get("code", 0) for entry in errors}
    outages = {url for url, code in codes.items() if code == 429 or code >= 500}
    return timeouts | outages, codes.keys() - outages


today = int(time.time())
oldest = today - MAX_AGE_DAYS * 86400
answers_path = Path(sys.argv[1])
if len(sys.argv) == 2:
    recorded = read(answers_path)
    for address in sys.stdin.read().splitlines():
        if recorded.get(address, (NEVER, 0))[1] < oldest:
            print(address)
    sys.exit()

cache_path, report_path = map(Path, sys.argv[2:])
now = read(cache_path)
silent, dead = failures(report_path)
silent -= now.keys()
# An old row goes only once its address is no longer linked or answers again:
# dropping it for a silent address would start that address's days over.
earlier = {
    url: row
    for url, row in read(answers_path).items()
    if row[1] >= oldest or url in silent
}
since = {url: earlier.get(url, (NEVER, today)) for url in silent}
write(answers_path, earlier | since | now)

for url, (status, when) in sorted(since.items()):
    if when < oldest:
        continue
    now[url] = (status, when)
    day = datetime.fromtimestamp(when, UTC).date()
    known = "first asked" if status == NEVER else "last answered"
    note = f"No answer now, {known} on {day}: {url}"
    print(note)
    with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a") as summary:
        print(f"- {note}", file=summary)

now = {url: row for url, row in earlier.items() if url not in silent | dead} | now
# lychee asks an address again when its cached status is an error, even one that
# --accept allows, such as 403. It was accepted in this run already.
write(cache_path, {url: ("200", when) for url, (_, when) in now.items()})
