import YAML from 'yaml';
import { resolveEmoji } from './emoji';
import { countWordsMultilingual, normalizeUnicode, normalizeUzbekApostrophes } from './i18n';
import { parseLineHighlights } from './highlighter';
import { extractEquationLabel, renderMath } from './math';
import { auditMarkdownSecurity, sanitizeCssColor, stripDangerousKeys } from './security';
import { DEFAULT_CONFIG } from './themes';
import type {
  BlockNode,
  CitationDef,
  CodeMeta,
  Diagnostic,
  EquationRef,
  FootnoteDef,
  InlineNode,
  ListItemNode,
  MarkdownAttrs,
  MarkdownConfig,
  MarkdownExtension,
  ParsedDocument,
  TableCell,
  TocItem,
} from './types';

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return base || 'section';
}

function parseAttributes(attrStr: string): MarkdownAttrs {
  const attrs: MarkdownAttrs = { raw: {} };
  const classes: string[] = [];
  const tokenRegex = /([#.][^\s}]+)|([a-zA-Z_-]+)=(?:"([^"]*)"|'([^']*)'|([^\s}]+))/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(attrStr)) !== null) {
    if (m[1]) {
      if (m[1].startsWith('#')) attrs.id = m[1].slice(1);
      else classes.push(m[1].slice(1));
    } else if (m[2]) {
      const k = m[2].toLowerCase();
      const v = m[3] ?? m[4] ?? m[5] ?? '';
      if (attrs.raw) attrs.raw[k] = v;
      if (k === 'id') attrs.id = v;
      else if (k === 'color') attrs.color = sanitizeCssColor(v);
      else if (k === 'align' && ['left', 'center', 'right', 'justify'].includes(v)) attrs.align = v as MarkdownAttrs['align'];
      else if (k === 'dir' && ['ltr', 'rtl', 'auto'].includes(v)) attrs.dir = v as MarkdownAttrs['dir'];
      else if (k === 'width' || k === 'w') attrs.width = v;
      else if (k === 'height' || k === 'h') attrs.height = v;
      else if (k === 'caption') attrs.caption = v;
    }
  }
  if (classes.length) attrs.classes = classes;
  return attrs;
}

function parseCodeMeta(info: string): CodeMeta {
  const trimmed = info.trim();
  const meta: CodeMeta = {
    lang: '',
    highlights: [],
    startLine: 1,
  };
  if (!trimmed) return meta;

  const langMatch = trimmed.match(/^([a-zA-Z0-9_+#.-]+)/);
  if (langMatch) {
    meta.lang = langMatch[1].toLowerCase();
  }

  const braceMatch = trimmed.match(/\{([0-9,\s-]+)\}/);
  if (braceMatch) {
    meta.highlights = parseLineHighlights(braceMatch[1]);
  }

  const filenameMatch = trimmed.match(/(?:title|filename|file)=(?:"([^"]+)"|'([^']+)'|(\S+))/i);
  if (filenameMatch) {
    meta.filename = filenameMatch[1] ?? filenameMatch[2] ?? filenameMatch[3];
  }

  const captionMatch = trimmed.match(/caption=(?:"([^"]+)"|'([^']+)')/i);
  if (captionMatch) {
    meta.caption = captionMatch[1] ?? captionMatch[2];
  }

  const startMatch = trimmed.match(/start(?:Line)?=(\d+)/i);
  if (startMatch) meta.startLine = Math.max(1, parseInt(startMatch[1], 10));

  const maxHMatch = trimmed.match(/maxHeight=(\d+)/i);
  if (maxHMatch) meta.maxHeight = Math.max(120, Math.min(1600, parseInt(maxHMatch[1], 10)));

  if (/\bterminal\b|\bconsole\b|\bshell-session\b/i.test(trimmed)) meta.terminal = true;
  if (/\beditable\b|\bedit\b/i.test(trimmed)) meta.editable = true;
  if (/\brunnable\b|\brun\b|\bexec\b/i.test(trimmed)) meta.runnable = true;
  if (/\bfold\b|\bcollapsed\b/i.test(trimmed)) meta.fold = true;
  if (/\bwrap\b/i.test(trimmed)) meta.wrap = true;
  if (/\bdiff\b/i.test(trimmed) || meta.lang === 'diff') meta.diff = true;

  return meta;
}

function parseFrontmatter(input: string): {
  body: string;
  frontmatter: Record<string, unknown>;
  raw?: string;
  format?: 'yaml' | 'toml' | 'json';
  lineOffset: number;
  error?: string;
} {
  if (input.startsWith('---\n') || input.startsWith('---\r\n')) {
    const end = input.indexOf('\n---', 3);
    if (end !== -1) {
      const afterEnd = input.indexOf('\n', end + 4);
      const raw = input.slice(4, end).trim();
      const body = afterEnd === -1 ? '' : input.slice(afterEnd + 1);
      const lineOffset = input.slice(0, afterEnd === -1 ? input.length : afterEnd + 1).split('\n').length - 1;
      try {
        const parsed = YAML.parse(raw);
        const safe = stripDangerousKeys(parsed);
        return {
          body,
          frontmatter: safe && typeof safe === 'object' && !Array.isArray(safe) ? (safe as Record<string, unknown>) : {},
          raw,
          format: 'yaml',
          lineOffset,
        };
      } catch (err) {
        return {
          body,
          frontmatter: {},
          raw,
          format: 'yaml',
          lineOffset,
          error: err instanceof Error ? err.message : 'Invalid YAML frontmatter',
        };
      }
    }
  }

  if (input.startsWith('+++\n')) {
    const end = input.indexOf('\n+++', 3);
    if (end !== -1) {
      const afterEnd = input.indexOf('\n', end + 4);
      const raw = input.slice(4, end).trim();
      const body = afterEnd === -1 ? '' : input.slice(afterEnd + 1);
      const lineOffset = input.slice(0, afterEnd === -1 ? input.length : afterEnd + 1).split('\n').length - 1;
      const obj: Record<string, unknown> = {};
      raw.split('\n').forEach((line) => {
        const kv = line.match(/^([a-zA-Z0-9_-]+)\s*=\s*(.+)$/);
        if (kv) {
          const val = kv[2].trim().replace(/^["']|["']$/g, '');
          obj[kv[1]] = val === 'true' ? true : val === 'false' ? false : /^\d+$/.test(val) ? Number(val) : val;
        }
      });
      return { body, frontmatter: stripDangerousKeys(obj) as Record<string, unknown>, raw, format: 'toml', lineOffset };
    }
    return { body: input, frontmatter: {}, lineOffset: 0, error: 'Unclosed TOML frontmatter (missing closing +++).' };
  }

  if (input.startsWith('{\n') && input.includes('\n}\n\n')) {
    const end = input.indexOf('\n}\n\n');
    const raw = input.slice(0, end + 2);
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const body = input.slice(end + 4);
        const lineOffset = raw.split('\n').length;
        return { body, frontmatter: stripDangerousKeys(parsed) as Record<string, unknown>, raw, format: 'json', lineOffset };
      }
    } catch {
      // treat as normal paragraph
    }
  }

  return { body: input, frontmatter: {}, lineOffset: 0 };
}

/**
 * Stabilizes incomplete Markdown fences/math blocks during live token-by-token streaming.
 */
export function stabilizeStreamingMarkdown(input: string): string {
  const fenceMatches = input.match(/^```/gm) || [];
  let out = input;
  if (fenceMatches.length % 2 === 1) {
    out += '\n```';
  }
  const mathMatches = out.match(/\$\$/g) || [];
  if (mathMatches.length % 2 === 1) {
    out += '\n$$';
  }
  return out;
}

export function applySmartTypography(text: string): string {
  let out = text;
  // Ellipsis
  out = out.replace(/\.\.\./g, '…');
  // Em / En dashes
  out = out.replace(/---/g, '—').replace(/--/g, '–');
  // Arrows and math operators
  out = out
    .replace(/<->/g, '↔')
    .replace(/<=>/g, '⇔')
    .replace(/->/g, '→')
    .replace(/<-/g, '←')
    .replace(/=>/g, '⇒')
    .replace(/!=/g, '≠')
    .replace(/<=/g, '≤')
    .replace(/>=/g, '≥')
    .replace(/\+-/g, '±');
  // Fractions
  out = out.replace(/(?<!\d)1\/2(?!\d)/g, '½').replace(/(?<!\d)1\/4(?!\d)/g, '¼').replace(/(?<!\d)3\/4(?!\d)/g, '¾');
  // Curly double quotes
  out = out.replace(/(^|[\s(\[{—–])"(?=\S)/g, '$1“').replace(/"/g, '”');
  // Curly single quotes / apostrophes
  out = out.replace(/(^|[\s(\[{—–])'(?=\S)/g, '$1‘').replace(/'/g, '’');
  // Symbols
  out = out.replace(/\(c\)/gi, '©').replace(/\(r\)/gi, '®').replace(/\(tm\)/gi, '™');
  return out;
}

const CALLOUT_TYPES = new Set([
  'note', 'tip', 'important', 'warning', 'caution', 'info', 'success',
  'error', 'danger', 'question', 'example', 'quote', 'bug', 'abstract',
]);

interface ParseContext {
  config: MarkdownConfig;
  references: Record<string, { url: string; title?: string }>;
  abbreviations: Record<string, string>;
  footnotes: FootnoteDef[];
  footnoteMap: Map<string, FootnoteDef>;
  equations: EquationRef[];
  eqMap: Map<string, number>;
  citations: CitationDef[];
  citationMap: Map<string, CitationDef>;
  toc: TocItem[];
  slugCounts: Map<string, number>;
  wikilinks: Set<string>;
  tags: Set<string>;
  mentions: Set<string>;
  diagnostics: Diagnostic[];
  extensions: MarkdownExtension[];
  depth: number;
  streaming: boolean;
  abbrRegex?: RegExp | null;
}

function uniqueSlug(ctx: ParseContext, text: string, explicitId?: string): string {
  const base = explicitId ? slugify(explicitId) : slugify(text);
  const count = ctx.slugCounts.get(base) ?? 0;
  ctx.slugCounts.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

export class MarkdownParser {
  private extensions: MarkdownExtension[] = [];

  registerExtension(ext: MarkdownExtension): this {
    this.extensions = this.extensions.filter((e) => e.id !== ext.id);
    this.extensions.push(ext);
    return this;
  }

  unregisterExtension(id: string): this {
    this.extensions = this.extensions.filter((e) => e.id !== id);
    return this;
  }

  listExtensions(): MarkdownExtension[] {
    return [...this.extensions];
  }

  parse(rawInput: string, configInput?: Partial<MarkdownConfig>, opts?: { streaming?: boolean }): ParsedDocument {
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const config: MarkdownConfig = { ...DEFAULT_CONFIG, ...(configInput ?? {}) };
    const diagnostics: Diagnostic[] = [];

    let normalized = normalizeUnicode(rawInput.replace(/\r\n?/g, '\n'));
    if (config.language === 'uz') {
      normalized = normalizeUzbekApostrophes(normalized);
    }

    let truncated = false;
    if (normalized.length > config.maxInputLength) {
      normalized = normalized.slice(0, config.maxInputLength);
      truncated = true;
      diagnostics.push({
        level: 'warning',
        code: 'INPUT_TRUNCATED',
        message: `Input exceeded maxInputLength (${config.maxInputLength.toLocaleString()} chars) and was safely truncated.`,
        category: 'performance',
      });
    }

    // Strip Obsidian-style comments %%...%% outside code fences
    normalized = stripCommentsPreservingCode(normalized);

    if (opts?.streaming) {
      normalized = stabilizeStreamingMarkdown(normalized);
    }

    // Run security audit diagnostics upfront
    for (const sec of auditMarkdownSecurity(normalized)) {
      diagnostics.push({
        level: sec.severity,
        code: sec.rule,
        message: sec.message,
        category: 'security',
      });
    }

    const fm = parseFrontmatter(normalized);
    if (fm.error) {
      diagnostics.push({
        level: 'warning',
        code: 'FRONTMATTER_PARSE_ERROR',
        message: fm.error,
        line: 1,
        category: 'frontmatter',
      });
    }

    const ctx: ParseContext = {
      config,
      references: {},
      abbreviations: { ...config.customAbbreviations },
      footnotes: [],
      footnoteMap: new Map(),
      equations: [],
      eqMap: new Map(),
      citations: [],
      citationMap: new Map(),
      toc: [],
      slugCounts: new Map(),
      wikilinks: new Set(),
      tags: new Set(),
      mentions: new Set(),
      diagnostics,
      extensions: this.extensions,
      depth: 0,
      streaming: Boolean(opts?.streaming),
      abbrRegex: undefined,
    };

    // Pass 1: Collect reference definitions, footnote definitions, abbreviations (outside code blocks)
    const cleanLines = this.extractDefinitions(fm.body.split('\n'), ctx);

    // Pass 2: Parse blocks
    const blocks: BlockNode[] = [];
    if (config.showFrontmatterPanel && Object.keys(fm.frontmatter).length > 0) {
      blocks.push({
        type: 'frontmatter',
        frontmatter: fm.frontmatter,
        raw: fm.raw,
        sourceLine: 1,
      });
    }

    const parsedBlocks = this.parseBlocks(cleanLines, ctx, fm.lineOffset + 1);
    resolveForwardRefs(parsedBlocks, ctx);
    blocks.push(...parsedBlocks);

    // Append collected footnotes section at bottom if present and enabled
    if (config.enableFootnotes && ctx.footnotes.length > 0) {
      blocks.push({
        type: 'footnotes',
        id: 'footnotes',
        sourceLine: cleanLines.length,
      });
    }

    // Append bibliography if citations were used
    if (ctx.citations.length > 0) {
      blocks.push({
        type: 'bibliography',
        id: 'references',
        sourceLine: cleanLines.length,
      });
    }

    const wordCount = countWordsMultilingual(fm.body);
    const charCount = rawInput.length;
    const readingTimeMinutes = Math.max(1, Math.round(wordCount / 220));
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    return {
      blocks,
      frontmatter: fm.frontmatter,
      frontmatterRaw: fm.raw,
      frontmatterFormat: fm.format,
      toc: ctx.toc,
      footnotes: ctx.footnotes,
      abbreviations: ctx.abbreviations,
      references: ctx.references,
      equations: ctx.equations,
      citations: ctx.citations,
      wikilinks: Array.from(ctx.wikilinks),
      tags: Array.from(ctx.tags),
      mentions: Array.from(ctx.mentions),
      wordCount,
      charCount,
      readingTimeMinutes,
      diagnostics: ctx.diagnostics,
      parseTimeMs: Math.max(0.1, Number((endTime - startTime).toFixed(2))),
      truncated,
    };
  }

  private extractDefinitions(lines: string[], ctx: ParseContext): string[] {
    const kept: string[] = [];
    let inFence: string | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
      if (fenceMatch) {
        const marker = fenceMatch[1][0];
        if (!inFence) inFence = marker;
        else if (inFence === marker) inFence = null;
        kept.push(line);
        continue;
      }
      if (inFence) {
        kept.push(line);
        continue;
      }

      // Abbreviation definition: *[HTML]: HyperText Markup Language
      const abbrMatch = line.match(/^\*\[([^\]]+)\]:\s*(.+)$/);
      if (abbrMatch && ctx.config.enableAbbreviations) {
        ctx.abbreviations[abbrMatch[1].trim()] = abbrMatch[2].trim();
        kept.push(''); // Preserve exact 1:1 source line numbering
        continue;
      }

      // Footnote definition: [^id]: text
      const fnMatch = line.match(/^\[\^([^\]]+)\]:\s*(.+)$/);
      if (fnMatch && ctx.config.enableFootnotes) {
        const id = fnMatch[1].trim();
        let content = fnMatch[2].trim();
        kept.push(''); // Preserve exact 1:1 source line numbering
        // Multi-line indented footnote continuation
        while (i + 1 < lines.length && /^(?: {2,}|\t)\S/.test(lines[i + 1])) {
          i++;
          content += '\n' + lines[i].trim();
          kept.push('');
        }
        if (!ctx.footnoteMap.has(id)) {
          const def: FootnoteDef = { id, content, index: ctx.footnotes.length + 1 };
          ctx.footnoteMap.set(id, def);
          ctx.footnotes.push(def);
        } else {
          ctx.diagnostics.push({
            level: 'warning',
            code: 'DUPLICATE_FOOTNOTE_DEF',
            message: `Duplicate footnote definition [^${id}].`,
            line: i + 1,
            category: 'syntax',
          });
        }
        continue;
      }

      // Link reference definition: [ref]: https://example.com "Title"
      const refMatch = line.match(/^\[([^\]^]+)\]:\s*(\S+)(?:\s+(?:"([^"]*)"|'([^']*)'))?\s*$/);
      if (refMatch) {
        const key = refMatch[1].trim().toLowerCase();
        if (!ctx.references[key]) {
          ctx.references[key] = {
            url: refMatch[2].trim(),
            title: refMatch[3] ?? refMatch[4],
          };
        }
        kept.push(''); // Preserve exact 1:1 source line numbering
        continue;
      }

      kept.push(line);
    }

    return kept;
  }

  private parseBlocks(lines: string[], ctx: ParseContext, lineOffset: number): BlockNode[] {
    const blocks: BlockNode[] = [];
    if (ctx.depth > ctx.config.maxNestingDepth) {
      ctx.diagnostics.push({
        level: 'warning',
        code: 'MAX_NESTING_DEPTH',
        message: `Maximum nesting depth (${ctx.config.maxNestingDepth}) reached.`,
        line: lineOffset,
        category: 'security',
      });
      return blocks;
    }

    ctx.depth++;
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const sourceLine = lineOffset + i;

      // Blank line
      if (!line.trim()) {
        i++;
        continue;
      }

      // Custom extension block handlers
      let handledByExt = false;
      for (const ext of ctx.extensions) {
        if (ext.blockHandler) {
          const res = ext.blockHandler(lines, i);
          if (res) {
            blocks.push({ ...res.node, sourceLine });
            i = res.nextIndex;
            handledByExt = true;
            break;
          }
        }
      }
      if (handledByExt) continue;

      // TOC directive: [TOC] or [[_TOC_]]
      if (/^\s*(?:\[TOC\]|\[\[_TOC_\]\])\s*$/i.test(line)) {
        blocks.push({ type: 'toc', sourceLine });
        i++;
        continue;
      }

      // Fenced Code / Mermaid / Chart / Math blocks
      const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        const info = fenceMatch[2].trim();
        const codeLines: string[] = [];
        let j = i + 1;
        let closed = false;
        while (j < lines.length) {
          if (new RegExp(`^ {0,3}${marker[0]}{${marker.length},}\\s*$`).test(lines[j])) {
            closed = true;
            j++;
            break;
          }
          codeLines.push(lines[j]);
          j++;
        }
        if (!closed && !ctx.streaming) {
          ctx.diagnostics.push({
            level: 'error',
            code: 'UNCLOSED_CODE_FENCE',
            message: `Unclosed code block (${marker}) started at line ${sourceLine}.`,
            line: sourceLine,
            category: 'syntax',
          });
        }
        const raw = codeLines.join('\n');
        const meta = parseCodeMeta(info);

        if (meta.lang === 'mermaid' && ctx.config.enableDiagrams) {
          if (!raw.trim()) {
            ctx.diagnostics.push({
              level: 'warning',
              code: 'EMPTY_DIAGRAM_BLOCK',
              message: `Empty Mermaid diagram block at line ${sourceLine}.`,
              line: sourceLine,
              category: 'syntax',
            });
          }
          blocks.push({ type: 'mermaid', raw, codeMeta: meta, sourceLine, endLine: lineOffset + j - 1 });
        } else if (meta.lang === 'chart' && ctx.config.enableDiagrams) {
          try {
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
              ctx.diagnostics.push({
                level: 'error',
                code: 'INVALID_CHART_JSON',
                message: `Chart block JSON must be an object (line ${sourceLine}).`,
                line: sourceLine,
                category: 'syntax',
              });
            }
          } catch (err) {
            ctx.diagnostics.push({
              level: 'error',
              code: 'INVALID_CHART_JSON',
              message: `Invalid chart JSON at line ${sourceLine}: ${err instanceof Error ? err.message : 'parse error'}.`,
              line: sourceLine,
              category: 'syntax',
            });
          }
          blocks.push({ type: 'chart', raw, codeMeta: meta, sourceLine, endLine: lineOffset + j - 1 });
        } else if ((meta.lang === 'math' || meta.lang === 'latex' || meta.lang === 'katex') && ctx.config.enableMath) {
          const mathRes = renderMath(raw, true, ctx.config.customMacros);
          if (!mathRes.ok && !ctx.streaming) {
            ctx.diagnostics.push({
              level: 'error',
              code: 'INVALID_MATH_SYNTAX',
              message: `Invalid LaTeX in math block (line ${sourceLine}): ${mathRes.error}`,
              line: sourceLine,
              category: 'syntax',
            });
          }
          const { label } = extractEquationLabel(raw);
          let eqNumber: number | undefined;
          if (label) {
            eqNumber = ctx.equations.length + 1;
            ctx.equations.push({ label, number: eqNumber });
            ctx.eqMap.set(label, eqNumber);
          }
          blocks.push({ type: 'math', raw, label, eqNumber, sourceLine, endLine: lineOffset + j - 1 });
        } else {
          blocks.push({ type: 'code', raw, codeMeta: meta, sourceLine, endLine: lineOffset + j - 1 });
        }
        i = j;
        continue;
      }

      // Display math: $$...$$ or \[...\]
      if (ctx.config.enableMath && /^\s*(\$\$|\\\[)/.test(line)) {
        const isBracket = line.trimStart().startsWith('\\[');
        const closeToken = isBracket ? '\\]' : '$$';
        const openToken = isBracket ? '\\[' : '$$';
        const trimmed = line.trim();

        let raw = '';
        let j = i;
        let closed = false;
        if (trimmed.length > openToken.length && trimmed.endsWith(closeToken) && trimmed.indexOf(closeToken, openToken.length) === trimmed.length - closeToken.length) {
          raw = trimmed.slice(openToken.length, trimmed.length - closeToken.length).trim();
          closed = true;
          j = i + 1;
        } else {
          const mathLines: string[] = [];
          const afterOpen = line.trimStart().slice(openToken.length);
          if (afterOpen.trim()) mathLines.push(afterOpen);
          j = i + 1;
          while (j < lines.length) {
            const closeIdx = lines[j].indexOf(closeToken);
            if (closeIdx !== -1) {
              const beforeClose = lines[j].slice(0, closeIdx);
              if (beforeClose.trim()) mathLines.push(beforeClose);
              closed = true;
              j++;
              break;
            }
            mathLines.push(lines[j]);
            j++;
          }
          raw = mathLines.join('\n').trim();
        }

        if (!closed && !ctx.streaming) {
          ctx.diagnostics.push({
            level: 'error',
            code: 'UNCLOSED_MATH_BLOCK',
            message: `Unclosed math block (${openToken}) started at line ${sourceLine}.`,
            line: sourceLine,
            category: 'syntax',
          });
        } else if (raw && !ctx.streaming) {
          const mathRes = renderMath(raw, true, ctx.config.customMacros);
          if (!mathRes.ok) {
            ctx.diagnostics.push({
              level: 'error',
              code: 'INVALID_MATH_SYNTAX',
              message: `Invalid LaTeX at line ${sourceLine}: ${mathRes.error}`,
              line: sourceLine,
              category: 'syntax',
            });
          }
        }

        const { label } = extractEquationLabel(raw);
        let eqNumber: number | undefined;
        if (label || /\\tag\{/.test(raw) || raw.includes('\n')) {
          eqNumber = ctx.equations.length + 1;
          if (label) {
            ctx.equations.push({ label, number: eqNumber });
            ctx.eqMap.set(label, eqNumber);
          }
        }
        blocks.push({ type: 'math', raw, label, eqNumber, sourceLine, endLine: lineOffset + j - 1 });
        i = j;
        continue;
      }

      // Custom container: :::type args
      if (ctx.config.enableContainers && /^ {0,3}(:{3,})\s*([a-zA-Z0-9_-]+)(.*)$/.test(line)) {
        const openMatch = line.match(/^ {0,3}(:{3,})\s*([a-zA-Z0-9_-]+)(.*)$/)!;
        const colons = openMatch[1];
        const containerName = openMatch[2].toLowerCase();
        const containerArgs = openMatch[3].trim();
        const innerLines: string[] = [];
        let nesting = 1;
        let inInnerFence: string | null = null;
        let j = i + 1;
        while (j < lines.length) {
          const innerFence = lines[j].match(/^ {0,3}(`{3,}|~{3,})/);
          if (innerFence) {
            const marker = innerFence[1][0];
            if (!inInnerFence) inInnerFence = marker;
            else if (inInnerFence === marker) inInnerFence = null;
          }
          if (!inInnerFence) {
            const closeMatch = lines[j].match(/^ {0,3}(:{3,})\s*([a-zA-Z0-9_-]*)/);
            if (closeMatch && closeMatch[1].length >= colons.length) {
              if (!closeMatch[2]) {
                nesting--;
                if (nesting === 0) {
                  j++;
                  break;
                }
              } else {
                nesting++;
              }
            }
          }
          innerLines.push(lines[j]);
          j++;
        }

        if (nesting > 0 && !ctx.streaming) {
          ctx.diagnostics.push({
            level: 'error',
            code: 'UNCLOSED_CONTAINER',
            message: `Unclosed container ":::${containerName}" started at line ${sourceLine} (missing closing :::).`,
            line: sourceLine,
            category: 'syntax',
          });
        }

        if (CALLOUT_TYPES.has(containerName)) {
          const innerBlocks = this.parseBlocks(innerLines, ctx, sourceLine + 1);
          blocks.push({
            type: 'callout',
            calloutType: containerName as BlockNode['calloutType'],
            calloutTitle: containerArgs || undefined,
            blocks: innerBlocks,
            collapsible: /\bcollapsible\b|\bfold\b/i.test(containerArgs),
            defaultOpen: !/\bclosed\b/i.test(containerArgs),
            sourceLine,
          });
        } else if (containerName === 'gallery') {
          const galleryImages = extractImagesFromLines(innerLines);
          const colMatch = containerArgs.match(/cols?=?(\d+)/i);
          blocks.push({
            type: 'gallery',
            galleryImages,
            galleryColumns: colMatch ? Math.min(5, Math.max(1, parseInt(colMatch[1], 10))) : Math.min(3, Math.max(1, galleryImages.length)),
            containerArgs,
            sourceLine,
          });
        } else if (containerName === 'compare') {
          const galleryImages = extractImagesFromLines(innerLines);
          blocks.push({ type: 'compare', galleryImages, containerArgs, sourceLine });
        } else if (containerName === 'hero') {
          blocks.push({
            type: 'hero',
            containerArgs,
            raw: innerLines.join('\n'),
            blocks: this.parseBlocks(innerLines, ctx, sourceLine + 1),
            sourceLine,
          });
        } else {
          const innerBlocks = this.parseBlocks(innerLines, ctx, sourceLine + 1);
          blocks.push({
            type: 'container',
            containerName,
            containerArgs,
            raw: innerLines.join('\n'),
            blocks: innerBlocks,
            sourceLine,
          });
        }
        i = j;
        continue;
      }

      // Orphan closing container marker :::
      if (ctx.config.enableContainers && !ctx.streaming && /^ {0,3}:{3,}\s*$/.test(line)) {
        ctx.diagnostics.push({
          level: 'error',
          code: 'ORPHAN_CONTAINER_CLOSE',
          message: `Unexpected closing ":::" with no matching open container at line ${sourceLine}.`,
          line: sourceLine,
          category: 'syntax',
        });
        i++;
        continue;
      }

      // Media directives: @video[url], @audio[url], @youtube[url], @vimeo[url], @pdf[url], @codepen[url], @embed[url]
      const mediaMatch = line.match(/^@(video|audio|youtube|vimeo|pdf|codepen|embed)\[([^\]]+)\](?:\{([^}]*)\})?\s*$/i);
      if (mediaMatch) {
        const kind = mediaMatch[1].toLowerCase();
        const url = mediaMatch[2].trim();
        const attrs = mediaMatch[3] ? parseAttributes(mediaMatch[3]) : undefined;
        blocks.push({
          type: 'media',
          mediaKind: (kind === 'embed' ? 'blocked' : kind) as BlockNode['mediaKind'],
          mediaUrl: url,
          mediaTitle: attrs?.caption || attrs?.raw?.title || '',
          mediaPoster: attrs?.raw?.poster,
          sourceLine,
        });
        i++;
        continue;
      }

      // Labeled horizontal rule: --- Section Label ---
      const labeledHr = line.match(/^ {0,3}-{3,}\s+([^-\n]+?)\s+-{3,}\s*$/);
      if (labeledHr) {
        blocks.push({ type: 'hr', hrStyle: 'label', text: labeledHr[1].trim(), sourceLine });
        i++;
        continue;
      }

      // Horizontal rules: ---, ***, ___, * * *
      if (/^ {0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line)) {
        const hrStyle = line.includes('*') ? 'ornamental' : line.includes('_') ? 'dashed' : 'solid';
        blocks.push({ type: 'hr', hrStyle, sourceLine });
        i++;
        continue;
      }

      // ATX Heading (# .. ######) with optional {#id .class color=...}
      const atxMatch = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*$/);
      if (atxMatch) {
        const depth = atxMatch[1].length;
        let headingText = atxMatch[2].trim();
        let attrs: MarkdownAttrs | undefined;
        const attrMatch = headingText.match(/\s*\{([^{}]+)\}\s*$/);
        if (attrMatch) {
          attrs = parseAttributes(attrMatch[1]);
          headingText = headingText.slice(0, attrMatch.index).trim();
        }
        const id = uniqueSlug(ctx, headingText.replace(/[*_`~]/g, ''), attrs?.id);
        const children = this.parseInline(headingText, ctx);
        ctx.toc.push({ id, text: headingText.replace(/[*_`~]/g, ''), level: depth, line: sourceLine });
        blocks.push({ type: 'heading', depth, id, text: headingText, children, attrs, sourceLine });
        i++;
        continue;
      }

      // Setext Heading (=== or ---)
      if (i + 1 < lines.length && /^ {0,3}(=+|-+)\s*$/.test(lines[i + 1]) && !line.trim().startsWith('|') && !/^[-*+]\s/.test(line.trim())) {
        const depth = lines[i + 1].trim().startsWith('=') ? 1 : 2;
        const headingText = line.trim();
        const id = uniqueSlug(ctx, headingText.replace(/[*_`~]/g, ''));
        ctx.toc.push({ id, text: headingText.replace(/[*_`~]/g, ''), level: depth, line: sourceLine });
        blocks.push({
          type: 'heading',
          depth,
          id,
          text: headingText,
          children: this.parseInline(headingText, ctx),
          sourceLine,
        });
        i += 2;
        continue;
      }

      // Blockquote & GitHub Alerts (> [!NOTE])
      if (/^ {0,3}>/.test(line)) {
        const bqLines: string[] = [];
        let j = i;
        while (j < lines.length && /^ {0,3}>/.test(lines[j])) {
          bqLines.push(lines[j].replace(/^ {0,3}> ?/, ''));
          j++;
        }

        const alertMatch = bqLines[0]?.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|INFO|SUCCESS|ERROR|DANGER|QUESTION|EXAMPLE|QUOTE|BUG|ABSTRACT)\]([+-]?)\s*(.*)$/i);
        if (alertMatch) {
          const calloutType = alertMatch[1].toLowerCase() as BlockNode['calloutType'];
          const foldFlag = alertMatch[2];
          const customTitle = alertMatch[3].trim() || undefined;
          const restLines = bqLines.slice(1);
          blocks.push({
            type: 'callout',
            calloutType,
            calloutTitle: customTitle,
            collapsible: foldFlag === '+' || foldFlag === '-',
            defaultOpen: foldFlag !== '-',
            blocks: this.parseBlocks(restLines, ctx, sourceLine + 1),
            sourceLine,
          });
        } else {
          blocks.push({
            type: 'blockquote',
            blocks: this.parseBlocks(bqLines, ctx, sourceLine),
            sourceLine,
          });
        }
        i = j;
        continue;
      }

      // Table
      if (ctx.config.enableTables && isTableStart(lines, i)) {
        const { node, nextIndex } = this.parseTable(lines, i, ctx, sourceLine);
        blocks.push(node);
        i = nextIndex;
        continue;
      }

      // Table caption line immediately followed by a table
      if (ctx.config.enableTables && /^(?:Table:|:\s+)(.+)$/.test(line) && i + 1 < lines.length && isTableStart(lines, i + 1)) {
        const cap = line.replace(/^(?:Table:|:\s+)/, '').trim();
        const { node, nextIndex } = this.parseTable(lines, i + 1, ctx, sourceLine + 1, cap);
        blocks.push(node);
        i = nextIndex;
        continue;
      }

      // Definition list: Term\n: Definition
      if (i + 1 < lines.length && /^:\s+/.test(lines[i + 1]) && !line.startsWith(':')) {
        const defs: Array<{ term: InlineNode[]; descriptions: InlineNode[][] }> = [];
        let j = i;
        while (j < lines.length) {
          if (!lines[j].trim()) { j++; continue; }
          if (j + 1 < lines.length && /^:\s+/.test(lines[j + 1])) {
            const term = this.parseInline(lines[j].trim(), ctx);
            j++;
            const descriptions: InlineNode[][] = [];
            while (j < lines.length && /^:\s+/.test(lines[j])) {
              descriptions.push(this.parseInline(lines[j].replace(/^:\s+/, '').trim(), ctx));
              j++;
            }
            defs.push({ term, descriptions });
          } else {
            break;
          }
        }
        if (defs.length > 0) {
          blocks.push({ type: 'definitionList', definitions: defs, sourceLine });
          i = j;
          continue;
        }
      }

      // Lists (ordered, alpha, roman, bullet, task)
      const listMatch = matchListItem(line);
      if (listMatch) {
        const { node, nextIndex } = this.parseList(lines, i, ctx, lineOffset);
        blocks.push(node);
        i = nextIndex;
        continue;
      }

      // HTML Block (when enabled)
      if (ctx.config.enableHtml && /^ {0,3}<(?:div|section|article|aside|details|figure|table|p|h[1-6]|pre|ul|ol|blockquote|center|header|footer|nav|main|mark|span|img|video|audio|iframe|script|style|object|embed|svg)\b/i.test(line)) {
        const htmlLines: string[] = [];
        let j = i;
        const openTagMatch = line.trim().match(/^<([a-zA-Z0-9-]+)\b/);
        const tag = openTagMatch ? openTagMatch[1].toLowerCase() : '';
        const isSelfClose = /\/>\s*$/.test(line) || ['img', 'br', 'hr'].includes(tag);
        if (isSelfClose) {
          htmlLines.push(lines[j]);
          j++;
        } else {
          while (j < lines.length) {
            htmlLines.push(lines[j]);
            if (lines[j].trim() === '' && htmlLines.length > 1) {
              j++;
              break;
            }
            if (tag && new RegExp(`</${tag}\\s*>`, 'i').test(lines[j])) {
              j++;
              break;
            }
            j++;
          }
        }
        blocks.push({ type: 'html', raw: htmlLines.join('\n'), sourceLine });
        i = j;
        continue;
      }

      // Paragraph (collecting contiguous lines until blank or block start)
      const paraLines: string[] = [];
      let j = i;
      while (j < lines.length && lines[j].trim()) {
        if (j > i) {
          if (
            /^ {0,3}(`{3,}|~{3,})/.test(lines[j]) ||
            /^ {0,3}(#{1,6})\s/.test(lines[j]) ||
            /^ {0,3}>/.test(lines[j]) ||
            /^ {0,3}(:{3,})\s*[a-zA-Z]/.test(lines[j]) ||
            /^ {0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(lines[j]) ||
            (ctx.config.enableMath && /^\s*(\$\$|\\\[)/.test(lines[j])) ||
            (ctx.config.enableTables && isTableStart(lines, j)) ||
            matchListItem(lines[j])
          ) {
            break;
          }
        }
        paraLines.push(lines[j]);
        j++;
      }

      let rawPara = paraLines.join('\n').trim();
      let attrs: MarkdownAttrs | undefined;
      const paraAttr = rawPara.match(/\s*\{([^{}]+)\}\s*$/);
      if (paraAttr && !rawPara.endsWith('\\}') && (paraAttr[1].includes('=') || paraAttr[1].includes('.') || paraAttr[1].includes('#'))) {
        attrs = parseAttributes(paraAttr[1]);
        rawPara = rawPara.slice(0, paraAttr.index).trim();
      }

      const children = this.parseInline(rawPara, ctx);
      blocks.push({ type: 'paragraph', raw: rawPara, children, attrs, sourceLine });
      i = j;
    }

    ctx.depth--;
    return blocks;
  }

  private parseList(lines: string[], start: number, ctx: ParseContext, lineOffset: number): { node: BlockNode; nextIndex: number } {
    const first = matchListItem(lines[start])!;
    const baseIndent = first.indent;
    const ordered = first.ordered;
    const listStyle = first.style;
    const items: ListItemNode[] = [];
    let i = start;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        // Peek ahead to see if list continues at same indent
        if (i + 1 < lines.length) {
          const nextItem = matchListItem(lines[i + 1]);
          if (nextItem && nextItem.indent === baseIndent && nextItem.ordered === ordered) {
            i++;
            continue;
          }
        }
        break;
      }

      const m = matchListItem(line);
      if (!m || m.indent !== baseIndent || m.ordered !== ordered) {
        break;
      }

      const itemLine = lineOffset + i;
      const contentLines: string[] = [m.content];
      i++;

      while (i < lines.length) {
        const sub = lines[i];
        if (!sub.trim()) {
          if (i + 1 < lines.length && getIndent(lines[i + 1]) > baseIndent) {
            contentLines.push('');
            i++;
            continue;
          }
          break;
        }
        const subIndent = getIndent(sub);
        if (subIndent > baseIndent) {
          const expanded = sub.replace(/^\t+/, (tabs) => '  '.repeat(tabs.length));
          contentLines.push(expanded.slice(Math.min(subIndent, baseIndent + 2)));
          i++;
        } else {
          break;
        }
      }

      items.push({
        children: this.parseBlocks(contentLines, ctx, itemLine),
        checked: m.checked,
        marker: m.marker,
        sourceLine: itemLine,
      });
    }

    return {
      node: {
        type: 'list',
        ordered,
        listStyle,
        start: first.start,
        items,
        sourceLine: lineOffset + start,
      },
      nextIndex: i,
    };
  }

  private parseTable(
    lines: string[],
    start: number,
    ctx: ParseContext,
    sourceLine: number,
    caption?: string,
  ): { node: BlockNode; nextIndex: number } {
    const headerCellsRaw = splitTableRow(lines[start]);
    const delimCellsRaw = splitTableRow(lines[start + 1]);

    const alignments: Array<'left' | 'center' | 'right' | 'decimal' | null> = delimCellsRaw.map((c) => {
      const t = c.trim();
      if (/^:-+:$/.test(t)) return 'center';
      if (/^-+\.$/.test(t)) return 'decimal';
      if (/^-+:$/.test(t)) return 'right';
      if (/^:-+$/.test(t)) return 'left';
      return null;
    });

    const headers: TableCell[] = headerCellsRaw.map((c) => ({
      raw: c.trim(),
      children: this.parseInline(c.trim(), ctx),
      isHeader: true,
    }));

    const rows: TableCell[][] = [];
    let footer: TableCell[] | undefined;
    let i = start + 2;

    while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
      const rowLine = lines[i].trim();
      // Footer separator row: |===|===|
      if (/^\|?\s*={2,}/.test(rowLine)) {
        i++;
        if (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
          footer = splitTableRow(lines[i]).map((c) => ({
            raw: c.trim(),
            children: this.parseInline(c.trim(), ctx),
          }));
          i++;
        }
        break;
      }

      const cells = splitTableRow(rowLine).map((c) => ({
        raw: c.trim(),
        children: this.parseInline(c.trim(), ctx),
      }));
      if (cells.length !== headers.length) {
        ctx.diagnostics.push({
          level: 'warning',
          code: 'TABLE_COLUMN_MISMATCH',
          message: `Table row at line ${sourceLine + (i - start)} has ${cells.length} column(s), expected ${headers.length}.`,
          line: sourceLine + (i - start),
          category: 'syntax',
        });
      }
      // Normalize column count
      while (cells.length < headers.length) cells.push({ raw: '', children: [] });
      rows.push(cells.slice(0, headers.length));
      i++;
    }

    // Apply > (colspan) and ^ (rowspan) merging markers
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c].raw === '>' && c + 1 < rows[r].length) {
          rows[r][c].colSpan = 0; // absorbed
          let target = c + 1;
          while (target < rows[r].length && rows[r][target].raw === '>') target++;
          if (target < rows[r].length) {
            rows[r][target].colSpan = (rows[r][target].colSpan ?? 1) + 1;
          }
        } else if (rows[r][c].raw === '^' && r > 0) {
          rows[r][c].rowSpan = 0; // absorbed
          let parent = r - 1;
          while (parent > 0 && rows[parent][c].raw === '^') parent--;
          rows[parent][c].rowSpan = (rows[parent][c].rowSpan ?? 1) + 1;
        }
      }
    }

    // Optional trailing table caption: [Table Caption]
    if (!caption && i < lines.length && /^\[([^\]]+)\]\s*$/.test(lines[i])) {
      caption = lines[i].match(/^\[([^\]]+)\]\s*$/)![1].trim();
      i++;
    }

    return {
      node: {
        type: 'table',
        tableData: { headers, rows, footer, alignments, caption },
        sourceLine,
      },
      nextIndex: i,
    };
  }

  parseInline(text: string, ctx: ParseContext): InlineNode[] {
    let input = text;
    for (const ext of ctx.extensions) {
      if (ext.inlineReplacer) input = ext.inlineReplacer(input);
    }

    const nodes: InlineNode[] = [];
    let i = 0;
    let buf = '';

    const flush = () => {
      if (!buf) return;
      const value = ctx.config.smartTypography ? applySmartTypography(buf) : buf;
      nodes.push({ type: 'text', value });
      buf = '';
    };

    while (i < input.length) {
      const ch = input[i];

      // Escaped character
      if (ch === '\\' && i + 1 < input.length) {
        const next = input[i + 1];
        // Inline math \( ... \)
        if (next === '(' && ctx.config.enableMath) {
          const end = input.indexOf('\\)', i + 2);
          if (end !== -1) {
            flush();
            nodes.push({ type: 'inlineMath', value: input.slice(i + 2, end).trim() });
            i = end + 2;
            continue;
          }
        }
        // \ref{label} or \eqref{label}
        const refMatch = input.slice(i).match(/^\\(eq)?ref\{([^}]+)\}/);
        if (refMatch) {
          flush();
          const label = refMatch[2].trim();
          const num = ctx.eqMap.get(label);
          nodes.push({ type: 'eqRef', target: label, value: num ? `(${num})` : `(${label})` });
          i += refMatch[0].length;
          continue;
        }
        if (next === '\n') {
          flush();
          nodes.push({ type: 'break' });
          i += 2;
          continue;
        }
        if ('\\`*_{}[]()#+-.!~^=|$:<>&'.includes(next)) {
          buf += next;
          i += 2;
          continue;
        }
      }

      // Hard / soft breaks
      if (ch === '\n') {
        if (buf.endsWith('  ')) {
          buf = buf.slice(0, -2);
          flush();
          nodes.push({ type: 'break' });
        } else {
          flush();
          nodes.push({ type: 'softBreak' });
        }
        i++;
        continue;
      }

      // Inline code: `code` or ``code``
      if (ch === '`') {
        let tickLen = 0;
        while (i + tickLen < input.length && input[i + tickLen] === '`') tickLen++;
        const closer = '`'.repeat(tickLen);
        const end = input.indexOf(closer, i + tickLen);
        if (end !== -1) {
          flush();
          let codeVal = input.slice(i + tickLen, end);
          if (codeVal.startsWith(' ') && codeVal.endsWith(' ') && codeVal.trim().length > 0) {
            codeVal = codeVal.slice(1, -1);
          }
          nodes.push({ type: 'code', value: codeVal });
          i = end + tickLen;
          continue;
        }
      }

      // Inline math: $...$
      if (ch === '$' && ctx.config.enableMath && input[i + 1] !== '$' && input[i + 1] !== ' ') {
        const end = findInlineMathEnd(input, i + 1);
        if (end !== -1) {
          flush();
          const tex = input.slice(i + 1, end).trim();
          if (tex && !ctx.streaming) {
            const mathRes = renderMath(tex, false, ctx.config.customMacros);
            if (!mathRes.ok) {
              ctx.diagnostics.push({
                level: 'error',
                code: 'INVALID_MATH_SYNTAX',
                message: `Invalid inline LaTeX "$${tex}$": ${mathRes.error}`,
                category: 'syntax',
              });
            }
          }
          nodes.push({ type: 'inlineMath', value: tex });
          i = end + 1;
          continue;
        }
      }

      // Inline HTML tag (e.g. <br>, <kbd>, <mark>, <u>, <sub>, <sup>, <small>, <span>)
      if (ch === '<' && ctx.config.enableHtml) {
        if (/^<br\s*\/?>/i.test(input.slice(i))) {
          flush();
          nodes.push({ type: 'break' });
          i += input.slice(i).match(/^<br\s*\/?>/i)![0].length;
          continue;
        }
        const autoUrl = input.slice(i).match(/^<(https?:\/\/[^\s>]+)>/i);
        if (autoUrl) {
          flush();
          nodes.push({ type: 'link', href: autoUrl[1], children: [{ type: 'text', value: autoUrl[1] }] });
          i += autoUrl[0].length;
          continue;
        }
        const autoEmail = input.slice(i).match(/^<([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})>/);
        if (autoEmail) {
          flush();
          nodes.push({ type: 'link', href: `mailto:${autoEmail[1]}`, children: [{ type: 'text', value: autoEmail[1] }] });
          i += autoEmail[0].length;
          continue;
        }
        const pairedTag = input.slice(i).match(/^<(kbd|mark|u|sub|sup|small|ins|del|b|i|em|strong|s|bdi|span|script|style|iframe|object|embed|svg)\b([^>]*)>([\s\S]*?)<\/\1\s*>/i);
        if (pairedTag) {
          flush();
          nodes.push({ type: 'htmlInline', value: pairedTag[0] });
          i += pairedTag[0].length;
          continue;
        }
        const selfHtml = input.slice(i).match(/^<(script|img|svg|iframe|object|embed)\b[^>]*\/?>/i);
        if (selfHtml) {
          flush();
          nodes.push({ type: 'htmlInline', value: selfHtml[0] });
          i += selfHtml[0].length;
          continue;
        }
      }

      // Inline components: :badge[Label]{variant}, :button[Text]{href}, :tooltip[Text]{tip}, :popover[Text]{body}, :progress[75]{label}, :rating[4.5], :color[text]{#hex}, :gradient[text]
      if (ch === ':') {
        const compMatch = input.slice(i).match(/^:(badge|button|tooltip|popover|progress|rating|color|gradient|smallcaps)\[([^\]]*)\](?:\{([^}]*)\})?/i);
        if (compMatch) {
          flush();
          const kind = compMatch[1].toLowerCase();
          const body = compMatch[2];
          const extra = compMatch[3] || '';
          if (kind === 'badge') nodes.push({ type: 'badge', value: body, variant: extra || 'neutral' });
          else if (kind === 'button') nodes.push({ type: 'button', value: body, href: extra || '#' });
          else if (kind === 'tooltip') nodes.push({ type: 'tooltip', value: body, title: extra });
          else if (kind === 'popover') nodes.push({ type: 'popover', value: body, title: extra });
          else if (kind === 'progress') nodes.push({ type: 'progress', value: body, label: extra });
          else if (kind === 'rating') nodes.push({ type: 'rating', value: body, label: extra });
          else if (kind === 'color') nodes.push({ type: 'color', value: body, color: sanitizeCssColor(extra) || undefined, children: this.parseInline(body, ctx) });
          else if (kind === 'gradient') nodes.push({ type: 'gradient', value: body, children: this.parseInline(body, ctx) });
          else if (kind === 'smallcaps') nodes.push({ type: 'smallCaps', value: body });
          i += compMatch[0].length;
          continue;
        }

        // Emoji shortcode :rocket:
        if (ctx.config.enableEmoji) {
          const emojiMatch = input.slice(i).match(/^:([a-z0-9_+-]+):/i);
          if (emojiMatch) {
            const glyph = resolveEmoji(emojiMatch[1]);
            if (glyph) {
              flush();
              nodes.push({ type: 'emoji', value: glyph, alias: emojiMatch[1] });
              i += emojiMatch[0].length;
              continue;
            }
          }
        }
      }

      // Inline diff: {+inserted+} or {-deleted-}
      if (ch === '{' && (input[i + 1] === '+' || input[i + 1] === '-')) {
        const sym = input[i + 1];
        const end = input.indexOf(`${sym}}`, i + 2);
        if (end !== -1) {
          flush();
          nodes.push({
            type: sym === '+' ? 'ins' : 'del',
            children: this.parseInline(input.slice(i + 2, end), ctx),
          });
          i = end + 2;
          continue;
        }
      }

      // Inline footnote: ^[note text]
      if (ch === '^' && input[i + 1] === '[' && ctx.config.enableFootnotes) {
        const end = input.indexOf(']', i + 2);
        if (end !== -1) {
          flush();
          const content = input.slice(i + 2, end);
          const id = `inline-${ctx.footnotes.length + 1}`;
          const def: FootnoteDef = { id, content, index: ctx.footnotes.length + 1 };
          ctx.footnotes.push(def);
          ctx.footnoteMap.set(id, def);
          nodes.push({ type: 'footnoteRef', target: id, value: String(def.index), title: content });
          i = end + 1;
          continue;
        }
      }

      // Wikilink [[Target|Alias]] or Keyboard shortcut [[Ctrl+K]]
      if (ch === '[' && input[i + 1] === '[') {
        const end = input.indexOf(']]', i + 2);
        if (end !== -1) {
          const inner = input.slice(i + 2, end).trim();
          // Keyboard shortcut detection
          if (/^(?:Ctrl|Cmd|Alt|Shift|Opt|Option|Super|Win|Esc|Enter|Tab|Space|Backspace|Delete|Arrow|F\d{1,2})\b/i.test(inner) && !inner.includes('|')) {
            flush();
            nodes.push({ type: 'kbd', value: inner });
            i = end + 2;
            continue;
          }
          if (ctx.config.enableWikilinks) {
            flush();
            const [target, alias] = inner.split('|').map((s) => s.trim());
            ctx.wikilinks.add(target);
            nodes.push({ type: 'wikilink', target, alias: alias || target });
            i = end + 2;
            continue;
          }
        }
      }

      // Citation [@key] or Footnote ref [^id]
      if (ch === '[' && input[i + 1] === '^' && ctx.config.enableFootnotes) {
        const end = input.indexOf(']', i + 2);
        if (end !== -1) {
          const id = input.slice(i + 2, end).trim();
          const def = ctx.footnoteMap.get(id);
          flush();
          nodes.push({
            type: 'footnoteRef',
            target: id,
            value: def ? String(def.index) : id,
            title: def?.content,
          });
          i = end + 1;
          continue;
        }
      }

      if (ch === '[' && input[i + 1] === '@') {
        const end = input.indexOf(']', i + 2);
        if (end !== -1) {
          const key = input.slice(i + 2, end).trim();
          let def = ctx.citationMap.get(key);
          if (!def) {
            def = { key, raw: key, index: ctx.citations.length + 1 };
            ctx.citationMap.set(key, def);
            ctx.citations.push(def);
          }
          flush();
          nodes.push({ type: 'citation', target: key, value: `[${def.index}]` });
          i = end + 1;
          continue;
        }
      }

      // Image: ![alt](url =WxH "title"){attrs}
      if (ch === '!' && input[i + 1] === '[') {
        const imgMatch = input.slice(i).match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+=(\d*)x(\d*))?(?:\s+"([^"]*)")?\)(?:\{([^}]*)\})?/);
        if (imgMatch) {
          flush();
          const alt = imgMatch[1];
          const url = imgMatch[2];
          const eqW = imgMatch[3];
          const eqH = imgMatch[4];
          const title = imgMatch[5];
          const attrs = imgMatch[6] ? parseAttributes(imgMatch[6]) : undefined;
          const width = attrs?.width ?? (eqW ? `${eqW}px` : undefined);
          const height = attrs?.height ?? (eqH ? `${eqH}px` : undefined);
          if (!alt.trim()) {
            ctx.diagnostics.push({
              level: 'info',
              code: 'IMG_MISSING_ALT',
              message: `Image "${url}" is missing descriptive alt text.`,
              category: 'accessibility',
            });
          }
          nodes.push({
            type: 'image',
            alt,
            href: url,
            title: title || attrs?.caption,
            meta: {
              ...(width ? { width } : {}),
              ...(height ? { height } : {}),
              ...(attrs?.align ? { align: attrs.align } : {}),
            },
          });
          i += imgMatch[0].length;
          continue;
        }
      }

      // Ruby annotation: [Base](^Reading)
      if (ch === '[') {
        const rubyMatch = input.slice(i).match(/^\[([^\]]+)\]\(\^([^)]+)\)/);
        if (rubyMatch) {
          flush();
          nodes.push({ type: 'ruby', value: rubyMatch[1], rubyText: rubyMatch[2] });
          i += rubyMatch[0].length;
          continue;
        }

        // Standard link: [text](url "title" | 'title')
        const linkSlice = input.slice(i, i + 1024);
        const linkMatch = linkSlice.match(/^\[([^\]]+)\]\(([^)\s]+)(?:\s+(?:"([^"]*)"|'([^']*)'))?\)/);
        if (linkMatch) {
          flush();
          nodes.push({
            type: 'link',
            href: linkMatch[2],
            title: linkMatch[3] ?? linkMatch[4],
            children: this.parseInline(linkMatch[1], ctx),
          });
          i += linkMatch[0].length;
          continue;
        }

        // Detect malformed inline link missing closing paren: [text](url
        const brokenLink = linkSlice.match(/^\[([^\]]+)\]\([^\s)\n]+/);
        if (brokenLink && !ctx.streaming && !linkSlice.slice(brokenLink[0].length).includes(')')) {
          ctx.diagnostics.push({
            level: 'error',
            code: 'MALFORMED_LINK',
            message: `Unclosed link "${brokenLink[0]}" — missing closing ")".`,
            category: 'syntax',
          });
        }

        // Reference link: [text][ref]
        const refLinkMatch = linkSlice.match(/^\[([^\]]+)\]\[([^\]]*)\]/);
        if (refLinkMatch) {
          const refKey = (refLinkMatch[2] || refLinkMatch[1]).trim().toLowerCase();
          const def = ctx.references[refKey];
          if (def) {
            flush();
            nodes.push({
              type: 'link',
              href: def.url,
              title: def.title,
              children: this.parseInline(refLinkMatch[1], ctx),
            });
            i += refLinkMatch[0].length;
            continue;
          } else if (!ctx.streaming) {
            ctx.diagnostics.push({
              level: 'warning',
              code: 'MISSING_REF_LINK',
              message: `Reference link [${refLinkMatch[1]}][${refLinkMatch[2]}] has no matching definition.`,
              category: 'links',
            });
          }
        }
      }

      // Bold-italic ***text***
      if (input.startsWith('***', i) && input[i + 3] !== ' ') {
        const end = input.indexOf('***', i + 3);
        if (end !== -1) {
          flush();
          nodes.push({ type: 'boldItalic', children: this.parseInline(input.slice(i + 3, end), ctx) });
          i = end + 3;
          continue;
        }
      }

      // Bold **text** or __text__
      if ((input.startsWith('**', i) || input.startsWith('__', i)) && input[i + 2] !== ' ') {
        const delim = input.slice(i, i + 2);
        const end = input.indexOf(delim, i + 2);
        if (end !== -1 && input[end - 1] !== ' ') {
          flush();
          nodes.push({ type: 'bold', children: this.parseInline(input.slice(i + 2, end), ctx) });
          i = end + 2;
          continue;
        }
      }

      // Underline ++text++
      if (input.startsWith('++', i) && input[i + 2] !== ' ') {
        const end = input.indexOf('++', i + 2);
        if (end !== -1) {
          flush();
          nodes.push({ type: 'underline', children: this.parseInline(input.slice(i + 2, end), ctx) });
          i = end + 2;
          continue;
        }
      }

      // Highlight ==text==
      if (input.startsWith('==', i) && input[i + 2] !== ' ') {
        const end = input.indexOf('==', i + 2);
        if (end !== -1) {
          flush();
          nodes.push({ type: 'highlight', children: this.parseInline(input.slice(i + 2, end), ctx) });
          i = end + 2;
          continue;
        }
      }

      // Spoiler ||secret||
      if (input.startsWith('||', i) && input[i + 2] !== ' ') {
        const end = input.indexOf('||', i + 2);
        if (end !== -1) {
          flush();
          nodes.push({ type: 'spoiler', children: this.parseInline(input.slice(i + 2, end), ctx) });
          i = end + 2;
          continue;
        }
      }

      // Strikethrough ~~text~~
      if (input.startsWith('~~', i) && input[i + 2] !== ' ') {
        const end = input.indexOf('~~', i + 2);
        if (end !== -1) {
          flush();
          nodes.push({ type: 'strike', children: this.parseInline(input.slice(i + 2, end), ctx) });
          i = end + 2;
          continue;
        }
      }

      // Large text ^^text^^ (must run BEFORE single ^ superscript)
      if (input.startsWith('^^', i)) {
        const end = input.indexOf('^^', i + 2);
        if (end !== -1) {
          flush();
          nodes.push({ type: 'large', children: this.parseInline(input.slice(i + 2, end), ctx) });
          i = end + 2;
          continue;
        }
      }

      // Small text ~-text-~ (must run BEFORE single ~ subscript)
      if (input.startsWith('~-', i)) {
        const end = input.indexOf('-~', i + 2);
        if (end !== -1) {
          flush();
          nodes.push({ type: 'small', children: this.parseInline(input.slice(i + 2, end), ctx) });
          i = end + 2;
          continue;
        }
      }

      // Subscript ~text~
      if (ch === '~' && input[i + 1] !== '~' && input[i + 1] !== ' ') {
        const end = input.indexOf('~', i + 1);
        if (end !== -1 && end - i < 40 && !input.slice(i + 1, end).includes(' ')) {
          flush();
          nodes.push({ type: 'sub', value: input.slice(i + 1, end) });
          i = end + 1;
          continue;
        }
      }

      // Superscript ^text^
      if (ch === '^' && input[i + 1] !== '^' && input[i + 1] !== ' ' && input[i + 1] !== '[') {
        const end = input.indexOf('^', i + 1);
        if (end !== -1 && end - i < 40 && !input.slice(i + 1, end).includes(' ')) {
          flush();
          nodes.push({ type: 'sup', value: input.slice(i + 1, end) });
          i = end + 1;
          continue;
        }
      }

      // Italic *text* or _text_
      if ((ch === '*' || ch === '_') && input[i + 1] !== ch && input[i + 1] !== ' ') {
        const end = findEmphasisEnd(input, i + 1, ch);
        if (end !== -1 && input[end - 1] !== ' ') {
          const prev = i > 0 ? input[i - 1] : ' ';
          if (ch === '*' || /[\s([{—–]/.test(prev)) {
            flush();
            nodes.push({ type: 'italic', children: this.parseInline(input.slice(i + 1, end), ctx) });
            i = end + 1;
            continue;
          }
        }
      }

      // Autolink URL
      if ((ch === 'h' || ch === 'w') && (input.startsWith('https://', i) || input.startsWith('http://', i))) {
        const urlMatch = input.slice(i).match(/^https?:\/\/[^\s<>"')\]]+/);
        if (urlMatch) {
          flush();
          const url = urlMatch[0].replace(/[.,;:!?]+$/, '');
          nodes.push({ type: 'link', href: url, children: [{ type: 'text', value: url }] });
          i += url.length;
          continue;
        }
      }

      // @mention (avoid matching inside emails)
      if (ch === '@' && (i === 0 || /[\s([{]/.test(input[i - 1]))) {
        const m = input.slice(i).match(/^@([a-zA-Z0-9_.-]{2,32})/);
        if (m) {
          flush();
          ctx.mentions.add(m[1]);
          nodes.push({ type: 'mention', value: m[1] });
          i += m[0].length;
          continue;
        }
      }

      // #hashtag (avoid hex colors or heading marks)
      if (ch === '#' && (i === 0 || /\s/.test(input[i - 1]))) {
        const m = input.slice(i).match(/^#([a-zA-Z][a-zA-Z0-9_-]{1,28})/);
        if (m) {
          flush();
          ctx.tags.add(m[1]);
          nodes.push({ type: 'hashtag', value: m[1] });
          i += m[0].length;
          continue;
        }
      }

      buf += ch;
      i++;
    }

    flush();

    // Expand abbreviations on plain text nodes using cached regex
    if (ctx.config.enableAbbreviations) {
      if (ctx.abbrRegex === undefined) {
        const keys = Object.keys(ctx.abbreviations).filter(Boolean).sort((a, b) => b.length - a.length);
        if (keys.length > 0) {
          const escaped = keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
          ctx.abbrRegex = new RegExp(`\\b(${escaped.join('|')})\\b`, 'g');
        } else {
          ctx.abbrRegex = null;
        }
      }
      if (ctx.abbrRegex) {
        return expandAbbreviations(nodes, ctx.abbreviations, ctx.abbrRegex);
      }
    }

    return nodes;
  }
}

function stripCommentsPreservingCode(input: string): string {
  if (!input.includes('%%')) return input;
  const lines = input.split('\n');
  let inFence = false;
  return lines
    .map((line) => {
      if (/^ {0,3}(`{3,}|~{3,})/.test(line)) {
        inFence = !inFence;
        return line;
      }
      if (inFence) return line;
      return line.replace(/%%[\s\S]*?%%/g, '');
    })
    .join('\n');
}

function getIndent(line: string): number {
  const m = line.match(/^(\s*)/);
  if (!m) return 0;
  return m[1].replace(/\t/g, '  ').length;
}

function matchListItem(line: string): {
  indent: number;
  ordered: boolean;
  style: 'decimal' | 'alpha' | 'roman' | 'bullet';
  start?: number;
  marker: string;
  content: string;
  checked?: ListItemNode['checked'];
} | null {
  const indent = getIndent(line);
  const trimmed = line.slice(line.search(/\S|$/)).trimEnd();

  const bullet = trimmed.match(/^([-*+])\s+(.*)$/);
  if (bullet) {
    let content = bullet[2];
    let checked: ListItemNode['checked'];
    const task = content.match(/^\[([ xX/\-!?])\]\s+(.*)$/);
    if (task) {
      const sym = task[1].toLowerCase();
      checked =
        sym === 'x' ? true : sym === '/' ? 'partial' : sym === '-' ? 'cancelled' : sym === '!' ? 'important' : sym === '?' ? 'question' : false;
      content = task[2];
    }
    return { indent, ordered: false, style: 'bullet', marker: bullet[1], content, checked };
  }

  const ordered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
  if (ordered) {
    return {
      indent,
      ordered: true,
      style: 'decimal',
      start: parseInt(ordered[1], 10),
      marker: ordered[1],
      content: ordered[2],
    };
  }

  const alpha = trimmed.match(/^([a-z])[.)]\s+(.*)$/);
  if (alpha) {
    return {
      indent,
      ordered: true,
      style: 'alpha',
      start: alpha[1].charCodeAt(0) - 96,
      marker: alpha[1],
      content: alpha[2],
    };
  }

  return null;
}

function isTableStart(lines: string[], idx: number): boolean {
  if (idx + 1 >= lines.length) return false;
  const header = lines[idx].trim();
  const delim = lines[idx + 1].trim();
  if (!header.includes('|') || !delim.includes('|')) return false;
  return /^\|?(\s*:?-{2,}[:.]?\s*\|)+\s*:?-{2,}[:.]?\s*\|?$/.test(delim) || /^\|?\s*:?-{2,}[:.]?\s*\|?$/.test(delim);
}

function splitTableRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells: string[] = [];
  let current = '';
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') {
      current += '|';
      i++;
      continue;
    }
    if (s[i] === '`') inCode = !inCode;
    if (s[i] === '|' && !inCode) {
      cells.push(current);
      current = '';
    } else {
      current += s[i];
    }
  }
  cells.push(current);
  return cells;
}

function findInlineMathEnd(input: string, start: number): number {
  for (let i = start; i < input.length; i++) {
    if (input[i] === '\\') { i++; continue; }
    if (input[i] === '$') {
      if (i === start || input[i - 1] === ' ') return -1;
      if (i + 1 < input.length && /\d/.test(input[i + 1])) return -1;
      return i;
    }
  }
  return -1;
}

function findEmphasisEnd(input: string, start: number, delim: string): number {
  for (let i = start; i < input.length; i++) {
    if (input[i] === '\\') { i++; continue; }
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end !== -1) { i = end; continue; }
    }
    if (input[i] === delim) return i;
  }
  return -1;
}

function extractImagesFromLines(lines: string[]): Array<{ alt: string; url: string; caption?: string }> {
  const images: Array<{ alt: string; url: string; caption?: string }> = [];
  const regex = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g;
  for (const line of lines) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      images.push({ alt: m[1], url: m[2], caption: m[3] });
    }
  }
  return images;
}

function expandAbbreviations(nodes: InlineNode[], abbrs: Record<string, string>, regex: RegExp): InlineNode[] {
  const out: InlineNode[] = [];
  for (const node of nodes) {
    if (node.type !== 'text' || !node.value) {
      out.push(node);
      continue;
    }
    regex.lastIndex = 0;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(node.value)) !== null) {
      if (match.index > lastIndex) {
        out.push({ type: 'text', value: node.value.slice(lastIndex, match.index) });
      }
      out.push({ type: 'abbr', value: match[1], title: abbrs[match[1]] });
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < node.value.length) {
      out.push({ type: 'text', value: node.value.slice(lastIndex) });
    }
    regex.lastIndex = 0;
  }
  return out;
}

/**
 * Post-pass resolving forward equation references (\eqref / \ref) and footnote references
 * declared later in the document.
 */
function resolveForwardRefs(blocks: BlockNode[], ctx: ParseContext): void {
  const walkInlines = (nodes?: InlineNode[]) => {
    if (!nodes) return;
    for (const n of nodes) {
      if (n.type === 'eqRef' && n.target) {
        const num = ctx.eqMap.get(n.target);
        if (num !== undefined) n.value = `(${num})`;
      } else if (n.type === 'footnoteRef' && n.target) {
        const def = ctx.footnoteMap.get(n.target);
        if (def) {
          n.value = String(def.index);
          n.title = def.content;
        }
      }
      if (n.children) walkInlines(n.children);
    }
  };
  const walkBlocks = (list?: BlockNode[]) => {
    if (!list) return;
    for (const b of list) {
      walkInlines(b.children);
      walkBlocks(b.blocks);
      if (b.items) b.items.forEach((it) => walkBlocks(it.children));
      if (b.tableData) {
        b.tableData.headers.forEach((c) => walkInlines(c.children));
        b.tableData.rows.forEach((r) => r.forEach((c) => walkInlines(c.children)));
        b.tableData.footer?.forEach((c) => walkInlines(c.children));
      }
      if (b.definitions) {
        b.definitions.forEach((d) => {
          walkInlines(d.term);
          d.descriptions.forEach((desc) => walkInlines(desc));
        });
      }
    }
  };
  walkBlocks(blocks);
}

