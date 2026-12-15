// Writes one static HTML page per published article to articles/<slug>.html.
// Runs after scripts/generate-posts-json.mjs (see "build:posts" in package.json) and reads content/posts.json.
// The pages hold the full article text in the HTML, so search engines do not need JavaScript to read it.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const SITE = "https://guyhaik.com";
const OUT_DIR = path.join(root, "articles");

// Same list as scripts/post.js: no Article structured data for these.
const NO_ARTICLE_SCHEMA = new Set(["how-to-practice-guitar", "what-to-expect-private-guitar-lesson"]);

// markdown.js is a browser module without imports. It is loaded from a data URL so it works
// whatever the package "type" is.
const markdownSource = await readFile(path.join(root, "scripts", "markdown.js"), "utf8");
const { renderMarkdown } = await import(`data:text/javascript;base64,${Buffer.from(markdownSource).toString("base64")}`);

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const formatDate = (value) =>
  new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric" }).format(new Date(value));

const displayTags = (tags) => (Array.isArray(tags) ? tags.filter((tag) => !String(tag).startsWith("cat-")) : []);

function renderPage(post) {
  const url = `${SITE}/articles/${post.slug}.html`;
  const title = escapeHtml(post.title);
  const description = escapeHtml(
    post.summary || "An article from Guy Haik on psychology, philosophy, spirituality, and meaningful change.",
  );
  const tags = displayTags(post.tags)
    .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
    .join("");
  const hasImage = existsSync(path.join(root, `post-img-${post.slug}.svg`));
  const hero = hasImage
    ? `\n      <figure class="post-hero"><img src="post-img-${encodeURIComponent(post.slug)}.svg" alt="" width="1200" height="630" /></figure>`
    : "";

  let schema = "";
  if (!NO_ARTICLE_SCHEMA.has(post.slug) && post.publishedAt && !String(post.publishedAt).startsWith("1970")) {
    const data = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: post.title,
      datePublished: String(post.publishedAt).slice(0, 10),
      author: { "@type": "Person", "@id": `${SITE}/#person`, name: "Guy Haik", url: `${SITE}/` },
      mainEntityOfPage: url,
      inLanguage: "en",
    };
    if (post.summary) data.description = post.summary;
    schema = `\n    <script type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <!-- Google tag (gtag.js) -->
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-VDTBDC1KQX"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }); gtag('js', new Date());
      gtag('config', 'G-VDTBDC1KQX');
    </script>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <base href="/" />
    <title>${title} | Guy Haik</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${url}" />
    <link rel="icon" href="favicon.svg" type="image/svg+xml" />
    <link rel="shortcut icon" href="favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous" />
    <link rel="stylesheet" href="styles/main.css" />
    <style>
      .post-hero { max-width: 800px; margin: 0 auto 2.5rem auto; }
      .post-hero img { display: block; width: 100%; height: auto; border-radius: 18px; border: 1px solid var(--line); }
    </style>${schema}
  </head>
  <body>
    <div class="page-shell">
      <header id="site-header"></header>
      <main class="page">
        <article id="post-view" class="post-view">
          <header class="post-header">
            <p class="eyebrow">Blog Post</p>
            <h1>${title}</h1>
            <div class="post-meta">
              <span class="meta-text">${formatDate(post.publishedAt)}</span>
              <span class="meta-text">${escapeHtml(post.author || "Guy Haik")}</span>
            </div>
            <div class="tag-row">${tags}</div>
          </header>${hero}
          <div class="rich-copy">${renderMarkdown(post.body)}</div>
        </article>
      </main>
      <footer id="site-footer"></footer>
    </div>
    <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js" crossorigin="anonymous"></script>
    <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" crossorigin="anonymous"></script>
    <script type="module">
      import { initSite } from "./scripts/site.js";
      initSite("");
      window.addEventListener("load", () => {
        if (typeof window.renderMathInElement === "function") {
          window.renderMathInElement(document.getElementById("post-view"), {
            delimiters: [
              { left: "$$", right: "$$", display: true },
              { left: "$", right: "$", display: false },
              { left: "\\\\(", right: "\\\\)", display: false },
              { left: "\\\\[", right: "\\\\]", display: true },
            ],
            throwOnError: false,
          });
        }
      });
    </script>
  </body>
</html>
`;
}

const posts = JSON.parse(await readFile(path.join(root, "content", "posts.json"), "utf8")).filter(
  (post) => !post.draft && post.slug,
);
await mkdir(OUT_DIR, { recursive: true });
for (const post of posts) {
  await writeFile(path.join(OUT_DIR, `${post.slug}.html`), renderPage(post), "utf8");
}
console.log(`Wrote ${posts.length} article pages to articles/.`);
