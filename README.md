# Governing incompleteness

**Live:** [contradado.com.br](https://contradado.com.br) · full text in HTML: [contradado.com.br/article/](https://contradado.com.br/article/)

[Figueiredo, B.F.](https://orcid.org/0009-0005-4742-1093) (2026), "Governing incompleteness: coordinative adequacy and the limits of computational observation", *Kybernetes*, Emerald Publishing Limited. [doi:10.1108/K-06-2026-1700](https://doi.org/10.1108/K-06-2026-1700)

The paper asks when representational incompleteness becomes an organizational coordination problem. It develops *coordinative adequacy* as a second-order, regime-level criterion for evaluating computational observation regimes: incompleteness matters when task-relevant loss makes different states decision-equivalent and authorized use makes that loss consequential for affected parties. A retrospective application to the Post Office Horizon case probes the argument's diagnostic reach.

---

## A template for single-article sites

This repository is also a small, reusable template: one page that opens one PDF, and almost nothing else. Use it to give a paper of yours its own address.

- Opens straight into the document: continuous reading, zoom, search, text selection, full screen where the browser allows it, download.
- Two quiet islands: as the page scrolls, the logo travels away and the actions settle into a floating island at the top (search expands from it); pages and zoom sit in a second island at the bottom.
- Works on phones and tablets: pinch and double-tap zoom that spring back to the reading size (the zoom buttons appear from tablet size up); both islands step aside while reading and return when scrolling up or with a tap.
- In-page search is turned off on iPhone and iPad, where the iOS keyboard and viewport made it unreliable. To try it there anyway, set `SEARCH_ON_IOS = true` at the top of `app.js`.
- Made to be found: Google Scholar (Highwire Press) tags, Dublin Core, Open Graph, Schema.org `ScholarlyArticle` JSON-LD, `sitemap.xml`, open `robots.txt`, `llms.txt`.
- The full text also lives as plain HTML at `/article/` (no JavaScript), so search engines, Google Scholar and AI agents can read every word. The reader page looks the same; the HTML version is linked from its metadata, the sitemap and `llms.txt`.
- Static and self-contained: no build step, no framework, no analytics, no cookies, no third-party requests. PDF.js is bundled.
- If JavaScript is off or the reader fails, a direct link to the PDF is shown.

### Make it yours

1. **Copy the repository**: *Use this template*, fork it, or download the ZIP.
2. **Check what you may post.** For a subscription article, most publishers let authors post the *accepted manuscript* on a personal site, but not the publisher's typeset PDF. Read your publisher's author-rights page and put the required licence and DOI statement on the first page of your PDF.
3. **Replace the content.** Everything that belongs to this article lives in `docs/`:

   | File | What to change |
   |---|---|
   | `governing-incompleteness.pdf` | Your PDF. If you rename it, update the references to the old name. |
   | `assets/img/logo.png` | Your logo or wordmark (transparent PNG, about 108 px tall). |
   | `favicon.ico`, `assets/img/icon-192.png`, `assets/img/apple-touch-icon.png` | Your icons. |
   | `assets/img/og.png` | Link-preview image, 1200 × 630. |
   | `index.html` | The `<head>`: title, description, `citation_*` tags, `DC.*`, Open Graph and the JSON-LD block. In the body: the logo's `aria-label`, the hidden `<h1>` and `#about` block (citation and abstract, read by screen readers and crawlers that don't run JavaScript) and the download file name. |
   | `404.html` | Title and logo text. |
   | `article/index.html`, `article/figure-*.webp` | The full text as HTML: metadata in the `<head>`, then front matter, abstract, sections, figures, tables and references. |
   | `llms.txt` | A short, factual description of your article. |
   | `sitemap.xml`, `robots.txt` | Your domain. |
   | `CNAME` | Your custom domain, or delete the file if you don't use one. |
   | `965ea759f7119a47be09bb9630d7d6e6.txt` | [IndexNow](https://www.indexnow.org) key for this site. Delete it, or create your own key file. |
   | `assets/css/site.css` | Optional: the colors at the top (`--paper`, `--ink`, `--brand`). |
   | `CITATION.cff` (repository root) | Your article's citation. GitHub shows it as *Cite this repository*. |

   Shortcut: search the project for `contradado.com.br`, `Contradado` and `governing-incompleteness`. Every match is something to replace.

   If you edit `site.css`, `app.js` or `boot.js`, change the `?v=` value after them in `index.html` (any new value). Browsers then fetch the new files instead of mixing them with cached ones.

4. **Check the PDF's internal title** (document properties). Browser tabs and search results show it, and publisher proofs often carry a file code instead of the article title.
5. **Preview locally.** Serve the `docs` folder over HTTP; opening the file directly won't work:

   ```
   npx serve docs
   # or
   python3 -m http.server 8000 -d docs
   ```

6. **Publish with GitHub Pages**: *Settings → Pages → Deploy from a branch*, branch `main`, folder `/docs`. For a custom domain, follow GitHub's guide [Managing a custom domain for your GitHub Pages site](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

   Without a custom domain the site lives at `https://USER.github.io/REPO/`: use that address in the metadata, `sitemap.xml` and `robots.txt`, and in `404.html` change `/assets/...` and `href="/"` to include `/REPO/`.

### How it is built

```
docs/
  index.html            the page: metadata + reader interface
  article/              the full text as plain HTML (index.html + figures)
  404.html              minimal not-found page
  assets/js/app.js      reader logic (PDF.js viewer components, search, zoom, touch, keyboard)
  assets/js/boot.js     fallback link if the reader can't start
  assets/css/site.css   styles (reader)
  assets/css/article.css  styles (HTML full text)
  assets/vendor/pdfjs/  PDF.js 5.7.284, legacy build, with its LICENSE (.mjs files renamed to .js)
  assets/img/           logo, icons, preview image
  robots.txt  sitemap.xml  llms.txt  CNAME  .nojekyll  favicon.ico
```

Keyboard: `Ctrl/⌘+F` or `/` search (not on iPhone or iPad) · `+` `-` zoom · `1` reading size · `2` fit width · `0` fit page · `n` `p` or `←` `→` change page · `f` full screen · `Esc` close search · `Ctrl/⌘+P` opens the PDF for printing.
Links such as `/#page=5` open at that page.

## License

The site code (HTML, CSS and JavaScript) is released under the [MIT License](LICENSE): copy it, adapt it and use it for your own articles.
PDF.js is © Mozilla and contributors, under the Apache License 2.0 ([`docs/assets/vendor/pdfjs/LICENSE`](docs/assets/vendor/pdfjs/LICENSE)).
The MIT License does not cover the article text (PDF and HTML), its figures, or the Contradado name and logo. The article text is the author accepted manuscript, under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/); the version of record is published by Emerald Publishing Limited, [doi:10.1108/K-06-2026-1700](https://doi.org/10.1108/K-06-2026-1700).
