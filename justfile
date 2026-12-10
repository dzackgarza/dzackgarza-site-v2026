ai_review_ci_schema_version := "1"
ai_review_ci_profile := "bun"
ai_review_ci_ref := "main"
ai_review_ci_release_channel := "main"
ai_review_ci_workflow_template_version := "1"
ai_review_ci_local_delegation := "global-justfile"
ai_review_ci_default_branch := "main"

SSG := "bun node_modules/.bin/pandoc-ssg"
PLAYWRIGHT := "bun node_modules/.bin/playwright"
PANDOC := "pandoc"
JUST_MIN := "1.30.0"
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
setup: _preflight
    bun install --frozen-lockfile
    just _check-local-generator
    just _install-generator-config
    git lfs pull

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

        if ! command -v "$command_name" >/dev/null 2>&1; then
            printf 'missing: %s >= %s\n' "$name" "$min_version"
            errors=$((errors + 1))
            return
        fi

        local path output version
        path="$(command -v "$command_name")"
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
    if command -v lychee >/dev/null 2>&1; then
        printf 'ok:      lychee at %s\n' "$(command -v lychee)"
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
    {{PLAYWRIGHT}} install chromium

[doc("Compile content/ into dist/")]
[private]
build: _build

[doc("Build, then preview the site over HTTP (Ctrl-C to stop)")]
[private]
serve: build
    {{SSG}} serve

[doc("Run the broad live-site readiness gate")]
[private]
check: _check-build _check-orphans _check-homology-fixtures _check-links

[doc("Run browser verification over the built site")]
[private]
verify: _verify

[doc("Rebuild and validate dist/ for static hosting")]
[private]
deploy: check verify

[doc("Run commit-tier QC through the central implementation")]
[private]
test-commit:
    @just -f ~/ai-review-ci/justfiles/bun.just -d . test-commit

[doc("Run the push gate: commit checks plus this repo's own site suite")]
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
    @command -v bun >/dev/null || { echo "Missing required tool: bun; run 'just doctor'"; exit 1; }

[private]
_check-local-generator:
    @test -x node_modules/.bin/pandoc-ssg || { echo "Missing installed pandoc-ssg CLI: run 'just setup'"; exit 1; }

[private]
_install-generator-config:
    #!/usr/bin/env bash
    set -euo pipefail
    : "${HOME:?HOME is required}"
    template="config/pandoc-ssg/config.toml"
    config_home="${XDG_CONFIG_HOME:-$HOME/.config}"
    target_dir="$config_home/pandoc-ssg"
    target="$target_dir/config.toml"
    test -f "$template" || { echo "Missing tracked pandoc-ssg generator config: $template"; exit 1; }
    test -d "$HOME/.pandoc" || { echo "Missing required pandoc config checkout: $HOME/.pandoc"; exit 1; }
    test -f "$HOME/.pandoc/styles/macros/mathjax-sources.txt" || { echo "Missing MathJax macro manifest: $HOME/.pandoc/styles/macros/mathjax-sources.txt"; exit 1; }
    mkdir -p "$target_dir"
    sed "s#__HOME__#$HOME#g" "$template" > "$target"
    echo "Installed pandoc-ssg generator config: $target"

[private]
_project-items:
    python3 scripts/generate-project-items.py

[private]
_build: _check-local-generator _project-items
    {{SSG}} build --pandoc {{PANDOC}}
    python3 -c "from zipfile import ZipFile; ZipFile('dist/assets/tex/HartshorneMegadoc-source.zip').extract('HartshorneMegadoc.tex', 'dist/assets/tex')"

[private]
_check-build: _check-local-generator _project-items
    {{SSG}} check --pandoc {{PANDOC}}

[doc("pandoc-ssg's `check` only validates internal links in static HTML; the collection data is rendered from content/_data/ sources such as content/_data/items/*.yaml, so external + asset links slip past it.")]
[private]
_check-links: _check-lychee _build
    lychee --no-progress --base-url http://website.localhost/ \
        --max-concurrency 2 --timeout 20 \
        --accept '200,206,301,302,307,308,403' \
        --exclude-path content/assets/examples \
        --exclude-path content/assets/talks \
        --exclude-path content/projects/square_topologies \
        --exclude-path dist/assets/examples \
        --exclude-path dist/assets/talks \
        --exclude-path dist/projects/square_topologies \
        content dist

[private]
_check-lychee:
    @command -v lychee >/dev/null || { echo "Missing required tool for just check/test: lychee"; exit 1; }

[doc("pandoc-ssg's `check` validates that internal links *resolve*, but not that a page is linked *to* by anything — a page can build, sit in the sitemap, and still be reachable only by typing its URL.")]
[private]
_check-orphans: _build
    python3 scripts/check-orphans.py

[private]
_check-homology-fixtures:
    bun scripts/check-homology-fixtures.mjs

[doc("Build, then drive a headless browser over every page: fail on JS/console errors, missing landmarks, or MathJax errors (needs the playwright dep + a browser: `just setup-browser`)")]
[private]
_verify: _check-local-generator
    {{SSG}} verify --pandoc {{PANDOC}}

[doc("Move pandoc-ssg to the head of its main branch (updates bun.lock)")]
[private]
_update-generator:
    bun update pandoc-ssg

[doc("Run one test file or an exact case in that file.")]
test-file file case="":
    @ai-test-focus --runner bun --file {{quote(file)}} {{if case == "" { "" } else { "--case " + quote(case) }}}
