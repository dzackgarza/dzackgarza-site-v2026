# Production publication

Use the locked SSG to build once with its existing static link and page checks. Run the existing orphan, fixture and link checks on that tree, then invoke the SSG browser and served-link validators against it without rebuilding. The shared Bun CI recipe enforces all checks on a GitHub-hosted runner. Package the verified tree with its revision, then pass it to a separate production job through an Actions artifact.

The host receives the artifact through a single-purpose SSH command and stages it in a fresh release. Expose the current archive-only resources through the existing rawnotes alias and the site-owned rawnotes from the release. Verify the candidate matches main under the same lock used for activation. Atomically switch the release; compare live byte content and restore the previous release if the probes fail. Verify old revisions cannot overtake new ones. The existing public origin is the acceptance endpoint.
