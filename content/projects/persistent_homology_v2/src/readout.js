import { cellCounts, computeHomology, eulerCharacteristic, formatGroup } from "./homology.js";

const KATEX_OPTIONS = {
  displayMode: false,
  throwOnError: false,
  macros: {
    "\\ZZ": "\\mathbb{Z}",
  },
};

function renderMath(element, tex) {
  if (window.katex === undefined) {
    throw new Error("KaTeX failed to load before homology display rendering");
  }
  element.dataset.tex = tex;
  window.katex.render(tex, element, KATEX_OPTIONS);
}

function cohomologyGroupsFromHomology(groups) {
  return groups.map((group, index) => ({
    freeRank: group.freeRank,
    torsion: index === 0 ? [] : [...(groups[index - 1]?.torsion ?? [])],
  }));
}

function cohomologyExpression(groups, spaceTex) {
  const terms = cohomologyGroupsFromHomology(groups).map((group) => formatGroup(group, "tex")).join(" \\rightarrow ");
  return `\\tau_{\\leq 2} H^*(${spaceTex}; \\ZZ) = ${terms}`;
}

function countExponent(count, dimension, limitedAt) {
  if (limitedAt === "faces" && dimension >= 2) {
    return "?";
  }
  if (limitedAt === "tetrahedra" && dimension >= 3) {
    return "?";
  }
  return count.toString();
}

function chainComplexExpression(counts, limitedAt, chainLabel, spaceTex) {
  const terms = counts.map((count, dimension) => `\\ZZ^{${countExponent(count, dimension, limitedAt)}}`);
  return `\\tau_{\\leq 3}\\operatorname{${chainLabel}}_\\bullet(${spaceTex}) = ${terms[0]} \\leftarrow ${terms[1]} \\leftarrow ${terms[2]} \\leftarrow ${terms[3]}`;
}

function parseGroupText(text) {
  if (text === "0") {
    return { freeRank: 0, torsion: [] };
  }

  return text.split(/\s*\+\s*/).reduce(
    (group, piece) => {
      if (piece === "Z") {
        group.freeRank += 1;
        return group;
      }
      if (piece.startsWith("Z^")) {
        group.freeRank += Number(piece.slice(2));
        return group;
      }
      if (piece.startsWith("Z/")) {
        group.torsion.push(BigInt(piece.slice(2)));
        return group;
      }
      throw new Error(`unknown fixture group notation ${piece}`);
    },
    { freeRank: 0, torsion: [] },
  );
}

function groupsEqual(left, right) {
  return (
    left.freeRank === right.freeRank &&
    left.torsion.length === right.torsion.length &&
    left.torsion.every((factor, index) => factor.toString() === right.torsion[index].toString())
  );
}

function groupListsEqual(left, right) {
  return left.length === right.length && left.every((group, index) => groupsEqual(group, right[index]));
}

export function updateFixtureReadout(els, fixture, result) {
  if (fixture === null) {
    els.fixture.name.textContent = "Live cloud";
    els.fixture.oracle.textContent = "-";
    els.fixture.expected.textContent = "-";
    delete els.fixture.name.dataset.tex;
    delete els.fixture.oracle.dataset.tex;
    delete els.fixture.expected.dataset.tex;
    els.fixture.result.textContent = "-";
    els.fixture.result.className = "";
    return;
  }

  const expected = fixture.expected.map(parseGroupText);
  const expectedCohomology = cohomologyGroupsFromHomology(expected);
  const actualCohomology = cohomologyGroupsFromHomology(result.groups);
  const matches = groupListsEqual(expectedCohomology, actualCohomology);
  renderMath(els.fixture.name, fixture.displayTex);
  renderMath(els.fixture.oracle, fixture.oracleTex);
  renderMath(els.fixture.expected, cohomologyExpression(expected, fixture.texLabel));
  els.fixture.result.textContent = matches ? "Match" : "Mismatch";
  els.fixture.result.className = matches ? "is-pass" : "is-fail";
}

function setStatus(els, text, mode = "") {
  els.status.textContent = text;
  els.status.className = mode;
}

export function renderHomology(els, complex, fixture, { chainLabel, liveSpace, density }) {
  const spaceTex = fixture?.texLabel ?? liveSpace;
  renderMath(els.chain, chainComplexExpression(cellCounts(complex), complex.limitedAt, chainLabel, spaceTex));
  els.euler.textContent = eulerCharacteristic(complex).toLocaleString();
  els.density.textContent = density;
  if (complex.homologyLimited) {
    setStatus(els, "Reduce density", "is-blocked");
    renderMath(els.cohomology, `\\tau_{\\leq 2} H^*(${spaceTex}; \\ZZ) = \\text{not computed}`);
    els.snfTime.textContent = "-";
    updateFixtureReadout(els, fixture, { groups: [] });
    return null;
  }

  setStatus(els, "Computing", "is-hot");
  const result = computeHomology(complex);
  renderMath(els.cohomology, cohomologyExpression(result.groups, spaceTex));
  els.snfTime.textContent = `${Math.round(result.elapsedMs)} ms`;
  updateFixtureReadout(els, fixture, result);
  setStatus(els, "Ready");
  return result;
}
