import { escapeHtml, isBlockedUrl, isExternalUrl, sanitizeCssColor, sanitizeHtml, sanitizeUrl } from './security';
import { renderMath } from './math';
import { highlightCode } from './highlighter';
import type { BlockNode, InlineNode, MarkdownConfig, ParsedDocument, TocItem } from './types';

export class MarkdownSerializer {
  toHtml(doc: ParsedDocument, config?: Partial<MarkdownConfig>): string {
    const profile = config?.securityProfile ?? 'balanced';
    const parts: string[] = [];

    for (const block of doc.blocks) {
      parts.push(this.renderBlockHtml(block, doc, profile, config));
    }

    return parts.filter(Boolean).join('\n');
  }

  private renderBlockHtml(
    block: BlockNode,
    doc: ParsedDocument,
    profile: MarkdownConfig['securityProfile'],
    config?: Partial<MarkdownConfig>,
  ): string {
    switch (block.type) {
      case 'heading': {
        const d = Math.min(6, Math.max(1, block.depth ?? 1));
        const idAttr = block.id ? ` id="${escapeHtml(block.id)}"` : '';
        return `<h${d}${idAttr}>${this.renderInlinesHtml(block.children ?? [], profile)}</h${d}>`;
      }
      case 'paragraph':
        return `<p>${this.renderInlinesHtml(block.children ?? [], profile)}</p>`;
      case 'blockquote':
        return `<blockquote>${(block.blocks ?? []).map((b) => this.renderBlockHtml(b, doc, profile, config)).join('\n')}</blockquote>`;
      case 'callout':
        return `<aside class="callout callout-${escapeHtml(block.calloutType ?? 'note')}" role="note"><strong>${escapeHtml(block.calloutTitle ?? (block.calloutType ?? 'note').toUpperCase())}</strong>${(block.blocks ?? []).map((b) => this.renderBlockHtml(b, doc, profile, config)).join('\n')}</aside>`;
      case 'container': {
        const inner = (block.blocks ?? []).map((b) => this.renderBlockHtml(b, doc, profile, config)).join('\n');
        const body = inner || (block.raw ? `<pre>${escapeHtml(block.raw)}</pre>` : '');
        const heading = block.containerArgs ? `<h4>${escapeHtml(block.containerArgs)}</h4>` : '';
        return `<section class="md-container md-container-${escapeHtml(block.containerName ?? 'box')}">${heading}${body}</section>`;
      }
      case 'hero': {
        const title = block.containerArgs ? `<h2>${escapeHtml(block.containerArgs)}</h2>` : '';
        const body = (block.blocks ?? []).map((b) => this.renderBlockHtml(b, doc, profile, config)).join('\n');
        return `<section class="md-hero">${title}${body}</section>`;
      }
      case 'list': {
        const tag = block.ordered ? 'ol' : 'ul';
        const startAttr = block.ordered && block.start && block.start !== 1 ? ` start="${block.start}"` : '';
        const items = (block.items ?? [])
          .map((item) => {
            const cb =
              item.checked !== undefined
                ? `<input type="checkbox" disabled${item.checked === true ? ' checked' : ''} /> `
                : '';
            const inner = (item.children ?? []).map((b) => this.renderBlockHtml(b, doc, profile, config)).join('');
            return `<li>${cb}${inner}</li>`;
          })
          .join('');
        return `<${tag}${startAttr}>${items}</${tag}>`;
      }
      case 'code': {
        const lang = block.codeMeta?.lang ?? '';
        const hl = highlightCode(block.raw ?? '', lang);
        return `<pre class="code-block" data-lang="${escapeHtml(hl.language)}"><code class="hljs language-${escapeHtml(hl.language)}">${hl.html}</code></pre>`;
      }
      case 'math': {
        const res = renderMath(block.raw ?? '', true, config?.customMacros);
        return `<div class="math-display"${block.label ? ` id="eq-${escapeHtml(block.label)}"` : ''}>${res.ok ? res.html : `<code>${escapeHtml(block.raw ?? '')}</code>`}</div>`;
      }
      case 'mermaid':
        return `<pre class="mermaid">${escapeHtml(block.raw ?? '')}</pre>`;
      case 'chart':
        return `<pre class="chart-data"><code>${escapeHtml(block.raw ?? '')}</code></pre>`;
      case 'table': {
        const td = block.tableData;
        if (!td) return '';
        const cap = td.caption ? `<caption>${escapeHtml(td.caption)}</caption>` : '';
        const thead = `<thead><tr>${td.headers
          .map((h, idx) => {
            const align = td.alignments[idx];
            const style = align ? ` style="text-align:${align === 'decimal' ? 'right' : align}"` : '';
            return `<th scope="col"${style}>${this.renderInlinesHtml(h.children, profile)}</th>`;
          })
          .join('')}</tr></thead>`;
        const tbody = `<tbody>${td.rows
          .map(
            (row) =>
              `<tr>${row
                .map((cell, idx) => {
                  if (cell.colSpan === 0 || cell.rowSpan === 0) return '';
                  const align = td.alignments[idx];
                  const attrs: string[] = [];
                  if (align) attrs.push(`style="text-align:${align === 'decimal' ? 'right' : align}"`);
                  if (cell.colSpan && cell.colSpan > 1) attrs.push(`colspan="${cell.colSpan}"`);
                  if (cell.rowSpan && cell.rowSpan > 1) attrs.push(`rowspan="${cell.rowSpan}"`);
                  return `<td${attrs.length ? ' ' + attrs.join(' ') : ''}>${this.renderInlinesHtml(cell.children, profile)}</td>`;
                })
                .join('')}</tr>`,
          )
          .join('')}</tbody>`;
        const tfoot = td.footer
          ? `<tfoot><tr>${td.footer.map((c) => `<td>${this.renderInlinesHtml(c.children, profile)}</td>`).join('')}</tr></tfoot>`
          : '';
        return `<table>${cap}${thead}${tbody}${tfoot}</table>`;
      }
      case 'definitionList':
        return `<dl>${(block.definitions ?? [])
          .map(
            (d) =>
              `<dt>${this.renderInlinesHtml(d.term, profile)}</dt>${d.descriptions
                .map((desc) => `<dd>${this.renderInlinesHtml(desc, profile)}</dd>`)
                .join('')}`,
          )
          .join('')}</dl>`;
      case 'hr':
        return block.text ? `<hr data-label="${escapeHtml(block.text)}" />` : '<hr />';
      case 'html':
        return sanitizeHtml(block.raw ?? '', profile);
      case 'toc':
        return this.renderTocHtml(doc.toc);
      case 'footnotes':
        return `<section id="footnotes" class="footnotes"><ol>${doc.footnotes
          .map((fn) => `<li id="fn-${escapeHtml(fn.id)}">${escapeHtml(fn.content)} <a href="#fnref-${escapeHtml(fn.id)}">↩</a></li>`)
          .join('')}</ol></section>`;
      case 'bibliography':
        return `<section id="references" class="bibliography"><ol>${doc.citations
          .map((c) => `<li id="ref-${escapeHtml(c.key)}">${escapeHtml(c.raw)}</li>`)
          .join('')}</ol></section>`;
      case 'frontmatter':
        return '';
      case 'gallery':
        return `<div class="md-gallery">${(block.galleryImages ?? [])
          .map(
            (img) => {
              const safe = sanitizeUrl(img.url, { allowDataImage: true });
              if (isBlockedUrl(safe)) {
                return `<figure><span class="md-blocked-media" title="Blocked unsafe image URL">${escapeHtml(img.alt || 'Image blocked')}</span></figure>`;
              }
              return `<figure><img src="${escapeHtml(safe)}" alt="${escapeHtml(img.alt)}" loading="lazy" referrerpolicy="no-referrer" />${img.caption ? `<figcaption>${escapeHtml(img.caption)}</figcaption>` : ''}</figure>`;
            },
          )
          .join('')}</div>`;
      case 'compare':
        return `<div class="md-compare">${(block.galleryImages ?? [])
          .map(
            (img) => {
              const safe = sanitizeUrl(img.url, { allowDataImage: true });
              if (isBlockedUrl(safe)) {
                return `<figure><span class="md-blocked-media" title="Blocked unsafe image URL">${escapeHtml(img.alt || 'Image blocked')}</span></figure>`;
              }
              return `<figure><img src="${escapeHtml(safe)}" alt="${escapeHtml(img.alt)}" loading="lazy" referrerpolicy="no-referrer" />${img.caption ? `<figcaption>${escapeHtml(img.caption)}</figcaption>` : ''}</figure>`;
            },
          )
          .join('')}</div>`;
      case 'media': {
        const safe = sanitizeUrl(block.mediaUrl);
        if (isBlockedUrl(safe)) {
          return `<figure class="md-media"><span class="md-blocked-link" title="Blocked unsafe URL">${escapeHtml(block.mediaTitle || 'Blocked media URL')}</span></figure>`;
        }
        return `<figure class="md-media"><a href="${escapeHtml(safe)}" rel="noopener noreferrer nofollow">${escapeHtml(block.mediaTitle || safe)}</a></figure>`;
      }
      default:
        return '';
    }
  }

