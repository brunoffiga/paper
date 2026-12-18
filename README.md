# Governing incompleteness

**Live:** [contradado.com.br](https://contradado.com.br), the full text in HTML, with the PDF to download

[Figueiredo, B.F.](https://orcid.org/0009-0005-4742-1093) (2026), "Governing incompleteness: coordinative adequacy and the limits of computational observation", *Kybernetes*, Vol. 55 No. 11, pp. 4956-4967. [doi:10.1108/K-06-2026-1700](https://doi.org/10.1108/K-06-2026-1700)

The paper asks when representational incompleteness becomes an organizational coordination problem. It develops *coordinative adequacy* as a second-order, regime-level criterion for evaluating computational observation regimes: incompleteness matters when task-relevant loss makes different states decision-equivalent and authorized use makes that loss consequential for affected parties. A retrospective application to the Post Office Horizon case probes the argument's diagnostic reach.

---

## A template for single-article sites

This repository is also a small, reusable template: one page that is one article, and almost nothing else. Use it to give a paper of yours its own address.

- The page is the article: the full text as plain HTML, with abstract, contents, figures, tables and references. Search engines, Google Scholar and AI agents can read every word without running JavaScript.
- Quiet tools: the logo travels away with the page and four small tools settle into a floating island at the top: **Contents** (on narrower screens), **Cite**, **Download PDF** and **light/dark**. *Cite* opens a panel with APA 7, Emerald (Harvard), ABNT and BibTeX (with copy buttons) and `.bib` / `.ris` files for reference managers; *Contents* opens the section list. Panels close with the close button, Esc, a tap outside, or by pulling their title bar down. On phones the island steps aside while you read down and returns when you scroll up. Without JavaScript, *Contents* jumps to the section list and *Cite* is not shown (the citation metadata in the page head still serves reference managers).
- Comfortable reading on any screen: a readable line length, wide tables scroll sideways on phones, figures scale to the screen. On wide screens the contents sit in the left margin and mark the section being read.
- Light and dark: follows the system until the reader picks one with the island's button (remembered on that device, applied before the page paints). Figures sit on the paper by day and on a light plate at night. Prints cleanly (tools, contents and citation panel are left out), respects reduced motion, has a skip link and keeps keyboard focus visible.
- Made to be found: Google Scholar (Highwire Press) tags with `citation_pdf_url`, `citation_fulltext_html_url` and one `citation_reference` per reference; Dublin Core; Open Graph; Schema.org JSON-LD (`ScholarlyArticle` with its issue, volume and journal and the list of works it cites, plus `WebSite` and `Organization` for the site name and logo); `sameAs` links that tie the article and its author to the same records elsewhere (DOI, Wikidata, OpenAlex, ORCID); `sitemap.xml`, open `robots.txt`, `llms.txt`, and a GitHub Action that notifies IndexNow (Bing and others) after each deployment.
- Static and self-contained: no build step, no framework, no analytics, no cookies, no third-party requests. Two small scripts (the saved light/dark choice; the island, panels, copy buttons and contents highlight); the page works without them.

### Make it yours

1. **Copy the repository**: *Use this template*, fork it, or download the ZIP.
2. **Check what you may post.** For a subscription article, most publishers let authors post the *accepted manuscript* on a personal site, but not the publisher's typeset PDF. Read your publisher's author-rights page and put the required licence and DOI statement on the page and on the first page of your PDF.
3. **Replace the content.** Everything that belongs to this article lives in `docs/`:

   | File | What to change |
   |---|---|
   | `index.html` | The `<head>`: title, description, `citation_*` tags (including one `citation_reference` per reference), `DC.*`, Open Graph and the JSON-LD block (with `sameAs` links and the `citation` list). The body: front matter, licence notice, citation formats, abstract, contents, sections, figures, tables, references, and the PDF's download name. |
   | `governing-incompleteness.pdf` | Your PDF. If you rename it, update the references to the old name. |
   | `governing-incompleteness.bib`, `.ris` | Your citation for reference managers. |
   | `assets/img/figure-*.webp` | Your figures. |
   | `assets/img/logo.png` | Your logo or wordmark: a transparent PNG, about 108 px tall. The page paints it in the brand colour of each theme (it is used as a mask), so one file serves light and dark. |
   | `assets/img/logo-dark.png` | The same logo in the dark-theme colour, used only by `404.html`. |
   | `favicon.ico` (16, 32 and 48 px), `assets/img/icon-192.png`, `assets/img/apple-touch-icon.png` | Your icons, square, with the mark bold enough to read at 16 px. `favicon.ico` has a transparent background; the two PNGs are opaque (iOS fills transparency with black). Google shows the home page's icon beside your results; keep these file names, since Google prefers a stable icon address. |
   | `assets/img/logo-512.png` | Your logo, 512 × 512, named in the `Organization` part of the JSON-LD (Google may show it as your logo). |
   | `assets/img/og.png` | Link-preview image, 1200 × 630. |
   | `404.html` | Title and logo text. |
   | `llms.txt` | A short, factual description of your article. |
   | `sitemap.xml`, `robots.txt` | Your domain. |
   | `CNAME` | Your custom domain, or delete the file if you don't use one. |
   | `965ea759f7119a47be09bb9630d7d6e6.txt` | [IndexNow](https://www.indexnow.org) key for this site. Delete it, or create your own: a `.txt` file whose name and content are the same key. The IndexNow workflow finds it by itself. |
   | `assets/css/site.css` | Optional: the colors at the top (`--paper`, `--ink`, `--brand`), light and dark. |
   | `CITATION.cff` (repository root) | Your article's citation. GitHub shows it as *Cite this repository*. |

   Shortcut: search the project for `contradado.com.br`, `Contradado` and `governing-incompleteness`. Every match is something to replace.

   If you edit `site.css`, `site.js` or `theme.js`, change the `?v=` value after them in `index.html` (any new value), so browsers fetch the new files.

4. **Check the PDF's internal title** (document properties). Browser tabs and search results show it, and publisher proofs often carry a file code instead of the article title.
5. **Preview locally**: open `docs/index.html`, or serve the folder:

   ```
   python3 -m http.server 8000 -d docs
   ```

6. **Publish with GitHub Pages**: *Settings → Pages → Deploy from a branch*, branch `main`, folder `/docs`. For a custom domain, follow GitHub's guide [Managing a custom domain for your GitHub Pages site](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

   Without a custom domain the site lives at `https://USER.github.io/REPO/`: use that address in the metadata, `sitemap.xml` and `robots.txt`, and in `404.html` change `/assets/...` and `href="/"` to include `/REPO/`.

7. **Tell search engines.** In [Google Search Console](https://search.google.com/search-console), add your domain, submit `sitemap.xml` and use *URL Inspection → Request indexing* on the home page (also after changing the title, description or icon). In [Bing Webmaster Tools](https://www.bing.com/webmasters), import the site from Search Console. From then on, `.github/workflows/indexnow.yml` notifies Bing and the other IndexNow engines after every deployment that changes `docs/`; Google does not use IndexNow.

8. **Keep the record current.** When the journal assigns the article to an issue, update volume, issue and pages together, copied from the publisher's article page (early-view articles often carry provisional pages, such as 1-12, that change with the issue): the `citation_volume`, `citation_issue`, `citation_firstpage` and `citation_lastpage` tags, `DC.source`, the JSON-LD (`isPartOf`, `pageStart`, `pageEnd`), the four formats in the *Cite* panel, `.bib`, `.ris`, `CITATION.cff`, `llms.txt` and the citation at the top of this README. When the article and its author get records elsewhere (Wikidata, OpenAlex), add their addresses to the `sameAs` lists in the JSON-LD.

### How it is built

```
docs/
  index.html            the article: metadata + full text
  404.html              minimal not-found page
  assets/css/site.css   styles (light, dark, print)
  assets/js/theme.js    applies a saved light/dark choice before the page paints
  assets/js/site.js     optional extras: the island, contents and citation panels, copy buttons, contents highlight, theme button
  assets/img/           logo, figures, icons, preview image
  governing-incompleteness.pdf  .bib  .ris
  robots.txt  sitemap.xml  llms.txt  CNAME  .nojekyll  favicon.ico
.github/workflows/
  indexnow.yml          after each deployment, sends the sitemap's URLs to IndexNow
```

## License

The site code (HTML, CSS and JavaScript) is released under the [MIT License](LICENSE): copy it, adapt it and use it for your own articles.
The MIT License does not cover the article text (PDF and HTML), its figures, or the Contradado name and logo. The article text is the author accepted manuscript, under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/); the version of record is published by Emerald Publishing Limited, [doi:10.1108/K-06-2026-1700](https://doi.org/10.1108/K-06-2026-1700).
