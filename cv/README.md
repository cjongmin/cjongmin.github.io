# CV

The CV is authored as HTML + CSS ([cv.html](cv.html)) and rendered to PDF with
[WeasyPrint](https://weasyprint.org/). Fonts are embedded from `fonts/`, so the
output is identical on any machine — no LaTeX toolchain required.

## Rebuild

```bash
# one-time setup
conda create -n cvpdf -c conda-forge -y python=3.11 weasyprint

./build.sh          # → public/Jongmin_Choi_CV.pdf
```

The PDF is written straight into `public/`, which is what the website's
**CV** icon links to (`cvFile` in `src/data/profile.json`).

## Editing

Everything lives in `cv.html`: content in the `<body>`, styling in the `<style>`
block at the top. It runs to two pages since December 2026: headings never end a
page, and short sections (`<section class="keep">`: Teaching, Skills) move to the
next page whole instead of splitting. Most text has its own size in pt, so the
base `font-size` barely changes the length; spacing and `line-height` do.

Fonts: Source Serif 4 (headings, titles) + Source Sans 3 (body), with a Noto Sans KR
subset covering only the Korean glyphs used in the document.
