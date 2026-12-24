#!/usr/bin/env python3
"""Tell an outside host's outage from a dead link.

usage: link-answers.py ANSWERS CACHE REPORT

CACHE is lychee's cache of this run: the addresses that answered just now.
REPORT is lychee's JSON report of the addresses that failed just now.
ANSWERS records when each address last answered, over the past runs.

An address that got no answer from its host now (a timeout, 429 or 5xx) but did
answer within the last MAX_AGE_DAYS is printed and added to CACHE, so the full
check does not fail for it. Every other failure stays one: 404, 410, an unknown
host, and a host that has not answered for MAX_AGE_DAYS. ANSWERS is rewritten. On a GitHub
runner the addresses are also listed on the run's summary page.
"""

import csv
import json
import os
import sys
import time
from datetime import UTC, datetime
from pathlib import Path

MAX_AGE_DAYS = 14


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


def without_answer(report: Path) -> set[str]:
    """The addresses whose host gave no answer about them."""
    if not report.stat().st_size:
        return set()
    found = json.loads(report.read_text())
    timeouts = {
        entry["url"] for page in found["timeout_map"].values() for entry in page
    }
    errors = [entry for page in found["error_map"].values() for entry in page]
    codes = {entry["url"]: entry["status"].get("code", 0) for entry in errors}
    return timeouts | {url for url, code in codes.items() if code == 429 or code >= 500}


answers_path, cache_path, report_path = map(Path, sys.argv[1:])
oldest = time.time() - MAX_AGE_DAYS * 86400
now = read(cache_path)
earlier = {url: row for url, row in read(answers_path).items() if row[1] >= oldest}
write(answers_path, earlier | now)

for url in sorted(without_answer(report_path) - now.keys()):
    if url in earlier:
        now[url] = earlier[url]
        day = datetime.fromtimestamp(earlier[url][1], UTC).date()
        note = f"No answer now, last answered on {day}: {url}"
        print(note)
        with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a") as summary:
            print(f"- {note}", file=summary)

# lychee asks an address again when its cached status is an error, even one that
# --accept allows, such as 403. It was accepted in this run already.
write(cache_path, {url: ("200", when) for url, (_, when) in now.items()})
