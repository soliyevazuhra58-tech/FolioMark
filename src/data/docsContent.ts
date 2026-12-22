export interface DocSection {
  id: string;
  title: string;
  summary: string;
  markdown: string;
}

export const DOC_SECTIONS: DocSection[] = [
  {
    id: 'overview',
    title: 'Overview & Quick Start',
    summary: 'How FolioMark parses, validates, secures, and renders Markdown documents.',
    markdown: `# FolioMark Engine Documentation

FolioMark is a modular, production-grade Markdown rendering engine designed for documentation sites, knowledge vaults, technical publications, and interactive writing workbenches.

## Architecture Pipeline

1. **Pre-Processing**: Normalizes line endings, Unicode NFC, Uzbek apostrophes, streaming fences, and Obsidian comments.
2. **Security Audit**: Scans for unsafe tags, inline handlers, protocol tricks, and enforces input/recursion caps.
3. **Two-Pass AST Parsing**: Hoists reference links, footnotes, and abbreviations before linear-time block and inline tokenization.
4. **Plugin Lifecycle**: Runs \`beforeParse\`, \`transformAst\`, and \`afterParse\` hooks cleanly.
5. **Memoized Rendering**: Caches AST results via an FNV-1a hash LRU cache and renders React components with optional virtualization.
6. **Sanitized Output**: Passes raw HTML through DOMPurify and diagram SVG through DOMPurify's SVG profile.

## Quick Usage

\`\`\`typescript
import { MarkdownRenderer } from './engine';

const renderer = new MarkdownRenderer();
const doc = renderer.parse('# Hello **World**\\n\\n$$E = mc^2$$');
const html = renderer.serializer.toHtml(doc);
const report = renderer.validator.validate(doc);
\`\`\`
`,
  },
  {
    id: 'syntax',
    title: 'Syntax Reference',
    summary: 'Complete cheat sheet covering CommonMark, GFM, Extra, math, containers, and inline components.',
    markdown: `# Syntax Reference

| Feature | Markdown Syntax | Output |
| :--- | :--- | :--- |
| Bold / Italic | \`**bold** *italic*\` | **bold** *italic* |
| Underline / Highlight | \`++under++ ==mark==\` | ++under++ ==mark== |
| Strike / Diff | \`~~del~~ {+add+} {-rem-}\` | ~~del~~ {+add+} {-rem-} |
| Sub / Sup | \`H~2~O  x^2^\` | H~2~O  x^2^ |
| Spoiler | \`||hidden||\` | ||hidden|| |
| Keycap | \`[[Ctrl+K]]\` | [[Ctrl+K]] |
| Emoji | \`:rocket: :shield:\` | :rocket: :shield: |
| Wikilink | \`[[Page|Alias]]\` | Internal navigation |
| Ruby | \`[漢字](^かんじ)\` | [漢字](^かんじ) |
| Inline Math | \`$E = mc^2$\` | $E = mc^2$ |
| Chemistry | \`$\\ce{H2O}$\` | $\\ce{H2O}$ |
| Badge | \`:badge[Beta]{info}\` | :badge[Beta]{info} |
| Progress | \`:progress[72]{Done}\` | :progress[72]{Done} |
| Rating | \`:rating[4.8/5]\` | :rating[4.8/5] |

## Custom Container Blocks

\`\`\`markdown
:::note Optional Title
Content rendered inside a clean callout surface.
:::

:::tabs
@tab First
Tab panel one content.
@tab Second
Tab panel two content.
:::
\`\`\`

## Code Block Attributes

\`\`\`markdown
\\\`\\\`\\\`typescript title="app.ts" {2,4-6} start=10 wrap editable run fold
console.log("hello");
\\\`\\\`\\\`
\`\`\`
`,
  },
  {
    id: 'api',
    title: 'Developer API',
    summary: 'Reference documentation for MarkdownRenderer, Parser, Serializer, Validator, and Config.',
    markdown: `# Developer API Reference

All public APIs are exported from \`src/engine/index.ts\`.

## Core Classes

- **\`MarkdownRenderer\`**: Facade orchestrating parser, plugin hooks, LRU cache, serializer, and validator.
- **\`MarkdownParser\`**: Extensible CommonMark/GFM/Extra/Container AST parser with \`registerExtension()\`.
- **\`MarkdownSerializer\`**: Converts \`ParsedDocument\` to HTML, Markdown, Plain Text, TOC Markdown, or JSON AST.
- **\`MarkdownValidator\`**: Audits heading hierarchy, missing alt text, broken footnotes, security risks, and Zod configs.

## Methods

| Method | Signature | Description |
| :--- | :--- | :--- |
| \`parse\` | \`(md, config?, opts?) => ParsedDocument\` | Parses Markdown into typed AST with metadata & diagnostics. |
| \`renderToHtml\` | \`(md, config?) => string\` | One-call sanitized HTML string rendering. |
| \`validate\` | \`(md, config?) => ValidationReport\` | Runs accessibility, link, and security checks. |
| \`use\` | \`(plugin: MarkdownPlugin) => this\` | Registers a plugin and invalidates cache. |
| \`registerExtension\` | \`(ext: MarkdownExtension) => this\` | Registers custom block or inline syntax handler. |
`,
  },
  {
    id: 'plugins',
    title: 'Plugin Development Guide',
    summary: 'Create custom syntax extensions and lifecycle plugins safely.',
    markdown: `# Plugin & Extension Development Guide

A **plugin** transforms raw Markdown, parsed ASTs, or document metadata through lifecycle hooks. An **extension** registers brand-new block or inline syntax rules.

\`\`\`typescript
import type { MarkdownPlugin, MarkdownExtension } from './engine';

export const myPlugin: MarkdownPlugin = {
  id: 'company-terminology',
  name: 'Terminology Helper',
  description: 'Highlights glossary terms cleanly.',
  version: '1.0.0',
  enabledByDefault: true,
  beforeParse(markdown, config) {
    return markdown.replace(/\\bRFC-(\\d+)\\b/g, '[RFC-$1](https://datatracker.ietf.org/doc/html/rfc$1)');
  },
  afterParse(doc) {
    return doc;
  },
};

export const customBlockExt: MarkdownExtension = {
  id: 'callout-banner',
  name: 'Quick Banner',
  description: 'Renders ::hello Name as a hero banner.',
  blockHandler(lines, startIndex) {
    const m = lines[startIndex].match(/^::hello\\s+(.+)$/);
    if (!m) return null;
    return {
      node: { type: 'hero', containerArgs: \`Hello, \${m[1]}\`, sourceLine: startIndex + 1 },
      nextIndex: startIndex + 1,
    };
  },
};
\`\`\`
`,
  },
  {
    id: 'themes',
    title: 'Theme Development Guide',
    summary: 'Author custom document themes and syntax token palettes with CSS variables.',
    markdown: `# Theme Development Guide

Every document theme is driven by 12 semantic CSS custom properties, making light, dark, and high-contrast WCAG AAA themes deterministic with zero contrast inversion bugs.

\`\`\`css
:root {
  --md-bg: #ffffff;
  --md-surface: #f6f8fb;
  --md-border: #e2e8f0;
  --md-ink: #1e293b;
  --md-heading: #0f172a;
  --md-muted: #475569;
  --md-accent: #1d4ed8;
  --md-accent-soft: rgba(29, 78, 216, 0.08);
  --md-code-bg: #f4f6f9;
  --md-code-ink: #0f172a;
  --md-mark-bg: #fef08a;
  --md-mark-ink: #0f172a;
}
\`\`\`

Export your active configuration as CSS directly from **Customizer → Export CSS**.
`,
  },
  {
    id: 'advanced',
    title: 'Advanced Usage Guide',
    summary: 'Streaming Markdown, huge documents, security hardening, and custom macros.',
    markdown: `# Advanced Usage Guide

## Streaming Markdown

Pass \`{ streaming: true }\` to \`renderer.parse()\` when rendering token-by-token responses. FolioMark automatically closes incomplete code fences and \`$$\` math delimiters until the stream completes.

## Large Documents & Virtualization

Documents exceeding \`virtualizeThreshold\` (default 220 blocks) automatically engage windowed slicing alongside CSS \`content-visibility: auto\`.

## Security Profiles

- **strict**: Strips styles, SVG, audio, video, and data attributes in raw HTML.
- **balanced** *(default)*: Allows safe semantic HTML while stripping scripts, iframes, plugins, and event handlers.
- **permissive**: Allows data attributes while still blocking scripts, inline handlers, and unsafe URL schemes.
`,
  },
  {
    id: 'migration',
    title: 'Migration Guide',
    summary: 'Upgrade cleanly from marked, markdown-it, or remark.',
    markdown: `# Migration Guide

| Legacy Library | Legacy Call | FolioMark Equivalent |
| :--- | :--- | :--- |
| \`marked\` | \`marked.parse(md)\` | \`renderer.renderToHtml(md)\` |
| \`markdown-it\` | \`md.render(src)\` | \`renderer.renderToHtml(src)\` |
| \`remark\` | \`unified().use(remarkParse).parse(src)\` | \`renderer.parse(src)\` |
| \`DOMPurify\` | \`DOMPurify.sanitize(html)\` | Built in via \`sanitizeHtml()\` |
`,
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting Guide',
    summary: 'Common solutions for math, tables, diagrams, and security warnings.',
    markdown: `# Troubleshooting

## Why is my iframe or embed blocked?
FolioMark enforces a strict HTTPS allowlist (\`youtube-nocookie.com\`, \`player.vimeo.com\`, \`codepen.io\`). Other origins display a safe blocked notice card.

## Why did a KaTeX equation display an error?
Check balanced braces \`{}\` and ensure you are not invoking untrusted macros like \`\\href{javascript:...}\` (disabled via \`trust: false\`).

## Why was my document truncated?
Documents larger than \`config.maxInputLength\` (default 2,000,000 chars) are safely truncated. Increase the limit programmatically if needed.

## Running Automated Tests
Execute the full automated CLI test suite anytime with:

\`\`\`bash terminal
npx tsx src/tests/run.ts
\`\`\`
`,
  },
];
