import hljs from 'highlight.js';
import { escapeHtml } from './security';

const LANGUAGE_ALIASES: Record<string, string> = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  py3: 'python',
  rb: 'ruby',
  rs: 'rust',
  kt: 'kotlin',
  kts: 'kotlin',
  cs: 'csharp',
  'c#': 'csharp',
  'c++': 'cpp',
  cc: 'cpp',
  h: 'c',
  hpp: 'cpp',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  terminal: 'bash',
  ps1: 'powershell',
  pwsh: 'powershell',
  yml: 'yaml',
  toml: 'ini',
  md: 'markdown',
  mdx: 'markdown',
  gql: 'graphql',
  sol: 'solidity',
  ex: 'elixir',
  exs: 'elixir',
  erl: 'erlang',
  hs: 'haskell',
  pl: 'perl',
  asm: 'x86asm',
  s: 'x86asm',
  docker: 'dockerfile',
  make: 'makefile',
  mk: 'makefile',
  tex: 'latex',
  tf: 'hcl',
  vue: 'xml',
  svelte: 'xml',
  svg: 'xml',
  html: 'xml',
  htm: 'xml',
  text: 'plaintext',
  txt: 'plaintext',
  plain: 'plaintext',
};

const FILE_EXT_MAP: Record<string, string> = {
  javascript: 'js', typescript: 'ts', python: 'py', java: 'java', c: 'c', cpp: 'cpp',
  csharp: 'cs', rust: 'rs', go: 'go', swift: 'swift', kotlin: 'kt', php: 'php',
  ruby: 'rb', dart: 'dart', r: 'r', julia: 'jl', lua: 'lua', bash: 'sh',
  powershell: 'ps1', sql: 'sql', xml: 'html', css: 'css', scss: 'scss', json: 'json',
  yaml: 'yaml', ini: 'toml', markdown: 'md', graphql: 'graphql', haskell: 'hs',
  elixir: 'ex', erlang: 'erl', scala: 'scala', perl: 'pl', x86asm: 'asm',
  dockerfile: 'Dockerfile', makefile: 'Makefile', latex: 'tex', diff: 'diff',
  solidity: 'sol', zig: 'zig', plaintext: 'txt',
};

/**
 * Curated list of supported languages advertised in docs & checks.
 * highlight.js itself ships with 190+ languages.
 */
export function listSupportedLanguages(): string[] {
  return hljs.listLanguages().sort();
}

export function normalizeLanguage(rawLang: string): string {
  const cleaned = (rawLang || '').toLowerCase().trim();
  if (!cleaned) return '';
  if (LANGUAGE_ALIASES[cleaned]) return LANGUAGE_ALIASES[cleaned];
  if (hljs.getLanguage(cleaned)) return cleaned;
  return cleaned;
}

export function getExtensionForLanguage(lang: string): string {
  const norm = normalizeLanguage(lang);
  return FILE_EXT_MAP[norm] ?? (norm || 'txt');
}

export interface CodeAnnotation {
  line: number;
  kind: 'note' | 'warn' | 'focus' | 'error';
  text: string;
}

export interface HighlightResult {
  html: string;
  lines: string[];
  language: string;
  detected: boolean;
  annotations: CodeAnnotation[];
  isDiff: boolean;
}

const AUTO_DETECT_LANGUAGES = [
  'javascript', 'typescript', 'python', 'java', 'c', 'cpp', 'csharp',
  'rust', 'go', 'swift', 'kotlin', 'php', 'ruby', 'sql', 'bash',
  'xml', 'css', 'scss', 'json', 'yaml', 'ini', 'markdown', 'graphql', 'diff',
];

const HIGHLIGHT_CACHE = new Map<string, HighlightResult>();
const MAX_HIGHLIGHT_CACHE = 160;

function fastHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${(h >>> 0).toString(36)}:${str.length}`;
}

export function extractAnnotations(code: string): CodeAnnotation[] {
  const out: CodeAnnotation[] = [];
  const rawLines = code.split('\n');
  rawLines.forEach((line, idx) => {
    const match = line.match(/(?:\/\/|#|\/\*|--)\s*\[!(note|warn|warning|focus|error)\]\s*(.*)$/i);
    if (match) {
      const rawKind = match[1].toLowerCase();
      const kind: CodeAnnotation['kind'] =
        rawKind === 'warning' ? 'warn' : (rawKind as CodeAnnotation['kind']);
      out.push({
        line: idx + 1,
        kind,
        text: match[2].replace(/\*\/\s*$/, '').trim() || kind.toUpperCase(),
      });
    }
  });
  return out;
}

export function highlightCode(code: string, requestedLang: string): HighlightResult {
  const normalized = normalizeLanguage(requestedLang);
  const cacheKey = `${normalized}|${fastHash(code)}`;
  const cached = HIGHLIGHT_CACHE.get(cacheKey);
  if (cached) {
    // Refresh insertion order for LRU behavior
    HIGHLIGHT_CACHE.delete(cacheKey);
    HIGHLIGHT_CACHE.set(cacheKey, cached);
    return cached;
  }

  const annotations = extractAnnotations(code);
  const isDiff = normalized === 'diff';

  let html = '';
  let language = normalized || 'plaintext';
  let detected = false;

  try {
    if (normalized && hljs.getLanguage(normalized)) {
      const res = hljs.highlight(code, { language: normalized, ignoreIllegals: true });
      html = res.value;
      language = normalized;
    } else if (!normalized || normalized === 'auto') {
      const auto = hljs.highlightAuto(code.slice(0, 6000), AUTO_DETECT_LANGUAGES);
      html = auto.value;
      language = auto.language || 'plaintext';
      detected = Boolean(auto.language);
    } else {
      html = escapeHtml(code);
      language = normalized;
    }
  } catch {
    html = escapeHtml(code);
    language = 'plaintext';
  }

  // Safely split highlighted HTML into individual lines without breaking open spans
  const lines = splitHighlightedHtmlByLine(html);
  const result: HighlightResult = { html, lines, language, detected, annotations, isDiff };
  if (HIGHLIGHT_CACHE.size >= MAX_HIGHLIGHT_CACHE) {
    const oldest = HIGHLIGHT_CACHE.keys().next().value;
    if (oldest) HIGHLIGHT_CACHE.delete(oldest);
  }
  HIGHLIGHT_CACHE.set(cacheKey, result);
  return result;
}

function splitHighlightedHtmlByLine(html: string): string[] {
  const rawLines = html.split('\n');
  const openTags: string[] = [];
  return rawLines.map((line) => {
    const prefix = openTags.join('');
    const tagRegex = /<\/?span\b[^>]*>/gi;
    let match: RegExpExecArray | null;
    while ((match = tagRegex.exec(line)) !== null) {
      const tag = match[0];
      if (tag.startsWith('</')) {
        openTags.pop();
      } else {
        openTags.push(tag);
      }
    }
    const suffix = '</span>'.repeat(openTags.length);
    return prefix + line + suffix;
  });
}

export function computeFoldRanges(lines: string[]): Record<number, number> {
  const folds: Record<number, number> = {};
  const stack: Array<{ line: number; char: string }> = [];
  lines.forEach((line, idx) => {
    const opens = (line.match(/\{/g) || []).length;
    const closes = (line.match(/\}/g) || []).length;
    if (opens > closes) {
      stack.push({ line: idx, char: '{' });
    } else if (closes > opens && stack.length > 0) {
      const start = stack.pop()!;
      if (idx - start.line >= 2) {
        folds[start.line] = idx;
      }
    }
  });
  return folds;
}

export function parseLineHighlights(spec: string): number[] {
  const out = new Set<number>();
  if (!spec) return [];
  for (const part of spec.split(',')) {
    const trimmed = part.trim();
    const range = trimmed.match(/^(\d+)-(\d+)$/);
    if (range) {
      const a = Math.max(1, parseInt(range[1], 10));
      const b = Math.min(5000, parseInt(range[2], 10));
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(i);
    } else if (/^\d+$/.test(trimmed)) {
      out.add(parseInt(trimmed, 10));
    }
  }
  return Array.from(out).sort((a, b) => a - b);
}
