/**
 * Turns PRIVACY.md and TERMS.md into plain web pages, published with the web
 * app at /<repo>/privacy/ and /<repo>/terms/ (docs/web-app.md). Google's
 * sign-in setup asks for both addresses, and a static page reads without the
 * app's scripts.
 *
 *   node scripts/legal-page.js PRIVACY.md dist/privacy/index.html
 *
 * It understands the little Markdown the policy uses: # and ## headings,
 * paragraphs, "- " lists with indented continuation lines, **bold**, `code`
 * and [links](address). A link to another file in the repository points at
 * that file on GitHub.
 */
const fs = require('node:fs');
const path = require('node:path');

const REPO = 'https://github.com/blitz-ness/sirel';

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** An address as the page should use it: repository files open on GitHub, anything else but https is dropped. */
function linkTarget(href) {
  if (/^https:\/\//.test(href)) return href;
  if (/^[\w./-]+$/.test(href) && !href.startsWith('/') && !href.includes('..')) return `${REPO}/blob/main/${href}`;
  return null;
}

/** Bold, code and links inside one block of text. */
function inline(text) {
  const parts = text.split(/(`[^`]*`)/);
  return parts
    .map((part) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 1) return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      let html = escapeHtml(part);
      html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
        const target = linkTarget(href.replace(/&amp;/g, '&'));
        return target ? `<a href="${escapeHtml(target)}">${label}</a>` : label;
      });
      return html;
    })
    .join('');
}

/** The policy's Markdown as HTML for the page's body. */
function markdownToHtml(markdown) {
  const out = [];
  let paragraph = [];
  let items = null;
  let item = null;

  const flushParagraph = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (item) items.push(item);
    if (items) out.push(`<ul>\n${items.map((i) => `<li>${inline(i.join(' '))}</li>`).join('\n')}\n</ul>`);
    items = null;
    item = null;
  };

  for (const raw of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    } else if (line.startsWith('- ')) {
      flushParagraph();
      if (!items) items = [];
      if (item) items.push(item);
      item = [line.slice(2).trim()];
    } else if (item && /^\s+\S/.test(line)) {
      item.push(line.trim());
    } else if (line.trim() === '') {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  flushList();
  return out.join('\n');
}

/** The page's title: its first heading, such as "Privacy policy". */
function pageTitle(markdown) {
  const heading = /^# (.+)$/m.exec(markdown);
  return heading ? heading[1].trim() : 'Sirel';
}

/** The whole page, with the app's name and a link back to the web app. */
function legalPage(markdown) {
  const title = escapeHtml(pageTitle(markdown));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Sirel</title>
<style>
  :root { color-scheme: light dark; --text: #1f1d2b; --muted: #5d5a70; --link: #0f766e; --line: #e4e1ef; --bg: #fbfaff; }
  @media (prefers-color-scheme: dark) { :root { --text: #ecebf5; --muted: #a9a6bd; --link: #5eead4; --line: #2e2b3d; --bg: #14121c; } }
  body { margin: 0; background: var(--bg); color: var(--text); font: 17px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 44rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
  nav a { color: var(--muted); text-decoration: none; font-size: 0.95rem; }
  h1 { font-size: 2rem; line-height: 1.2; margin: 1.5rem 0 0.5rem; }
  h2 { font-size: 1.25rem; margin: 2.25rem 0 0.5rem; padding-top: 1.25rem; border-top: 1px solid var(--line); }
  a { color: var(--link); }
  ul { padding-left: 1.25rem; }
  li { margin: 0.5rem 0; }
  code { font-size: 0.9em; padding: 0.1em 0.3em; border-radius: 4px; background: var(--line); }
</style>
</head>
<body>
<main>
<nav><a href="../">← Sirel</a></nav>
${markdownToHtml(markdown)}
</main>
</body>
</html>
`;
}

/** A Markdown file from the repository, as text. */
function readMarkdown(file) {
  return fs.readFileSync(file, 'utf8');
}

if (require.main === module) {
  const [from, to] = process.argv.slice(2);
  if (!from || !to) throw new Error('usage: node scripts/legal-page.js FROM.md TO.html');
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, legalPage(readMarkdown(from)));
  console.log(`Wrote ${to}`);
}

module.exports = { markdownToHtml, legalPage, linkTarget, pageTitle, readMarkdown };
