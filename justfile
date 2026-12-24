ai_review_ci_schema_version := "1"
ai_review_ci_profile := "bun"
ai_review_ci_ref := "main"
ai_review_ci_release_channel := "main"
ai_review_ci_workflow_template_version := "1"
ai_review_ci_local_delegation := "global-justfile"
ai_review_ci_default_branch := "main"

SSG := "bun run site"
PANDOC := "pandoc"
JUST_MIN := "1.42.0"
BUN_MIN := "1.2.0"
UV_MIN := "0.7.0"
PANDOC_MIN := "3.6.0"
GIT_LFS_MIN := "3.0.0"

[doc("Show available recipes")]
[private]
default:
    @just --list

[doc("Install dependencies, generator config, and Git LFS assets")]
[private]
setup: _setup-dependencies
    git lfs pull

[doc("Install dependencies and generator config without downloading Git LFS assets")]
[private]
_setup-dependencies: _preflight
    bun install --frozen-lockfile
    just _check-local-generator
    just _install-generator-config

[doc("Report system tools and minimum versions needed by this project")]
[private]
doctor:
    @just _doctor

[private]
_doctor fail_mode="":
    #!/usr/bin/env bash
    set -euo pipefail
    fail_mode="{{fail_mode}}"
    errors=0

    version_ge() {
        local have="${1%%[-+~]*}"
        local need="${2%%[-+~]*}"
        local IFS=.
        local -a have_parts need_parts
        read -ra have_parts <<< "$have"
        read -ra need_parts <<< "$need"
        local i have_part need_part
        for ((i = 0; i < 4; i++)); do
            have_part="${have_parts[i]:-0}"
            need_part="${need_parts[i]:-0}"
            have_part="${have_part//[^0-9]/}"
            need_part="${need_part//[^0-9]/}"
            have_part="${have_part:-0}"
            need_part="${need_part:-0}"
            if ((10#$have_part > 10#$need_part)); then
                return 0
            fi
            if ((10#$have_part < 10#$need_part)); then
                return 1
            fi
        done
        return 0
    }

    check_tool() {
        local name="$1"
        local command_name="$2"
        local min_version="$3"
        local version_command="$4"
        local version_regex="$5"

        local path output version
        if ! path="$(type -P "$command_name")"; then
            printf 'missing: %s >= %s\n' "$name" "$min_version"
            errors=$((errors + 1))
            return
        fi

        if ! output="$(bash -lc "$version_command" 2>&1)"; then
            printf 'broken:  %s at %s (version command failed)\n' "$name" "$path"
            printf '%s\n' "$output"
            errors=$((errors + 1))
            return
        fi

        if [[ "$output" =~ $version_regex ]]; then
            version="${BASH_REMATCH[1]}"
        else
            printf 'broken:  %s at %s (could not parse version)\n' "$name" "$path"
            printf '%s\n' "$output"
            errors=$((errors + 1))
            return
        fi

        if version_ge "$version" "$min_version"; then
            printf 'ok:      %s %s at %s\n' "$name" "$version" "$path"
        else
            printf 'old:     %s %s at %s (need >= %s)\n' "$name" "$version" "$path" "$min_version"
            errors=$((errors + 1))
        fi
    }

    printf 'System tool preflight:\n'
    check_tool "just" "just" "{{JUST_MIN}}" "just --version" '^just[[:space:]]+([0-9][0-9A-Za-z.+~:-]*)'
    check_tool "bun" "bun" "{{BUN_MIN}}" "bun --version" '^([0-9][0-9A-Za-z.+~:-]*)'
    check_tool "uv" "uv" "{{UV_MIN}}" "uv --version" '^uv[[:space:]]+([0-9][0-9A-Za-z.+~:-]*)'
    check_tool "pandoc" "pandoc" "{{PANDOC_MIN}}" "pandoc --version" '^pandoc[[:space:]]+([0-9][0-9A-Za-z.+~:-]*)'
    check_tool "git-lfs" "git-lfs" "{{GIT_LFS_MIN}}" "git-lfs version" '^git-lfs/([0-9][0-9A-Za-z.+~:-]*)'

    printf '\nProject state:\n'
    if test -f config/pandoc-ssg/config.toml; then
        printf 'ok:      tracked generator config config/pandoc-ssg/config.toml\n'
    else
        printf 'missing: tracked generator config config/pandoc-ssg/config.toml\n'
        errors=$((errors + 1))
    fi
    if test -d "$HOME/.pandoc"; then
        printf 'ok:      pandoc home %s/.pandoc\n' "$HOME"
    else
        printf 'missing: pandoc home %s/.pandoc\n' "$HOME"
        errors=$((errors + 1))
    fi
    if test -f "$HOME/.pandoc/styles/macros/mathjax-sources.txt"; then
        printf 'ok:      MathJax macro manifest\n'
    else
        printf 'missing: MathJax macro manifest %s/.pandoc/styles/macros/mathjax-sources.txt\n' "$HOME"
        errors=$((errors + 1))
    fi

    printf '\nOptional check/test tool:\n'
    if lychee_path="$(type -P lychee)"; then
        printf 'ok:      lychee at %s\n' "$lychee_path"
    else
        printf 'missing: lychee (required by just check/test, not by just setup)\n'
    fi

    if ((errors > 0)); then
        printf '\nPreflight failed. Install or update the missing/old tools, then run: just doctor\n'
        if [[ "$fail_mode" == "--fail" ]]; then
            exit 1
        fi
    fi

[doc("Install Chromium for browser verification")]
[private]
setup-browser: _check-bun
    bun install --frozen-lockfile
    bun run setup:browser

[doc("Compile content/ into dist/")]
[private]
build: _build

[doc("Build, then preview the site over HTTP (Ctrl-C to stop)")]
[private]
serve: build
    {{SSG}} serve

[doc("Run the broad live-site readiness gate")]
[private]
check: _check-build _check-built

[private]
[parallel]
_check-built: _check-orphans _check-homology-fixtures _check-links

[doc("Run browser verification over the built site")]
[private]
verify: _build _verify

[doc("Rebuild and validate dist/ for static hosting")]
[private]
deploy: _check-build _verify-built

[private]
[parallel]
_verify-built: _check-built _verify

[doc("Run commit-tier QC through the central implementation")]
[private]
test-commit:
    @just -f ~/ai-review-ci/justfiles/bun.just -d . test-commit

[doc("Validate syntax of outgoing committed changes.")]
[private]
test-push:
    @just -f ~/ai-review-ci/justfiles/bun.just -d . test-push

[doc("Run CI acceptance QC through the central implementation")]
[private]
test-ci:
    @just -f ~/ai-review-ci/justfiles/bun.just -d . test-ci

[doc("Move pandoc-ssg to the head of its main branch")]
[private]
update: _update-generator

[doc("Scaffold a new blog post: just new \"My Post Title\"")]
[private]
new TITLE: _check-local-generator
    {{SSG}} new post "{{TITLE}}" --pandoc {{PANDOC}}

[doc("Remove build output")]
[private]
clean:
    rm -rf dist
    rm -f content/_data/items/projects.yaml

[private]
_preflight:
    @just _doctor --fail

[private]
_check-bun:
    @bun --version >/dev/null

[private]
_check-local-generator:
    @if ! test -x node_modules/.bin/pandoc-ssg; then echo "Missing installed pandoc-ssg CLI: run 'just setup'" >&2; exit 1; fi

[private]
_install-generator-config:
    #!/usr/bin/env bash
    set -euo pipefail
    : "${HOME:?HOME is required}"
    template="config/pandoc-ssg/config.toml"
    config_home="${XDG_CONFIG_HOME:-$HOME/.config}"
    target_dir="$config_home/pandoc-ssg"
    target="$target_dir/config.toml"
    if ! test -f "$template"; then echo "Missing tracked pandoc-ssg generator config: $template" >&2; exit 1; fi
    if ! test -d "$HOME/.pandoc"; then echo "Missing required pandoc config checkout: $HOME/.pandoc" >&2; exit 1; fi
    if ! test -f "$HOME/.pandoc/styles/macros/mathjax-sources.txt"; then echo "Missing MathJax macro manifest: $HOME/.pandoc/styles/macros/mathjax-sources.txt" >&2; exit 1; fi
    mkdir -p "$target_dir"
    sed "s#__HOME__#$HOME#g" "$template" > "$target"
    echo "Installed pandoc-ssg generator config: $target"

[private]
_project-items:
    python3 scripts/generate-project-items.py
    python3 -c "from zipfile import ZipFile; ZipFile('content/assets/tex/HartshorneMegadoc-source.zip').extract('HartshorneMegadoc.tex', 'content/assets/tex')"

[private]
_build: _check-local-generator _project-items
    {{SSG}} build --pandoc {{PANDOC}}

[private]
_check-build: _check-local-generator _project-items
    {{SSG}} check --pandoc {{PANDOC}}

[doc("pandoc-ssg's `check` only validates internal links in static HTML; the collection data is rendered from content/_data/ sources such as content/_data/items/*.yaml, so external + asset links slip past it. At most two requests at a time go to any one host; different hosts are asked side by side.")]
[private]
_check-links: _check-lychee
    #!/usr/bin/env bash
    set -euo pipefail
    options=(
        --no-progress --root-dir "$PWD/dist"
        --host-concurrency 2 --timeout 20
        --accept '200,206,301,302,307,308,403'
        --exclude-path content/assets/examples
        --exclude-path content/assets/talks
        --exclude-path content/projects/square_topologies
        --exclude-path dist/assets/examples
        --exclude-path dist/assets/talks
        --exclude-path dist/projects/square_topologies
    )
    # lychee remembers the addresses that answered, not the ones that failed: it
    # asks a dead address again for each page that links it, one page at a time,
    # with every retry. So first ask each distinct web address once, with the
    # retries, and the ones that failed a second time. scripts/link-answers.py
    # then tells a host that is down now from a dead link. The full check finds
    # the working addresses in lychee's cache and asks the failed ones once more,
    # naming every page that links them.
    # An address with a recorded answer from the last 14 days is asked again only
    # with OUTSIDE_LINKS=all, which the daily run sets.
    addresses="$(mktemp --suffix .html)"
    report="$(mktemp --suffix .json)"
    trap 'rm -f "$addresses" "$report" .lycheecache' EXIT
    rm -f .lycheecache
    choose=(python3 scripts/link-answers.py .link-answers.csv)
    if [[ "${OUTSIDE_LINKS:-new}" == all ]]; then choose=(cat); fi
    lychee "${options[@]}" --dump content dist | grep '^https\?:' | LC_ALL=C sort -u | "${choose[@]}" \
        | sed 's/&/\&amp;/g; s/"/\&quot;/g; s|.*|<a href="&">link</a>|' > "$addresses"
    ask() { lychee "${options[@]}" --cache --quiet --quiet --format json "$addresses" > "$report"; }
    ask || ask || true
    python3 scripts/link-answers.py .link-answers.csv .lycheecache "$report"
    lychee "${options[@]}" --cache --max-cache-age 14d --max-retries 0 content dist

[private]
_check-lychee:
    @lychee --version >/dev/null

[doc("pandoc-ssg's `check` validates that internal links *resolve*, but not that a page is linked *to* by anything — a page can build, sit in the sitemap, and still be reachable only by typing its URL.")]
[private]
_check-orphans:
    python3 scripts/check-orphans.py

[private]
_check-homology-fixtures:
    bun test tests/homology-fixtures.test.js

[doc("Build, then drive a headless browser over every page: fail on JS/console errors, missing landmarks, or MathJax errors (needs the playwright dep + a browser: `just setup-browser`)")]
[private]
_verify: _check-local-generator
    bun scripts/verify-built.ts

[doc("Move pandoc-ssg to the head of its main branch (updates bun.lock)")]
[private]
_update-generator:
    bun update pandoc-ssg

[doc("Run one test file or an exact case in that file.")]
test-file file case="":
    @ai-test-focus --runner bun --file {{quote(file)}} {{if case == "" { "" } else { "--case " + quote(case) }}}
