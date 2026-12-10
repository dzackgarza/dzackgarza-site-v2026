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
  if (findings.length || links.length) process.exitCode = 1;
} finally {
  server.stop();
}
