### Unit 1: T001, T002

Paths: .github/workflows/site.yml, justfile, package.json, .gitignore, scripts/verify-built.ts, scripts/publish-site.py, README.md

- [x] T001 Run all existing site validators against one built artifact and enforce the shared CI checks.
- [x] T002 Supply the main-push workflow and restricted host receiver, guard against obsolete commits, and compare the live revision and corrected resources with the tested artifact. Exercise staging, rejection and origin verification; run the production workflow at delivery.

### Unit 2: T003

Paths: scripts/publish-site.py, README.md

- [x] T003 Verify exact origin bytes and handle Cloudflare's email encoding in the public About and syllabus pages without ignoring changes to their content.

### Unit 3: T004

Paths: .github/workflows/site.yml, justfile

- [x] T004 Provide ripgrep to the shared runner and resolve page-relative links in the actual document directories while checking root-relative links against the candidate site.
