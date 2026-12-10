# dzackgarza.com Pandoc bundle

This directory is the site-owned Pandoc bundle for dzackgarza.com.

`pandoc-ssg` is the compiler glue: it discovers content, loads this registry, invokes Pandoc, copies declared assets, and writes the output tree.
It does not own this site's visual language or HTML structure.

This bundle owns:

- page-type registration in `registry.toml`

- Pandoc defaults in `defaults/`

- HTML templates in `templates/`

- site-owned Lua filters in `filters/`

- the Tufte-based theme layer in `assets/theme/`

- the MathJax macro extraction helper in `bin/`

Tufte is the deliberate prose and academic-typography choice for this site.
Navigation, taxonomy chips, page chrome, and any future component substrate are site-theme decisions here, not generator responsibilities.

The current defaults also use the author's canonical Pandoc filter toolchain via `PANDOC_DIR` for:

- `convert_amsthm_envs.lua` tags fenced theorem-like blocks as proof environments for the stylesheet. The site-owned `amsthm_label.lua` adds their selectable labels.

- `tikzcd.lua` compiles figures to inline SVG through the shared LaTeX and pdf2svg pipeline. The build sets `PANDOC_DIR` so the filter can find the shared template and styles.

Those filters are not part of `pandoc-ssg`; they are author-level Pandoc tooling.

## Sidenote illustrations

Add `.margin-image` to an image inside an inline note. Give it a
`fig:` identifier for a numbered figure, and refer to it from ordinary
prose with `\cref{fig:construction}` before or after the note.

```markdown
See \cref{fig:construction} for the diagram.

The two charts overlap here.^[![The charts and their overlap](/assets/charts.png){#fig:construction .margin-image}]
```

The caption uses the image description. Figure numbers follow the numbered
illustrations in reading order on each page. Omit the identifier for an
unnumbered illustration. An unmarked image inside a note stops the build
with its source path and the required class.
