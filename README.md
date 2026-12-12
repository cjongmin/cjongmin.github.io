# cjmin.me

Source of [cjmin.me](https://cjmin.me), the research profile of Jongmin Choi.
React 18 · Vite 5 · TypeScript · Tailwind CSS 3 · Framer Motion.

## Editing content

| What | File |
|---|---|
| Name, role lines, bio, links, optional status line | `src/data/profile.json` |
| Recent news (below About Me); `**text**` = red emphasis | `src/data/news.json` |
| Publications (within a year, a higher `order` comes first; `status: "Preprint"` until accepted) | `src/data/publications.json` |
| Talks & presentations: card data (16:9 `cover` photo, series number `no`) | `src/data/talks.json` |
| Talk post text | `src/content/talks/<id>.md` (see below) |
| Co-authors' homepages (their names link there in Publications and the author box) and photos | `src/data/people.json` (keys spelled as in `publications.json`), photos in `public/people/` |
| Education / Teaching | `src/data/education.json`, `src/data/teaching.json` |
| Apps (iOS, Android): what they do, a few features, store links | `src/data/projects.json`, images in `public/projects/<id>/` |
| CV (PDF) | `cv/cv.html`, then `./cv/build.sh` (see [cv/README.md](cv/README.md)) |

This repository is public, so everything committed here can be read, including
entries hidden with `published: false`. Commit news only once it is announced.

## Talk posts

Each talk opens as a blog post with the same layout:

1. **Title and subtitle**: the paper `title` and the post's `subtitle` in `talks.json`.
2. **The Authors**: from the paper in `publications.json`. `Name^1` marks co-first authors and
   `corresponding` lists corresponding authors; photos and links come from `people.json`.
3. **Contents**: built automatically from the post's `#` and `##` headings.
4. **Body**: `src/content/talks/<id>.md`, which also places the venue photo (`cover`) where the
   text mentions it; clicking an image opens it in a lightbox. Supported: `#` / `##` headings,
   paragraphs, `-` and `1.` lists, `> callout`, `**bold**`, `*italic*`, `==blue emphasis==`, `{{red bold}}`,
   `$maths$` and `$$ … $$` blocks (MathJax SVG, rendered at build time), `` `code` ``, `[link](url)`,
   images (`![caption](/photo.webp)`, or `"figure"` / `"wide"` after the path for charts), and blocks
   between `:::` fences: `:::event` (a ticket: `Date`, `Title`, `Detail`, `Place`, `Note` rows),
   `:::info Title` (`Key: Value` rows), `:::stats` (`value | label | note`),
   `:::steps` (`Title | text`), `:::quote`, `:::details Title` (a collapsed aside), `:::intuition Title`
   (an opening card), and `:::lead` (paragraphs plus one figure, laid out like
   LaTeX's wrapfigure: the figure floats right and the text wraps around it from lg; stacked below).
   `:::fits-frequency-demo` (`Title`, `Description` rows) places the interactive FiTS frequency-response
   plot from [src/components/FitsFrequencyDemo.tsx](src/components/FitsFrequencyDemo.tsx).
5. **Paper & resources**: Paper, Scholar, Code, Poster, BibTeX… from the paper's `links`.
   Below it are **comments** ([src/components/TalkComments.tsx](src/components/TalkComments.tsx)): replies one level
   deep, a nickname and a password to post, and the password to edit or delete one's own comment. `$…$` and
   `$$…$$` in a comment are drawn with KaTeX ([src/lib/katex.ts](src/lib/katex.ts)), loaded only when a comment
   has a `$`. They are stored by a
   Cloudflare Worker at `cjmin.me/api/comments` that is not in this repository. Signed in, the site's owner
   writes under their own name (marked Author) with no nickname or password, and can delete any comment.
6. **Presentation Notes**: every post, newest first (`#2, #1`), five per page. `no` is the post's
   permanent number; give a new post the next one.

Before the conference a post introduces the work (heading to the venue, presentation details,
motivation, key idea, key findings, what to discuss, looking ahead). After it, add sections
such as `# Questions from the poster session` and `# Takeaways`, and set `upcoming` to `false`.

**Each post has its own page**, `https://cjmin.me/talks/<no>/` (the *Copy link* address), addressed
by its permanent number so a paper without a short name still gets a clean address; the `id` only
names files (`<id>.md`, card images).
The build prerenders the article into it with the post's own title, description, preview card and
BlogPosting data, so link previews, search engines, reader mode and printing all get the article;
in the browser, `main.tsx` mounts it as a page. From the home page the same post opens as an
overlay, with the same `/talks/<no>/` in the address bar, and printing that overlay prints only the article. Card images are
`public/talks/og/<id>.jpg`; regenerate them with `python3 scripts/talk_og.py` (Pillow) after adding
a talk or changing a title. A new cover (`public/talks/<name>.webp`, 2000px wide) also needs its
smaller carousel copies: `python3 scripts/responsive_images.py`. The card's text sits on the right; when the
cover has a person on its right, set `"textSide": "left"` in `talks.json`: the text moves to the left and
the whole photo is fitted to its right (the link-preview card follows).

## Build and deploy

The site lives at **https://cjmin.me** on Cloudflare Pages (project `cjmin`, domain DNS on
Cloudflare, registered at Porkbun). Build, then upload `dist/` with Wrangler (needs Node 20+):

```bash
npm run build
npx wrangler pages deploy dist --project-name cjmin --branch main
```

Pushing to `main` does **not** update cjmin.me; run the two commands above. The push only
refreshes cjongmin.github.io through GitHub Actions ([deploy.yml](.github/workflows/deploy.yml)),
which now forwards every address to the same one on cjmin.me
([scripts/github_redirect.mjs](scripts/github_redirect.mjs)) and keeps `app-ads.txt` as a real file.

www.cjmin.me is forwarded to cjmin.me by a small Worker,
[cloudflare/www-redirect](cloudflare/www-redirect/worker.js) (deploy from that folder with
`npx wrangler deploy`).

`npm run build` type-checks, bundles, and prerenders the page into
`dist/index.html` ([scripts/prerender.mjs](scripts/prerender.mjs)), so search
engines and link previews see the content without running JavaScript. It also
writes each talk post's own page, `sitemap.xml`, `robots.txt` and `404.html`. The talk post view
is a separate chunk that loads only when a post is opened.

## App pages

The apps' support and privacy pages are plain HTML files, copied into the build as they are:

| Address | File |
|---|---|
| `cjmin.me/app/pickcam/` | [public/app/pickcam/index.html](public/app/pickcam/index.html) |
| `cjmin.me/app/nureumkkot/` | [public/app/nureumkkot/index.html](public/app/nureumkkot/index.html) |
| `cjmin.me/app/ttakidaero/` | [public/app/ttakidaero/index.html](public/app/ttakidaero/index.html) |
| `cjmin.me/app/hug_kaist/` | [public/app/hug_kaist/index.html](public/app/hug_kaist/index.html) (HUG KAIST, the club app; `?lang=ko#delete-ko` is the account deletion link given to Google Play) |

Edit the file, then build and deploy as above. The first two started as copies of
cjongmin.github.io/pickcam-site/ and cjongmin.github.io/nureumkkot-site/, which still answer
until the App Store listings point here. Cloudflare's email obfuscation rewrites the `mailto:`
links on the live pages; a small script turns them back in the browser. The HUG KAIST page is wrapped in `<!--email_off-->` so its
address stays plain text for store reviewers and readers without JavaScript.

## Gallery

Each folder in [gallery/](gallery/README.md) is a photo album, shown at `cjmin.me/gallery/<folder>/`, with up to
three photos on the home page. The original photos stay out of git because they carry GPS and full resolution:
[scripts/build_gallery.py](scripts/build_gallery.py) (Pillow, pillow-heif) publishes upright sRGB WebP copies with no
metadata to `public/gallery/` and writes `src/data/gallery.json` and `gallery-home.json`. Run it after changing an album, then build and deploy.

The gallery, each album and each photo have a share button ([src/components/ShareButton.tsx](src/components/ShareButton.tsx)): the system share sheet on phones, a copied link elsewhere. A photo's link is its album's address with `#<photo id>`.

Each photo in an album has a heart ([src/components/PhotoLikes.tsx](src/components/PhotoLikes.tsx)). Anyone can tap it,
and every tap counts, up to a daily number per person and photo. The counts are kept by a Cloudflare Worker at
`cjmin.me/api/likes` that is not in this repository.

## Short links

[public/_redirects](public/_redirects) holds the site's redirects (Cloudflare Pages applies them):

| Address | Goes to |
|---|---|
| `cjmin.me/cv` | the latest CV PDF |
| `cjmin.me/poster/<venue><year>/<paper-title>` | that poster's PDF, e.g. `/poster/emnlp2026/fork-merge-decoding` |
| `cjmin.me/talks` | the Talks section of the home page |
| `cjmin.me/talks/emnlp-2026-fork-merge/`, … | the posts' first addresses, now `/talks/1/`, … |

Use `302` for a short link whose target may change (a QR code on a poster), `301` for an
address that moved for good. Add a poster link when its PDF goes into `public/publications/`.

## Notes

- CSS sizes are written in px but compiled to rem ([postcss.config.js](postcss.config.js)).
  The root font size is 90% on laptops and desktops (from 1024px wide) and grows again on very
  wide screens ([src/index.css](src/index.css)), so the whole page scales with it, up to 1.5× on a
  4K monitor at 100% zoom.
- `public/app-ads.txt` is the AdMob publisher record for the apps and must stay at the site root.
- Images are WebP, sized to how large they are drawn. Inter loads without blocking the first
  paint, and animations use framer-motion's `LazyMotion` with `m.*` components (a plain
  `motion.*` component throws under `strict`). Lighthouse: 99 / 100 / 100 / 100 on mobile.
