# dzackgarza-site-v2026 Constitution

Version 1.0.0. Ratified 2026-12-12. Last amended 2026-12-12.

This repository is the content surface of dzackgarza.com: pages, data, assets, standalone
browser projects, and the site-owned pandoc bundle that defines the site's HTML structure and
look. The generator, `dzackgarza/pandoc-ssg`, is a pinned dependency. The principles below
come from README.md, ARCHITECTURE.md, the release requirements in
[specs/032-verified-deployment](../../specs/032-verified-deployment/spec.md) and issue
[#32](https://github.com/dzackgarza/dzackgarza-site-v2026/issues/32), and the content contract
of pandoc-ssg (`specs/001-academic-site-generator` in that repository).

Global defaults in the `dzackgarza/ai` constitution defaults (test tiers, test design,
contribution lessons, feedback loop, cadence, order of development, logging and timing
history) apply here and are not repeated.

## Principles

### P1. This repository owns the site; the generator is glue

Layout, navigation markup, typography, CSS, templates, defaults, filters and the registry live
in `pandoc/` here. A change to the site's look changes this bundle, not pandoc-ssg. The
generator compiles content with this bundle passed as `--pandoc`.

Source: README "Template bundle"; pandoc-ssg constitution P9.

### P2. The generator is pinned and upgraded deliberately

pandoc-ssg is declared in `package.json` and pinned by `bun.lock`. Recipes run the installed
`node_modules/.bin/pandoc-ssg`, never `bunx github:...`. `just update` is the one way to move
it. Setup installs the frozen lock and refuses an out-of-sync manifest.

Source: README "Requirements".

### P3. Shared pandoc state is author-level, not vendored

The generator configuration is installed from `config/pandoc-ssg/config.toml` into
`$XDG_CONFIG_HOME/pandoc-ssg/config.toml` and points at `~/.pandoc` and its MathJax macro
manifest. Those are the author's shared pandoc-config checkout; this repository records the
version it was verified against in `pandoc-config.known-good`.

Source: README "Requirements"; pandoc-config AGENTS "Releases and downstream sites".

### P4. Content follows the generator's content contract

Pages opt in with `site.page: true`; everything else under `content/` is copied byte-for-byte;
`content/projects/` is opaque passthrough; data lives under `content/_data/`; navigation is
`content/_data/navigation.toml`. Binary assets are stored with Git LFS.

Source: README "Layout"; `content/_site.toml`; `.gitattributes`.

### P5. Generated data is never edited by hand

`content/_data/items/projects.yaml` is written from `content/projects/*/project.toml` by the
build and is never edited.

Source: README "Layout".

### P6. Every published page is reachable and every link resolves

A page that builds but that no route, navigation entry or client-injected data link reaches is
a defect; pages unlinked on purpose are listed with a reason in the orphan allowlist. Internal,
external and asset links are checked, including links in collection data.

Source: justfile `_check-orphans` and `_check-links` docs; `scripts/check-orphans.py`.

### P7. Only the tested artifact is published

Production receives exactly the tree that passed every check, built once from a revision of
`main`, and switches to it atomically. A failed check or a failed public probe leaves the live
release unchanged or restores it. An older revision never replaces a newer one.

Source: specs/032; README "Production".

## Engineering defaults particular to this repository

- **Tier 1** is the set of tests named in the Independent Test of each P1 story in specs/001
  and specs/032.
- **Feedback loop.** [specs/000-feedback-loop](../../specs/000-feedback-loop/spec.md) states
  the focused loop, its bound and how runs record timing.
- **No host or DNS changes** are part of site work: the origin is the existing nginx host.

## Work order

1. Find the owning issue and the requirement in specs/.
2. Decide which layer owns the change: content, this repository's `pandoc/` bundle, a
   standalone project, or pandoc-ssg (only for a generator obligation).
3. Add or update the failing test or check, then make the change.
4. Update README, ARCHITECTURE or the spec when a contract changed.

## Governance

Amendments change the version: major for removing or redefining a principle, minor for adding
one, patch for wording. Each amendment records its source.
