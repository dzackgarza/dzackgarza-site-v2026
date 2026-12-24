import { startServer } from "pandoc-ssg/src/serve.ts";
import { checkServedLinks } from "pandoc-ssg/src/site/links.ts";
import type { Manifest } from "pandoc-ssg/src/types.ts";
import { verifySite } from "pandoc-ssg/src/verify.ts";

const manifest: Manifest = await Bun.file("dist/site-manifest.json").json();
const server = await startServer({ outDir: "dist" });
try {
  const baseUrl = `http://localhost:${server.port}`;
  const [findings, links] = await Promise.all([
    verifySite({ baseUrl, manifest, timeoutMs: 20000 }),
    checkServedLinks(baseUrl, manifest),
  ]);
  for (const finding of [...findings, ...links]) {
    process.stderr.write(`${JSON.stringify(finding)}\n`);
  }
  // `just _check-links` asks every outside address in dist and knows a host that
  // is down from a dead link, so here only a link within the site is a failure.
  const broken = links.filter((link) => link.target.startsWith("/"));
  // The comment widget's server answers 404 for a post nobody has commented on.
  // The widget loads when it comes near the screen, so short posts ask at once.
  const defects = findings.filter(
    ({ issue, detail }) =>
      issue !== "console-error" ||
      !/ 404 .*https:\/\/giscus\.app\/api\/discussions\?/.test(detail),
  );
  if (defects.length || broken.length) process.exitCode = 1;
} finally {
  server.stop();
}