  private renderInlinesHtml(nodes: InlineNode[], profile: MarkdownConfig['securityProfile']): string {
    return nodes
      .map((n) => {
        switch (n.type) {
          case 'text': return escapeHtml(n.value ?? '');
          case 'bold': return `<strong>${this.renderInlinesHtml(n.children ?? [], profile)}</strong>`;
          case 'italic': return `<em>${this.renderInlinesHtml(n.children ?? [], profile)}</em>`;
          case 'boldItalic': return `<strong><em>${this.renderInlinesHtml(n.children ?? [], profile)}</em></strong>`;
          case 'underline': return `<u>${this.renderInlinesHtml(n.children ?? [], profile)}</u>`;
          case 'strike': return `<del>${this.renderInlinesHtml(n.children ?? [], profile)}</del>`;
          case 'highlight': return `<mark>${this.renderInlinesHtml(n.children ?? [], profile)}</mark>`;
          case 'sub': return `<sub>${escapeHtml(n.value ?? '')}</sub>`;
          case 'sup': return `<sup>${escapeHtml(n.value ?? '')}</sup>`;
          case 'small': return `<small>${this.renderInlinesHtml(n.children ?? [], profile)}</small>`;
          case 'large': return `<span class="md-large">${this.renderInlinesHtml(n.children ?? [], profile)}</span>`;
          case 'smallCaps': return `<span class="md-small-caps">${escapeHtml(n.value ?? '')}</span>`;
          case 'code': return `<code>${escapeHtml(n.value ?? '')}</code>`;
          case 'kbd': return `<kbd>${escapeHtml(n.value ?? '')}</kbd>`;
          case 'spoiler': return `<span class="md-spoiler">${this.renderInlinesHtml(n.children ?? [], profile)}</span>`;
          case 'ruby': return `<ruby>${escapeHtml(n.value ?? '')}<rt>${escapeHtml(n.rubyText ?? '')}</rt></ruby>`;
          case 'emoji': return escapeHtml(n.value ?? '');
          case 'mention': return `<span class="md-mention">@${escapeHtml(n.value ?? '')}</span>`;
          case 'hashtag': return `<span class="md-tag">#${escapeHtml(n.value ?? '')}</span>`;
          case 'wikilink': return `<a href="#wiki-${escapeHtml(n.target ?? '')}" class="md-wikilink">${escapeHtml(n.alias ?? n.target ?? '')}</a>`;
          case 'link': {
            const safe = sanitizeUrl(n.href);
            if (isBlockedUrl(safe)) {
              return `<span class="md-blocked-link" title="Blocked unsafe URL">${this.renderInlinesHtml(n.children ?? [], profile)}</span>`;
            }
            const ext = isExternalUrl(safe);
            const rel = ext ? ' rel="noopener noreferrer nofollow" target="_blank"' : '';
            const title = n.title ? ` title="${escapeHtml(n.title)}"` : '';
            return `<a href="${escapeHtml(safe)}"${title}${rel}>${this.renderInlinesHtml(n.children ?? [], profile)}</a>`;
          }
          case 'image': {
            const safe = sanitizeUrl(n.href, { allowDataImage: true });
            if (isBlockedUrl(safe)) {
              return `<span class="md-blocked-media" title="Blocked unsafe image URL">${escapeHtml(n.alt ?? 'Image blocked')}</span>`;
            }
            return `<img src="${escapeHtml(safe)}" alt="${escapeHtml(n.alt ?? '')}" loading="lazy" referrerpolicy="no-referrer" />`;
          }
          case 'inlineMath': {
            const res = renderMath(n.value ?? '', false);
            return res.ok ? res.html : `<code>$${escapeHtml(n.value ?? '')}$</code>`;
          }
          case 'eqRef': return `<a href="#eq-${escapeHtml(n.target ?? '')}">${escapeHtml(n.value ?? '')}</a>`;
          case 'footnoteRef': return `<sup><a id="fnref-${escapeHtml(n.target ?? '')}" href="#fn-${escapeHtml(n.target ?? '')}">[${escapeHtml(n.value ?? '')}]</a></sup>`;
          case 'citation': return `<a href="#ref-${escapeHtml(n.target ?? '')}">${escapeHtml(n.value ?? '')}</a>`;
          case 'abbr': return `<abbr title="${escapeHtml(n.title ?? '')}">${escapeHtml(n.value ?? '')}</abbr>`;
          case 'badge': return `<span class="md-badge">${escapeHtml(n.value ?? '')}</span>`;
          case 'button': {
            const safe = sanitizeUrl(n.href);
            if (isBlockedUrl(safe)) {
              return `<span class="md-blocked-link" title="Blocked unsafe URL">${escapeHtml(n.value ?? '')}</span>`;
            }
            return `<a href="${escapeHtml(safe)}" class="md-btn" rel="noopener noreferrer nofollow">${escapeHtml(n.value ?? '')}</a>`;
          }
          case 'tooltip': return `<span title="${escapeHtml(n.title ?? '')}">${escapeHtml(n.value ?? '')}</span>`;
          case 'popover': return `<span title="${escapeHtml(n.title ?? '')}">${escapeHtml(n.value ?? '')}</span>`;
          case 'progress': return `<progress value="${escapeHtml(n.value ?? '0')}" max="100"></progress>`;
          case 'rating': return `<span class="md-rating">${escapeHtml(n.value ?? '')}</span>`;
          case 'ins': return `<ins>${this.renderInlinesHtml(n.children ?? [], profile)}</ins>`;
          case 'del': return `<del>${this.renderInlinesHtml(n.children ?? [], profile)}</del>`;
          case 'color': {
            const safeColor = sanitizeCssColor(n.color);
            return safeColor
              ? `<span style="color:${escapeHtml(safeColor)}">${this.renderInlinesHtml(n.children ?? [], profile)}</span>`
              : `<span>${this.renderInlinesHtml(n.children ?? [], profile)}</span>`;
          }
          case 'gradient': return `<span class="md-gradient-text">${this.renderInlinesHtml(n.children ?? [], profile)}</span>`;
          case 'htmlInline': return sanitizeHtml(n.value ?? '', profile);
          case 'break': return '<br />';
          case 'softBreak': return '\n';
          default: return escapeHtml(n.value ?? '');
        }
      })
      .join('');
  }

