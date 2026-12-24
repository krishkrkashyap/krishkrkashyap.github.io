# krishkrkashyap.github.io

Personal site of **Krish Kumar (krishkrkashyap)** — AI Engineer in Ahmedabad, India.

Live at **[krishkrkashyap.github.io](https://krishkrkashyap.github.io)**

| Page | What it is |
|---|---|
| [`/`](https://krishkrkashyap.github.io) | Portfolio, generated as plain HTML with a canvas and scroll layer on top |
| [`/resume.html`](https://krishkrkashyap.github.io/resume.html) | Static résumé — generated, no JS required |
| [`/blog/`](https://krishkrkashyap.github.io/blog/) | Engineering write-ups |
| [`/photos.html`](https://krishkrkashyap.github.io/photos.html) | Photo gallery with `ImageObject` schema |

## How it's built

No framework, no build step beyond one Node script. Every page is generated, and
the homepage motion is vanilla JS (`script.js`) with no dependencies.

```
data.js       single source of truth — bio, experience, skills, projects, contact
home.js       homepage template and featured project copy
home-head.tpl  homepage <head>: meta tags and structured data
posts.js      blog post content
photos.json   gallery manifest
build-seo.js  generates index.html, resume.html, blog/*.html, photos.html, sitemap.xml
build-cards.py  draws the picture shown when an article is shared (optional)
```

Regenerate the static pages after editing any source file:

```bash
node build-seo.js
```

`index.html` is output, so edit `home.js` and never the file itself. The command also writes `resume.html`, `blog/index.html`, one page per post, `photos.html`, and a
`sitemap.xml` carrying image entries.

## Why the static pages exist

Googlebot executes JavaScript, but many other crawlers do not. Every page here, the homepage
included, carries its full text in the HTML, and scripts only add motion and small demos.

## Structured data

A single `Person` entity is declared once in `index.html` as a JSON-LD `@graph`
(`Person` + `WebSite` + `ProfilePage`) with a stable `@id`. Every other generated page —
each blog post, the résumé, the gallery — references that same `@id` as its author rather
than redeclaring the person, so the pages reinforce one entity instead of looking like
several different people with the same name.

`sameAs` links the GitHub, LinkedIn, X, Instagram, Facebook and Pinterest profiles.

## Notes

- `google*.html` is the Search Console verification file. **Don't delete it** — removing it revokes verification.
- Source photos stay local; only resized, SEO-named derivatives are committed.
- `robots.txt` deliberately allows `Google-Extended` and the AI crawlers.

---

MIT licensed where applicable. Photographs and written content © Krish Kumar.
