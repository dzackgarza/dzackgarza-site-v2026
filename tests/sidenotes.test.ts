import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { parse } from "node-html-parser";

function render(markdown: string) {
  return spawnSync(
    process.env.PANDOC ?? "pandoc",
    ["-f", "markdown", "-t", "html5", "--wrap=none", "--lua-filter=pandoc/filters/sidenotes.lua"],
    { input: markdown, encoding: "utf8" },
  );
}

const secondNote =
  "Second anchor^[![Second *diagram*](/wide.svg){#fig:second .margin-image}] in context.";

test("a reference resolves to the numbered figure inside its local sidenote", () => {
  const { stdout, stderr, status } =
    render(String.raw`See \cref{fig:second}.^[See ![First](/one.png){#fig:first .margin-image}.]

${secondNote}`);
  expect(stderr).toBe("");
  expect(status).toBe(0);
  const doc = parse(stdout);
  const paragraphs = doc.querySelectorAll("p");
  const figure = paragraphs[1]?.querySelector(".sidenote [role=figure]");
  expect(figure?.id).toBe("fig:second");
  expect(figure?.textContent).toContain("Figure 2");
  expect(figure?.querySelector("img")?.getAttribute("alt")).toBe("Second diagram");
  expect(figure?.querySelector("em")?.textContent).toBe("diagram");
  expect(paragraphs[0]?.querySelector('a[href="#fig:second"]')?.textContent).toBe("Figure 2");
  expect(paragraphs[1]?.textContent.endsWith("in context.")).toBe(true);
});

test("unmarked images cannot enter the sidenote margin", () => {
  const { status, stderr } = render(secondNote.replace(" .margin-image", ""));
  expect(status).not.toBe(0);
  expect(stderr).toContain("/wide.svg");
  expect(stderr).toContain(".margin-image");
});