  private renderTocHtml(toc: TocItem[]): string {
    if (!toc.length) return '';
    return `<nav aria-label="Table of Contents"><ul>${toc
      .map((item) => `<li data-level="${item.level}"><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`)
      .join('')}</ul></nav>`;
  }

  toTocMarkdown(toc: TocItem[]): string {
    return toc
      .map((item) => `${'  '.repeat(Math.max(0, item.level - 1))}- [${item.text}](#${item.id})`)
      .join('\n');
  }

  toPlainText(doc: ParsedDocument): string {
    const out: string[] = [];
    const walkInlines = (nodes?: InlineNode[]): string =>
      (nodes ?? [])
        .map((n) => (n.children ? walkInlines(n.children) : n.value ?? n.alias ?? n.alt ?? ''))
        .join('');
    const walkBlocks = (blocks?: BlockNode[]) => {
      for (const b of blocks ?? []) {
        if (b.children) out.push(walkInlines(b.children));
        else if (b.raw && b.type !== 'frontmatter') out.push(b.raw);
        if (b.blocks) walkBlocks(b.blocks);
        if (b.items) b.items.forEach((it) => walkBlocks(it.children));
        if (b.tableData) {
          out.push(b.tableData.headers.map((h) => h.raw).join('\t'));
          b.tableData.rows.forEach((r) => out.push(r.map((c) => c.raw).join('\t')));
        }
      }
    };
    walkBlocks(doc.blocks);
    return out.filter(Boolean).join('\n\n');
  }

