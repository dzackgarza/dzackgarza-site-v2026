# Feature Specification: Content and site-owned bundle of dzackgarza.com

**Feature Branch**: `001-site-content`

**Created**: 2026-12-12

**Status**: Baseline. Describes the behavior at `820ee55` as README.md and ARCHITECTURE.md
document it and the tests and checks prove it. Generator behavior (opt-in pages, routes,
schemas, manifest, components, islands, serve, check, verify) is specified by pandoc-ssg
`specs/001-academic-site-generator`; this specification covers what this repository owns.

**Input**: README "Usage", "Requirements", "Template bundle", "Layout", "Production";
ARCHITECTURE "Subsystems and responsibilities"; ledger
[#19](https://github.com/dzackgarza/dzackgarza-site-v2026/issues/19).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Set up a checkout and build the site (Priority: P1)

The author clones the repository, runs one setup recipe, and builds `content/` into `dist/` with
the pinned generator and the site's own bundle.

**Why this priority**: Every other story starts from a reproducible build (constitution P2,
P3).

**Independent Test**: In a fresh clone on a machine with the required tools and `~/.pandoc`,
`just setup` then `just build` produce `dist/site-manifest.json` with the pinned pandoc-ssg.

**Acceptance Scenarios**:

1. **Given** a missing or too-old required tool (just 1.30, bun 1.2, pandoc 3.6, uv 0.7,
   git-lfs 3.0), **When** `just setup` runs, **Then** the preflight fails before installing
   dependencies, and `just doctor` names the tool and version found.
2. **Given** `~/.pandoc` or `~/.pandoc/styles/macros/mathjax-sources.txt` is missing, **When**
   `just setup` installs the generator config, **Then** it fails naming the missing path.
3. **Given** a `package.json` out of sync with `bun.lock`, **When** `just setup` runs, **Then**
   `bun install --frozen-lockfile` refuses it.
4. **Given** a prepared checkout, **When** `just build` runs, **Then** project items are
   generated, `HartshorneMegadoc.tex` is extracted from its source archive, and the installed
   `node_modules/.bin/pandoc-ssg` builds with `--pandoc pandoc`.

### User Story 2 - Publish a standalone project with a landing entry (Priority: P1)

The author adds a browser project under `content/projects/<name>/` with `index.html` and
`project.toml`; it is served verbatim and listed on the projects page.

**Why this priority**: Standalone sub-sites served as-is are a founding requirement of the site.

**Independent Test**: `just build` with a project missing `index.html` or a required
`project.toml` field fails; with a valid project, `content/_data/items/projects.yaml` lists it
in `order`.

**Acceptance Scenarios**:

1. **Given** a project directory without `index.html`, **When** the build runs, **Then**
   `scripts/generate-project-items.py` fails naming it.
2. **Given** a `project.toml` missing one of `title`, `category`, `description`, `tags`,
   `image`, `alt`, `order` or with a wrong type, **When** the build runs, **Then** it fails.
3. **Given** valid projects, **When** the build runs, **Then** each project's files appear in
   `dist/projects/<name>/` unchanged and `projects.yaml` is regenerated, never hand-edited.

### User Story 3 - Write pages and posts with margin notes, theorems and math (Priority: P2)

The author writes pages and blog posts that use sidenotes, margin figures, theorem labels,
transclusion and display math through the site's filters.

**Independent Test**: `tests/sidenotes.test.ts` proves that a reference resolves to the numbered
figure inside its local sidenote and that unmarked images cannot enter the margin.

**Acceptance Scenarios**:

1. **Given** a margin figure and a reference to it, **When** the page renders, **Then** the
   reference resolves to the figure's number inside its sidenote.
2. **Given** an image not marked for the margin inside a sidenote, **When** the page renders,
   **Then** the build fails.
3. **Given** an include div whose path escapes `content/`, **When** the page renders, **Then**
   the build fails (`pandoc/filters/transclude.lua`).

### User Story 4 - Readers comment on blog posts (Priority: P2)

Each blog post embeds Giscus discussions bound to the post's route.

**Independent Test**: `tests/comments.test.ts`.

**Acceptance Scenarios**:

1. **Given** any blog post, **When** it renders, **Then** it includes the comments partial.
2. **Given** the Giscus configuration, **When** a post renders, **Then** threads map by
   pathname (not title), use the repository's real GitHub node IDs, and load lazily.

### User Story 5 - Interactive homology visualizers compute correct groups (Priority: P2)

The persistent homology projects compute homology groups of fixture complexes.

**Independent Test**: `tests/homology-fixtures.test.js` computes each fixture with the shared
engine and compares with its expected group string.

### User Story 6 - Readers browse collections (Priority: P3)

The notes and writing collections are filterable in the browser by query, category and tag,
and retypeset math after each change (`content/_islands/collection/`).

**Independent Test**: `just verify` reports no console error or MathJax failure on collection
pages.

### Edge Cases

- `content/projects/square_topologies` and talk and example assets are excluded from lychee.
- `/rawnotes/` on the origin falls back to the host's existing archive for paths the release
  does not contain (README "Production").

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Recipes MUST invoke the locally installed `node_modules/.bin/pandoc-ssg` with
  `--pandoc pandoc`; `SSG` may override it for a local generator checkout.
- **FR-002**: `just setup` MUST run the tool preflight, `bun install --frozen-lockfile`, verify
  the generator executable, install the generator config, and `git lfs pull`.
- **FR-003**: The project catalogue MUST be generated from `content/projects/*/project.toml`
  with the required fields of User Story 2.
- **FR-004**: `just check` MUST run the generator check, the orphan check, the homology fixture
  test and lychee; it fails on any finding.
- **FR-005**: The site-owned bundle MUST hold the templates, defaults, filters, theme assets and
  registry used for this site (README "Template bundle").
- **FR-006**: Binary assets MUST be stored with Git LFS as `.gitattributes` declares.
- **FR-007**: Publication MUST follow specs/032.

### Key Entities

- **Project**: a directory under `content/projects/` with `index.html` and `project.toml`.
- **Site bundle**: `pandoc/` (templates, defaults, filters, `assets/theme/`, `registry.toml`,
  `bin/extract_mathjax_macros.py`).
- **Orphan allowlist**: `ALLOWLIST` in `scripts/check-orphans.py`, each entry with a reason.

## Success Criteria *(mandatory)*

- **SC-001**: `just test-ci` passes on every revision that reaches production.
- **SC-002**: No page of the site requires editing pandoc-ssg.

## Assumptions

- The site's `pandoc/bin/extract_mathjax_macros.py` is a separate extractor from the one
  pandoc-ssg bundles; the two files differ at `820ee55` and pandoc-ssg `d026a41`. Removing duplicate macro parsers is owned by pandoc-config
  [#33](https://github.com/dzackgarza/pandoc-config/issues/33) and pandoc-ssg
  [#28](https://github.com/dzackgarza/pandoc-ssg/issues/28).
