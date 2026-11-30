import { loadPostBySlug, renderFullPost } from "./blog-data.js";
import { initSite, setStatus } from "./site.js";

const MAX_MATH_RENDER_WAIT_MS = 4000;

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function renderMath(container) {
  const deadline = Date.now() + MAX_MATH_RENDER_WAIT_MS;
  while (typeof window.renderMathInElement !== "function" && Date.now() < deadline) {
    await wait(50);
  }

  if (typeof window.renderMathInElement !== "function") {
    console.warn("KaTeX auto-render did not load; leaving math as plain text.");
    return;
  }

  window.renderMathInElement(container, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "$", right: "$", display: false },
      { left: "\\(", right: "\\)", display: false },
      { left: "\\[", right: "\\]", display: true },
    ],
    throwOnError: false,
  });
}


// Posts that should not get Article structured data (off-topic for the site's main subject).
const NO_ARTICLE_SCHEMA = new Set([
  "how-to-practice-guitar",
  "what-to-expect-private-guitar-lesson",
]);

function addArticleSchema(post, slug) {
  if (NO_ARTICLE_SCHEMA.has(slug) || !post.publishedAt || post.publishedAt.startsWith("1970")) {
    return;
  }

  const url = `https://guyhaik.com/post.html?slug=${encodeURIComponent(slug)}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    datePublished: post.publishedAt.slice(0, 10),
    author: { "@type": "Person", "@id": "https://guyhaik.com/#person", name: "Guy Haik", url: "https://guyhaik.com/" },
    mainEntityOfPage: url,
    inLanguage: "en",
  };
  if (post.summary) {
    data.description = post.summary;
  }

  const tag = document.createElement("script");
  tag.type = "application/ld+json";
  tag.textContent = JSON.stringify(data);
  document.head.appendChild(tag);
}

async function initPostPage() {
  initSite("");

  const status = document.getElementById("post-status");
  const container = document.getElementById("post-view");
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("slug");

  if (!slug) {
    setStatus(status, "No blog post was specified.", "error");
    return;
  }

  try {
    const post = await loadPostBySlug(slug);
    document.title = `${post.title} | Guy Haik`;
    container.innerHTML = renderFullPost(post);
    addArticleSchema(post, slug);
    await renderMath(container);
  } catch (error) {
    console.error(error);
    setStatus(status, error.message, "error");
  }
}

initPostPage();
