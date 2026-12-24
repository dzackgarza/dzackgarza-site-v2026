# Feature Specification: Feedback loop for work on dzackgarza-site-v2026

**Feature Branch**: `000-feedback-loop`

**Created**: 2026-12-12

**Status**: Baseline (describes the loop at `820ee55` and the shared Bun profile of
`dzackgarza/ai-review-ci` at `19ecd59`)

**Input**: The global constitution default "Feedback-loop specification": one specification per
Spec Kit setup states what the focused loop runs, its process bound, how each run records its
timing, and the triage of a loop that gets slow. This is the only specification in this
repository that states timing.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Run one test file or one case (Priority: P1)

A contributor changes a template, a filter or a project and runs only the test file, or the
single case, that covers it.

**Why this priority**: Every change is checked this way before a commit. The site checks run in
CI.

**Independent Test**: In a prepared checkout (`just setup` done), `just test-file
tests/sidenotes.test.ts` runs that file with `bun test` and exits with its status.

**Acceptance Scenarios**:

1. **Given** a prepared checkout, **When** the contributor runs `just test-file <file>`,
   **Then** `ai-test-focus --runner bun --file <file>` runs that one file with prepared
   dependencies, installs and builds nothing, and keeps Bun's native JUnit report.
2. **Given** an exact test name, **When** the contributor runs `just test-file <file> <case>`,
   **Then** only that test runs; a selection that matches no test fails.
3. **Given** a run that has not finished 60 seconds after it started, **When** the bound
   expires, **Then** its process group is killed and the recipe exits 124.

### User Story 2 - Check the built site (Priority: P1)

A contributor who changed content or the bundle checks the built site before pushing.

**Why this priority**: Most defects of a content change appear only in the built tree
(constitution P6).

**Independent Test**: `just check` builds once and runs the generator's page and link check,
the orphan check, the homology fixture test and lychee over `content` and `dist`.

**Acceptance Scenarios**:

1. **Given** a page that no route, navigation entry or data link reaches and that is not in the
   orphan allowlist, **When** `just check` runs, **Then** it fails naming the page.
2. **Given** a broken external or asset link in collection data, **When** `just check` runs,
   **Then** lychee fails naming it.
3. **Given** a built tree, **When** `just verify` runs, **Then** the browser check reports
   console errors, missing landmarks and MathJax failures for every page.

These are full-site checks, not focused runs; they are not bound at 60 seconds.

### User Story 3 - Read the timing of earlier runs (Priority: P2)

**Independent Test**: After two focused runs, both logs under
`<git-common-dir>/ai-review-ci/test-focus/` show the command, working directory, budget, exit
status and elapsed time.

**Acceptance Scenarios**:

1. **Given** a run through `just test-file`, **When** it ends, **Then** its log and JUnit report
   are retained outside Git under `<git-common-dir>/ai-review-ci/test-focus/`.
2. **Given** `just check`, `just verify` or the CI tier, **When** it ends, **Then** no timing
   history is recorded; the shared Bun profile keeps history only for pytest profiles. This gap
   is recorded in [dzackgarza/ai#84](https://github.com/dzackgarza/ai/issues/84).

### User Story 4 - Triage a slow loop (Priority: P2)

**Independent Test**: The triage table of FR-006 exists in the owning issue before any
optimization commit.

**Acceptance Scenarios**:

1. **Given** a slow check, **When** the contributor investigates, **Then** project-item
   generation, the generator build (pandoc, MathJax macro extraction, TikZ compilation with its
   cache state), lychee's network requests and Chromium start-up are measured separately before
   a remedy is chosen.

### Edge Cases

- `just check` and `just verify` rebuild `dist/`; in CI the tree is built once by
  `bun run test:ci`, whose `just deploy` runs the checks of `check` and `_verify` side by side on that tree.
- The `test:push` script of `package.json` (`bun test && just check`) is run by no hook:
  `just test-push` delegates to the shared syntax check.
- lychee makes network requests with `--host-concurrency 2 --timeout 20`, and asks each distinct address first; its time depends on
  remote hosts. So it asks only the addresses without a recorded answer from the last 14 days
  (`scripts/link-answers.py`), which on a push are the ones that push added. With
  `OUTSIDE_LINKS=all`, set by the daily run of `site.yml`, it asks every one. Links within the
  site are checked each time.
- A recorded address that dies fails the daily run the next day. It fails a push only once its
  last answer is 14 days old.
- An outside host that is down is not a dead link. An address that times out or gets a 429 or
  5xx answer is reported without failing `just check` until it has given no answer for 14 days,
  counted from its last answer or, if it never answered, from the first time it was asked
  (`scripts/link-answers.py`; CI keeps the record between runs). 404, 410 and unknown hosts
  fail the run that asks at once.
- `scripts/verify-built.ts` prints every link of a served page that does not resolve, and fails
  for one within the site. Outside addresses are `_check-links`' to judge: it covers every one in
  `dist/`, by the rules above.
- giscus answers 404 for a post nobody has commented on yet, and a short post loads the widget
  at once. `scripts/verify-built.ts` prints that answer and does not fail on it. Every other
  console error fails, a 404 for any other address included.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The focused loop MUST be `just test-file <file> [<case>]`, delegating to
  `ai-test-focus --runner bun`.
- **FR-002**: A focused run MUST be bounded at 60 seconds unless the owning issue records a
  reason for a longer `--timeout`.
- **FR-003**: Each focused run MUST leave its log and native JUnit report under
  `<git-common-dir>/ai-review-ci/test-focus/`.
- **FR-004**: The CI tier MUST be `just test-ci`, whose correctness check runs
  `bun run test:ci` (`bun test` with LCOV coverage, then `just deploy`).
- **FR-005**: `just test-commit` and `just test-push` MUST be the shared syntax checks of the
  Bun profile; they run no tests.
- **FR-006**: Triage of a slow loop MUST record, in the owning issue, a table with one row per
  measured phase (phase, command, elapsed time, cache state) before any optimization is
  committed.
- **FR-007**: Timing records MUST follow the central QC location until
  [dzackgarza/ai#84](https://github.com/dzackgarza/ai/issues/84) is decided.

## Success Criteria *(mandatory)*

- **SC-001**: Each file under `tests/` can be run alone through `just test-file`.
- **SC-002**: The elapsed time of every focused run can be read afterwards without rerunning it.

## Assumptions

- The global `ai-test-focus` command is installed from the shared ai-review-ci checkout.
- `lychee`, pandoc 3.6 or later, uv, lualatex and pdf2svg are installed where the site checks
  run, and the Playwright Chromium where `just verify` runs (`just setup-browser`).
