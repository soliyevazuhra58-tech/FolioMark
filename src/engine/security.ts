import DOMPurify from 'dompurify';
import type { SecurityProfile } from './types';

const ALLOWED_IFRAME_HOSTS = new Set([
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
  'player.vimeo.com',
  'codepen.io',
]);

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

const DANGEROUS_HTML_TAGS = [
  'script',
  'style',
  'object',
  'embed',
  'applet',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'meta',
  'base',
  'link',
  'frame',
  'frameset',
  'noscript',
];

const DANGEROUS_STYLE_PROPS = /expression|javascript:|vbscript:|url\s*\(|behavior|-moz-binding|@import/i;

const FORBIDDEN_HTML_ATTRS = [
  'style',
  'onerror',
  'onload',
  'onclick',
  'ondblclick',
  'onmouseover',
  'onmouseenter',
  'onmouseleave',
  'onmousedown',
  'onmouseup',
  'onpointerover',
  'onpointerdown',
  'onfocus',
  'onblur',
  'oninput',
  'onchange',
  'onsubmit',
  'onreset',
  'oninvalid',
  'onkeydown',
  'onkeyup',
  'onkeypress',
  'oncopy',
  'oncut',
  'onpaste',
  'onwheel',
  'ondrag',
  'ondrop',
  'ontoggle',
  'onbeforetoggle',
  'onanimationstart',
  'onanimationend',
  'onanimationiteration',
  'ontransitionend',
  'onbegin',
  'onend',
  'onrepeat',
  'onscroll',
  'onresize',
  'onauxclick',
  'srcdoc',
  'formaction',
  'action',
  'ping',
  'xlink:href',
];

export interface SecurityAuditItem {
  rule: string;
  severity: 'info' | 'warning' | 'error';
  message: string;
}

/**
 * Checks whether a URL returned by sanitizeUrl() was neutralized by security policy.
 */
export function isBlockedUrl(url: string | undefined): boolean {
  return Boolean(url && url.startsWith('#blocked'));
}

/**
 * Decodes HTML numeric/named entities commonly used to obfuscate URL protocols
 * (e.g. "&#106;avascript:", "java&#x09;script:", "javascript&colon;").
 */
function decodeEntitiesForProtocolCheck(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec: string) => {
      const code = parseInt(dec, 10);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&colon;/gi, ':')
    .replace(/&sol;/gi, '/');
}

/**
 * Strips control chars, zero-width chars, and whitespace used to evade scheme checks.
 */
function normalizeForProtocolCheck(input: string): string {
  const decoded = decodeEntitiesForProtocolCheck(input);
  // eslint-disable-next-line no-control-regex
  return decoded.replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\uFEFF\s]+/g, '');
}

/**
 * Validates whether a URL is safe to use in links or images.
 * Allows relative paths, hash anchors, http, https, mailto, tel, and safe raster data URLs for images only.
 */