  toMarkdown(doc: ParsedDocument): string {
    const lines: string[] = [];
    if (doc.frontmatterRaw) {
      lines.push('---', doc.frontmatterRaw, '---', '');
    }
    const inlineMd = (nodes?: InlineNode[]): string =>
      (nodes ?? [])
        .map((n) => {
          switch (n.type) {
            case 'text': return n.value ?? '';
            case 'bold': return `**${inlineMd(n.children)}**`;
            case 'italic': return `*${inlineMd(n.children)}*`;
            case 'boldItalic': return `***${inlineMd(n.children)}***`;
            case 'strike': return `~~${inlineMd(n.children)}~~`;
            case 'highlight': return `==${inlineMd(n.children)}==`;
            case 'underline': return `++${inlineMd(n.children)}++`;
            case 'code': return `\`${n.value ?? ''}\``;
            case 'link': return `[${inlineMd(n.children)}](${n.href ?? ''})`;
            case 'image': return `![${n.alt ?? ''}](${n.href ?? ''})`;
            case 'inlineMath': return `$${n.value ?? ''}$`;
            case 'wikilink': return `[[${n.target ?? ''}${n.alias && n.alias !== n.target ? '|' + n.alias : ''}]]`;
            case 'break': return '  \n';
            case 'softBreak': return '\n';
            default: return n.value ?? inlineMd(n.children);
          }
        })
        .join('');

    for (const b of doc.blocks) {
      if (b.type === 'heading') lines.push(`${'#'.repeat(b.depth ?? 1)} ${inlineMd(b.children)}`, '');
      else if (b.type === 'paragraph') lines.push(inlineMd(b.children), '');
      else if (b.type === 'code') lines.push(`\`\`\`${b.codeMeta?.lang ?? ''}`, b.raw ?? '', '```', '');
      else if (b.type === 'math') lines.push('$$', b.raw ?? '', '$$', '');
      else if (b.type === 'mermaid') lines.push('```mermaid', b.raw ?? '', '```', '');
      else if (b.type === 'hr') lines.push('---', '');
      else if (b.type === 'table' && b.tableData) {
        const td = b.tableData;
        lines.push(`| ${td.headers.map((h) => h.raw).join(' | ')} |`);
        lines.push(`| ${td.alignments.map((a) => (a === 'center' ? ':---:' : a === 'right' ? '---:' : a === 'left' ? ':---' : '---')).join(' | ')} |`);
        td.rows.forEach((r) => lines.push(`| ${r.map((c) => c.raw).join(' | ')} |`));
        lines.push('');
      }
    }
    return lines.join('\n').trim() + '\n';
  }

  toJson(doc: ParsedDocument): string {
    return JSON.stringify(doc, null, 2);
  }
}
