import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const table = (rows: string[]) => `<table class="conference">${rows.join("")}</table>`;
const row = (name: string, venue: string, dates: string) =>
  `<tr><td><a href="https://example.org/event">${name}</a>. ${venue}<br><i>Note</i></td><td>${dates}</td></tr>`;

test("Asia conference refresh checks eligibility by venue and date, and deduplicates", () => {
  const dir = mkdtempSync(join(tmpdir(), "asia-conferences-"));
  try {
    const input = join(dir, "source.html");
    const output = join(dir, "asia.json");
    const kyoto = row("Workshop &amp; school", "RIMS (Kyoto, Japan)", "2027 Feb 28-Mar 2");
    const future = table([
      kyoto,
      kyoto,
      row("Japan Workshop", "Lancaster University, UK", "2027 Mar 3"),
      row("Ended", "University of Tokyo", "2026 Jan 30"),
      row("Unknown", "TBD", "2027 Mar 5"),
    ]);
    const source = `<h3>Ongoing events (0)</h3><p>None to display.</p><h3>Future events (5)</h3>${future}`;
    const update = () =>
      Bun.spawnSync([
        "python3",
        "scripts/update-asia-conferences.py",
        output,
        "--source-file",
        input,
        "--today",
        "2026-12-21",
      ]);
    writeFileSync(input, source);
    const valid = update();
    expect(valid.exitCode).toBe(0);
    expect(valid.stdout.toString()).toContain("Unclassified venues (not included): TBD");
    const verified = readFileSync(output, "utf8");
    expect(JSON.parse(verified)).toEqual({
      checked: "2026-12-21",
      events: [
        {
          title: "Workshop & school",
          venue: "RIMS (Kyoto, Japan)",
          dates: "2027 Feb 28-Mar 2",
          start: "2027-02-28",
          end: "2027-03-02",
          url: "https://example.org/event",
        },
      ],
    });
    writeFileSync(input, source.replace("Future events (5)", "Future events (6)"));
    const invalid = update();
    expect(invalid.exitCode).not.toBe(0);
    expect(invalid.stderr.toString()).toContain("expected 6 source entries, parsed 5");
    expect(readFileSync(output, "utf8")).toBe(verified);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