export function sanitizeUrl(raw: string | undefined, opts?: { allowDataImage?: boolean }): string {
  if (!raw) return '#';
  const trimmed = raw.trim();
  if (!trimmed) return '#';

  const cleaned = normalizeForProtocolCheck(trimmed);
  if (!cleaned) return '#';

  // Block backslash protocol-relative bypasses (e.g. "\\evil.com" or "/\evil.com")
  if (cleaned.startsWith('\\') || cleaned.startsWith('/\\') || trimmed.startsWith('\\') || trimmed.startsWith('/\\')) {
    return '#blocked-invalid-url';
  }

  // Handle protocol-relative URLs by upgrading to https and validating strictly
  if (cleaned.startsWith('//')) {
    try {
      const upgraded = new URL(`https:${trimmed}`);
      if (!SAFE_URL_PROTOCOLS.has(upgraded.protocol)) return '#blocked-protocol';
      return upgraded.toString();
    } catch {
      return '#blocked-invalid-url';
    }
  }

  if (cleaned.startsWith('#') || cleaned.startsWith('/') || cleaned.startsWith('./') || cleaned.startsWith('../')) {
    // Reject sneaky protocol-like substrings right after entities were decoded
    const beforeDelim = cleaned.toLowerCase();
    if (beforeDelim.startsWith('#') || beforeDelim.startsWith('/') || beforeDelim.startsWith('./') || beforeDelim.startsWith('../')) {
      return trimmed;
    }
  }

  const lower = cleaned.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('jscript:') ||
    lower.startsWith('livescript:') ||
    lower.startsWith('ecmascript:') ||
    lower.startsWith('mocha:') ||
    lower.startsWith('file:') ||
    lower.startsWith('blob:') ||
    lower.startsWith('filesystem:') ||
    lower.startsWith('jar:') ||
    lower.startsWith('mhtml:') ||
    lower.startsWith('wyciwyg:')
  ) {
    return '#blocked-unsafe-url';
  }

  if (lower.startsWith('data:')) {
    if (
      opts?.allowDataImage &&
      /^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=]+$/i.test(cleaned)
    ) {
      return cleaned;
    }
    return '#blocked-data-url';
  }

  // Any colon before the first '/', '?', or '#' must be an explicitly allowlisted protocol
  const beforeDelimiter = lower.split(/[/?#]/, 1)[0];
  if (beforeDelimiter.includes(':')) {
    try {
      const parsed = new URL(trimmed);
      if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
        return '#blocked-protocol';
      }
      return parsed.toString();
    } catch {
      return '#blocked-unsafe-url';
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return '#blocked-protocol';
    }
    return parsed.toString();
  } catch {
    // Allow plain relative filenames like "diagram.png" or "guide.md" without backslashes or scheme colons
    if (/^[a-zA-Z0-9._/-]+([?#].*)?$/.test(trimmed) && !trimmed.includes('\\') && !beforeDelimiter.includes(':')) {
      return trimmed;
    }
    return '#blocked-invalid-url';
  }
}

export function isExternalUrl(url: string): boolean {
  try {
    if (!/^https?:\/\//i.test(url)) return false;
    const parsed = new URL(url);
    if (typeof window !== 'undefined' && window.location) {
      return parsed.host !== window.location.host;
    }
    return true;
  } catch {
    return false;
  }
}

export function isAllowedIframeUrl(raw: string): { allowed: boolean; safeUrl?: string; reason?: string } {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') {
      return { allowed: false, reason: 'Only HTTPS embeds are permitted.' };
    }
    if (!ALLOWED_IFRAME_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { allowed: false, reason: `Embed host "${parsed.hostname}" is not in the allowlist.` };
    }
    return { allowed: true, safeUrl: parsed.toString() };
  } catch {
    return { allowed: false, reason: 'Invalid embed URL.' };
  }
}

export function extractYouTubeId(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/');
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts');
      if (embedIdx >= 0 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractVimeoId(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = url.pathname.match(/(\d{6,12})/);
      return match ? match[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeCssColor(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) return trimmed;
  if (/^(rgb|hsl)a?\(\s*[0-9.,%\s/]+\)$/i.test(trimmed)) return trimmed;
  if (/^[a-z]{3,24}$/i.test(trimmed) && !DANGEROUS_STYLE_PROPS.test(trimmed)) return trimmed;
  return undefined;
}

export function sanitizeCssSnippet(css: string): string {
  if (!css) return '';
  // Strip CSS comments first so tricks like "java/*x*/script:" cannot bypass sanitization
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/behavior\s*:[^;}]*/gi, '')
    .replace(/-moz-binding\s*:[^;}]*/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/url\s*\(\s*['"]?\s*(?!https?:|\/|#)/gi, 'url(about:blank')
    .replace(/<\s*\/?\s*[a-z!][^>]*>/gi, '');
}

/**
 * Fallback deterministic HTML sanitizer for non-DOM environments (Node CLI tests).
 */
function sanitizeHtmlFallback(html: string): string {
  let out = html;
  for (const tag of DANGEROUS_HTML_TAGS) {
    const paired = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    const single = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    out = out.replace(paired, '').replace(single, '');
  }
  out = out.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '');
  out = out.replace(/<iframe\b[^>]*\/?>/gi, '');
  out = out.replace(/\s+(?:on[a-z]+|srcdoc|formaction|xlink:href)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(
    /\s+(href|src|action)\s*=\s*(["'])([\s\S]*?)\2/gi,
    (_m, attr: string, quote: string, val: string) => {
      const safe = sanitizeUrl(val, { allowDataImage: attr.toLowerCase() === 'src' });
      if (isBlockedUrl(safe)) return ` ${attr}=${quote}#blocked${quote}`;
      return ` ${attr}=${quote}${safe}${quote}`;
    },
  );
  out = out.replace(
    /\s+(href|src|action)\s*=\s*([^\s>"']+)/gi,
    (_m, attr: string, val: string) => {
      const safe = sanitizeUrl(val, { allowDataImage: attr.toLowerCase() === 'src' });
      if (isBlockedUrl(safe)) return ` ${attr}="#blocked"`;
      return ` ${attr}="${safe}"`;
    },
  );
  return out;
}

let purifyHooksInstalled = false;
function ensurePurifyHooks(): void {
  if (purifyHooksInstalled || typeof window === 'undefined' || !DOMPurify?.addHook) return;
  purifyHooksInstalled = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (!(node instanceof Element)) return;
    // Enforce strict URL sanitization on href, src, and poster attributes
    for (const attr of ['href', 'src', 'poster'] as const) {
      if (!node.hasAttribute(attr)) continue;
      const val = node.getAttribute(attr) ?? '';
      const allowDataImage = attr === 'src' || attr === 'poster';
      const safe = sanitizeUrl(val, { allowDataImage });
      if (isBlockedUrl(safe)) {
        node.removeAttribute(attr);
      } else {
        node.setAttribute(attr, safe);
      }
    }
    if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
      node.setAttribute('rel', 'noopener noreferrer nofollow');
    }
    // Strip any remaining inline event handler attributes defensively
    for (const a of Array.from(node.attributes)) {
      if (/^on[a-z]+$/i.test(a.name)) {
        node.removeAttribute(a.name);
      }
    }
  });
}

export function sanitizeHtml(html: string, profile: SecurityProfile = 'balanced'): string {
  if (!html) return '';
  if (typeof window === 'undefined' || !DOMPurify || typeof DOMPurify.sanitize !== 'function') {
    return sanitizeHtmlFallback(html);
  }
  ensurePurifyHooks();

  const forbidTags =
    profile === 'strict'
      ? [...DANGEROUS_HTML_TAGS, 'iframe', 'svg', 'math', 'audio', 'video']
      : [...DANGEROUS_HTML_TAGS, 'iframe'];

  const forbidAttrs =
    profile === 'strict'
      ? FORBIDDEN_HTML_ATTRS
      : FORBIDDEN_HTML_ATTRS.filter((a) => a !== 'style');

  const clean = DOMPurify.sanitize(html, {
    FORBID_TAGS: forbidTags,
    FORBID_ATTR: forbidAttrs,
    ALLOW_DATA_ATTR: profile !== 'strict',
    ALLOW_UNKNOWN_PROTOCOLS: false,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
  });

  return String(clean);
}

export function sanitizeSvg(svg: string): string {
  if (!svg) return '';
  if (typeof window === 'undefined' || !DOMPurify || typeof DOMPurify.sanitize !== 'function') {
    return sanitizeHtmlFallback(svg).replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '');
  }
  ensurePurifyHooks();
  return String(
    DOMPurify.sanitize(svg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'animate', 'set', 'mpath'],
      FORBID_ATTR: [
        'onerror',
        'onload',
        'onclick',
        'onmouseover',
        'onfocus',
        'onanimationstart',
        'onbegin',
        'onend',
        'onrepeat',
        'formaction',
        'href',
        'xlink:href',
      ],
      ALLOW_UNKNOWN_PROTOCOLS: false,
    }),
  );
}

/**
 * Neutralize spreadsheet formula injection when exporting CSV/TSV cells.
 */
export function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (/[",\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function sanitizeFilename(name: string, fallback = 'document'): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

/**
 * Recursively strips prototype pollution keys from parsed frontmatter objects.
 */
export function stripDangerousKeys(obj: unknown, depth = 0): unknown {
  if (depth > 12 || obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map((v) => stripDangerousKeys(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = stripDangerousKeys(v, depth + 1);
  }
  return out;
}

export function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Removes fenced code blocks, inline code spans, and HTML comments so prose
 * documenting security syntax (e.g. `javascript:`) does not trigger false positives.
 */
function stripCodeForAudit(raw: string): string {
  const lines = raw.split(/\r?\n/);
  const kept: string[] = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  for (const line of lines) {
    const trimmed = line.trimStart();
    if (!inFence) {
      const m = trimmed.match(/^(`{3,}|~{3,})/);
      if (m) {
        inFence = true;
        fenceChar = m[1][0];
        fenceLen = m[1].length;
        continue;
      }
      // Strip inline code spans linearly
      let out = '';
      let i = 0;
      while (i < line.length) {
        if (line[i] === '`') {
          let ticks = 0;
          while (i + ticks < line.length && line[i + ticks] === '`') ticks++;
          const closeIdx = line.indexOf('`'.repeat(ticks), i + ticks);
          if (closeIdx !== -1) {
            i = closeIdx + ticks;
            continue;
          }
          out += line.slice(i, i + ticks);
          i += ticks;
          continue;
        }
        out += line[i++];
      }
      kept.push(out);
    } else {
      const closeRe = new RegExp(`^${fenceChar}{${fenceLen},}\\s*$`);
      if (closeRe.test(trimmed)) {
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
      }
    }
  }

  return kept.join('\n').replace(/<!--[\s\S]*?-->/g, '');
}

export function auditMarkdownSecurity(raw: string): SecurityAuditItem[] {
  const findings: SecurityAuditItem[] = [];
  const scannable = stripCodeForAudit(raw);
  const decoded = decodeEntitiesForProtocolCheck(scannable);

  if (/<script\b/i.test(scannable)) {
    findings.push({ rule: 'no-script-tag', severity: 'info', message: 'Script tag stripped automatically during rendering.' });
  }
  if (/\bon(error|load|click|mouseover|mouseenter|focus|blur|submit|input|toggle|animationstart|begin)\s*=/i.test(scannable)) {
    findings.push({ rule: 'no-inline-handlers', severity: 'info', message: 'Inline event handler attribute stripped automatically.' });
  }
  if (/(?:javascript|vbscript|jscript|livescript)\s*:/i.test(decoded)) {
    findings.push({ rule: 'safe-url-scheme', severity: 'info', message: 'Unsafe URL protocol neutralized automatically.' });
  }
  if (/data\s*:\s*(?:text\/html|image\/svg\+xml)/i.test(decoded)) {
    findings.push({ rule: 'no-data-html', severity: 'info', message: 'Unsafe data URL neutralized automatically.' });
  }
  if (/<iframe\b/i.test(scannable)) {
    findings.push({ rule: 'iframe-restricted', severity: 'warning', message: 'Raw iframe detected — restricted by allowlist and sandbox.' });
  }
  if (/<object\b|<embed\b/i.test(scannable)) {
    findings.push({ rule: 'no-plugins', severity: 'warning', message: 'Embedded plugin tag (<object>/<embed>) detected — blocked.' });
  }
  if (/expression\s*\(/i.test(scannable)) {
    findings.push({ rule: 'no-css-expression', severity: 'warning', message: 'Legacy CSS expression() detected — sanitized.' });
  }
  return findings;
}
