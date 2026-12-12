# Feature Specification: Releasing dzackgarza.com

**Feature Branch**: `032-verified-deployment`

**Status**: Implemented (`.github/workflows/site.yml`, `scripts/publish-site.py`). Owning issue:
[#32](https://github.com/dzackgarza/dzackgarza-site-v2026/issues/32).

**Input**: Host inspection, the accepted design and issue #32. Restructured into the Spec Kit
template on 2026-12-12; every requirement of the earlier prose is kept below.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A push to main publishes the checked site (Priority: P1)

Every push to main triggers the ordinary GitHub Actions CI run on its exact SHA. No author
command, release tag, manual approval, or publication from another branch is required. The
author sees the existing repository checks in Actions.

**Why this priority**: It is the only way the site is published.

**Independent Test**: After a push to main whose checks pass,
`https://dzackgarza.com/assets/site-revision.txt` holds that SHA and the probed production
responses equal the checked artifact.

**Acceptance Scenarios**:

1. **Given** a push to main, **When** CI runs, **Then** it fetches Git LFS objects, installs the
   frozen dependency lock, takes the external Pandoc inputs from a stable invocation-local
   checkout, and reports that checkout's revision in the build log.
2. **Given** all checks pass, **When** the publish job runs, **Then** it consumes exactly the
   checked artifact, without any generator invocation.

### User Story 2 - A failing check never reaches production (Priority: P1)

**Independent Test**: A revision whose orphan, link or browser check fails leaves the live
release unchanged.

**Acceptance Scenarios**:

1. **Given** the shared CI profile in blocking mode for all tests and lints, and the existing
   static-page, fixture, orphan, link and browser validators, **When** any check fails, **Then**
   the publication step is not reached and the live release is unchanged.
2. **Given** a tree on which a validator passed, **When** a different tree would be published,
   **Then** the current release stays live: every validator that reads built output, including
   the orphan-page check, must pass on the exact tree published.

### User Story 3 - Publication is atomic, ordered and verified (Priority: P1)

**Independent Test**: The receiver's probes compare production responses with the artifact and
restore the preceding release on a mismatch.

**Acceptance Scenarios**:

1. **Given** an artifact, **When** the receiver runs, **Then** it stages the complete site and
   switches it atomically only after transfer and validation.
2. **Given** the publication lock, **When** a run completes, **Then** only the SHA still at the
   head of remote main is accepted: if B has already been published when an older A completes,
   B remains visible. A rerun of the same revision is safe.
3. **Given** an activated release, **When** probes run, **Then** the revision marker and the
   production response bodies for the repaired Schemes HTML, Writing data, the ClassCalendar,
   an SVG, and the five completed #23, #25, #27, #30 and #31 surfaces equal the checked artifact;
   otherwise the run reports failure and the preceding release is restored.

### Edge Cases

- Site-owned rawnotes come from the tested release; existing archive-only paths, indexes and
  the other explicit nginx aliases stay accessible.
- Ordinary authors inspect Actions for the failing check or publication result. Readers
  continue using existing URLs.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A separate publish job MUST receive the tested artifact as GitHub's artifact
  handoff describes (https://docs.github.com/en/actions/tutorials/store-and-share-data).
- **FR-002**: A restricted environment key MUST invoke only the host's site receiver, without a
  general-purpose SSH credential or extra user workflow.
- **FR-003**: The destination MUST stay the same nginx host, site root `/var/www/html` and
  domain dzackgarza.com; no host or DNS migration is part of this work.
- **FR-004**: The receiver MUST stage, lock, check the SHA against remote main, switch
  atomically and verify as User Story 3 states.
- **FR-005**: No new UI, timer or separate release registry is introduced.

## Success Criteria *(mandatory)*

- **SC-001**: The live site always serves a tree that passed every check on its own SHA.

## Assumptions

- The current host user owns the publication symlink and the independently mutable archive.
- A release-polling timer was rejected: it adds a second release lifecycle and latency;
  restricted SSH keeps the direct push interaction.
