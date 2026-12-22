import { escapeCsvCell, escapeHtml, sanitizeFilename } from './security';
import { exportThemeAsCss } from './themes';
import { MarkdownSerializer } from './serializer';
import type { MarkdownConfig, ParsedDocument, TableCell } from './types';

const serializer = new MarkdownSerializer();

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const safeName = sanitizeFilename(filename);
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

export async function copyRichHtmlToClipboard(html: string, plainText: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        }),
      ]);
      return true;
    } catch {
      // fallback
    }
  }
  return copyTextToClipboard(plainText);
}

export function buildStandaloneHtml(doc: ParsedDocument, config: MarkdownConfig, title = 'Document'): string {
  const bodyHtml = serializer.toHtml(doc, config);
  const themeCss = exportThemeAsCss(config);
  const safeTitle = escapeHtml(title);
  const safeLang = escapeHtml(config.language);
  return `<!doctype html>
<html lang="${safeLang}" dir="${config.direction === 'rtl' ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css" />
  <style>
${themeCss}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: clamp(16px, 4vw, 48px) clamp(14px, 4vw, 32px);
      background: var(--md-bg);
      color: var(--md-ink);
      font-family: var(--md-font-body);
      font-size: clamp(14px, var(--md-font-size), 22px);
      line-height: var(--md-line-height);
      overflow-wrap: anywhere;
    }
    article { max-width: var(--md-measure); margin: 0 auto; width: 100%; }
    h1, h2, h3, h4, h5, h6 { font-family: var(--md-font-display); color: var(--md-heading); line-height: 1.25; }
    pre { max-width: 100%; background: var(--md-code-bg); padding: 12px 14px; border-radius: 8px; overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid var(--md-border); }
    code { font-family: var(--md-font-mono); font-size: 0.88em; }
    p code, li code { overflow-wrap: anywhere; word-break: break-word; }
    table { width: 100%; border-collapse: collapse; margin: 1.2em 0; overflow-wrap: normal; word-break: normal; }
    th, td { border-bottom: 1px solid var(--md-border); padding: 8px 10px; text-align: left; overflow-wrap: break-word; word-break: normal; }
    th { font-weight: 600; background: var(--md-surface); white-space: nowrap; }
    blockquote, .callout { border: 1px solid var(--md-border); background: var(--md-surface); padding: 12px 14px; border-radius: 8px; margin: 1em 0; overflow-x: auto; }
    img, video, svg, iframe { max-width: 100%; height: auto; border-radius: 6px; }
    .katex-display { overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch; padding: 0.35em 0; }
    a { color: var(--md-accent); }
    .md-blocked-link { text-decoration: line-through; opacity: 0.7; cursor: not-allowed; }
    .md-blocked-media { display: inline-block; padding: 8px 12px; border: 1px solid var(--md-border); border-radius: 6px; font-size: 0.85em; opacity: 0.75; }
    mark { background: var(--md-mark-bg); color: var(--md-mark-ink); padding: 0 3px; border-radius: 3px; }
    @media (max-width: 767px) {
      h1 { font-size: 1.75em; }
      h2 { font-size: 1.35em; }
      h3 { font-size: 1.15em; }
      table { display: block; overflow-x: auto; -webkit-overflow-scrolling: touch; }
      th, td { padding: 7px 10px; font-size: 0.92em; }
      td { max-width: 240px; }
      tfoot td { white-space: nowrap; }
    }
    @media print { body { padding: 0; } table { display: table; } }
  </style>
</head>
<body>
  <article>
${bodyHtml}
  </article>
</body>
</html>`;
}

export function tableToCsv(headers: TableCell[], rows: TableCell[][]): string {
  const head = headers.map((h) => escapeCsvCell(h.raw)).join(',');
  const body = rows.map((r) => r.map((c) => escapeCsvCell(c.raw)).join(','));
  return [head, ...body].join('\n');
}

export function tableToTsv(headers: TableCell[], rows: TableCell[][]): string {
  const clean = (s: string) => s.replace(/[\t\r\n]/g, ' ');
  const head = headers.map((h) => clean(h.raw)).join('\t');
  const body = rows.map((r) => r.map((c) => clean(c.raw)).join('\t'));
  return [head, ...body].join('\n');
}

export function tableToJson(headers: TableCell[], rows: TableCell[][]): string {
  const keys = headers.map((h, i) => h.raw.trim() || `col_${i + 1}`);
  const objs = rows.map((row) => {
    const o: Record<string, string> = {};
    keys.forEach((k, i) => {
      o[k] = row[i]?.raw ?? '';
    });
    return o;
  });
  return JSON.stringify(objs, null, 2);
}

export function tableToMarkdown(headers: TableCell[], rows: TableCell[][]): string {
  const head = `| ${headers.map((h) => h.raw).join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((r) => `| ${r.map((c) => c.raw).join(' | ')} |`);
  return [head, sep, ...body].join('\n');
}
