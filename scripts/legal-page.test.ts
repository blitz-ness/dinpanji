import { describe, expect, it } from 'vitest';

import { legalPage, linkTarget, markdownToHtml, readMarkdown } from './legal-page';

describe('the privacy and terms pages', () => {
  it('turns headings, paragraphs and lists into HTML', () => {
    const html = markdownToHtml('# Title\n\nOne line\nand the next.\n\n- **First:** a\n  b\n- Second');
    expect(html).toBe(
      '<h1>Title</h1>\n<p>One line and the next.</p>\n<ul>\n<li><strong>First:</strong> a b</li>\n<li>Second</li>\n</ul>',
    );
  });

  it('keeps code as text and escapes HTML', () => {
    expect(markdownToHtml('Ask for `drive.file` <b>&</b>')).toBe('<p>Ask for <code>drive.file</code> &lt;b&gt;&amp;&lt;/b&gt;</p>');
  });

  it('points repository files at GitHub and drops anything but https', () => {
    expect(linkTarget('CHANGELOG.md')).toBe('https://github.com/blitz-ness/sirel/blob/main/CHANGELOG.md');
    expect(linkTarget('https://example.com/a')).toBe('https://example.com/a');
    expect(linkTarget('javascript:alert(1)')).toBeNull();
    expect(linkTarget('../secret')).toBeNull();
    expect(markdownToHtml('[x](javascript:alert(1))')).toBe('<p>x)</p>');
  });

  it.each([
    ['PRIVACY.md', 'Privacy policy'],
    ['TERMS.md', 'Terms of service'],
  ])('builds %s whole, with every section', (file, title) => {
    const markdown: string = readMarkdown(file);
    const page = legalPage(markdown);
    const sections = markdown.split('\n').filter((line: string) => line.startsWith('## ')).length;
    expect(page.match(/<h2>/g)).toHaveLength(sections);
    expect(page).toContain(`<title>${title} · Sirel</title>`);
    expect(page).not.toMatch(/\*\*|\]\(/);
  });
});
