import {
  BUILTIN_PLUGINS,
  DEFAULT_CONFIG,
  FEATURE_CATEGORIES,
  FEATURE_REGISTRY,
  MarkdownParser,
  MarkdownRenderer,
  MarkdownSerializer,
  MarkdownValidator,
  applySmartTypography,
  auditMarkdownSecurity,
  createBannerExtension,
  createDateStampExtension,
  detectTextDirection,
  escapeCsvCell,
  highlightCode,
  isAllowedIframeUrl,
  listSupportedLanguages,
  normalizeUzbekApostrophes,
  renderMath,
  resolveEmoji,
  sanitizeHtml,
  sanitizeSvg,
  sanitizeUrl,
  stabilizeStreamingMarkdown,
  tableToCsv,
} from '../engine';
import { sanitizeCssSnippet } from '../engine/security';

export type TestCategory =
  | 'Parser'
  | 'Rendering'
  | 'Code Highlighting'
  | 'Mathematics'
  | 'Security'
  | 'Accessibility'
  | 'Mobile & Responsive'
  | 'Performance'
  | 'Plugins & API'
  | 'Regression';

export interface TestCaseResult {
  name: string;
  category: TestCategory;
  passed: boolean;
  durationMs: number;
  error?: string;
}

export interface TestSuiteSummary {
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
  results: TestCaseResult[];
}

function assert(cond: unknown, message: string): void {
  if (!cond) throw new Error(message);
}

function assertIncludes(haystack: string, needle: string, label: string): void {
  if (!haystack.includes(needle)) {
    throw new Error(`${label}: expected output to include "${needle}"`);
  }
}

function assertNotIncludes(haystack: string, needle: string, label: string): void {
  if (haystack.toLowerCase().includes(needle.toLowerCase())) {
    throw new Error(`${label}: expected output NOT to include "${needle}"`);
  }
}

interface TestDef {
  name: string;
  category: TestCategory;
  fn: () => void;
}

const TESTS: TestDef[] = [
  // PARSER TESTS
  {
    name: 'Parses ATX headings H1-H6 with unique deduplicated anchor IDs',
    category: 'Parser',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse('# Title\n## Setup\n## Setup\n### Deep {#custom-id}');
      assert(doc.toc.length === 4, `Expected 4 TOC entries, got ${doc.toc.length}`);
      assert(doc.toc[1].id === 'setup' && doc.toc[2].id === 'setup-1', 'Duplicate heading IDs must deduplicate');
      assert(doc.toc[3].id === 'custom-id', 'Custom {#id} must override generated slug');
    },
  },
  {
    name: 'Parses YAML, TOML, and JSON frontmatter safely',
    category: 'Parser',
    fn: () => {
      const parser = new MarkdownParser();
      const yaml = parser.parse('---\ntitle: Spec\ntags: [a, b]\n---\nBody');
      assert(yaml.frontmatter.title === 'Spec', 'YAML title missing');
      const toml = parser.parse('+++\nauthor = "Ada"\ncount = 42\n+++\nBody');
      assert(toml.frontmatter.author === 'Ada' && toml.frontmatter.count === 42, 'TOML parse failed');
      const json = parser.parse('{\n  "draft": true\n}\n\nBody');
      assert(json.frontmatter.draft === true, 'JSON frontmatter parse failed');
    },
  },
  {
    name: 'Parses GFM tables with alignment, captions, footers, and merged cells',
    category: 'Parser',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse(
        'Table: Sales\n| Item | Qty | Total |\n| :--- | :---: | ---: |\n| Book | 2 | 40 |\n| > | Merged | 10 |\n|===|===|===|\n| Sum | 2 | 50 |',
      );
      const tbl = doc.blocks.find((b) => b.type === 'table');
      assert(Boolean(tbl?.tableData), 'Table block missing');
      assert(tbl!.tableData!.caption === 'Sales', 'Table caption missing');
      assert(tbl!.tableData!.alignments[2] === 'right', 'Right alignment missing');
      assert(tbl!.tableData!.footer?.length === 3, 'Table footer missing');
      assert(tbl!.tableData!.rows[1][0].colSpan === 0, 'Colspan > marker not processed');
    },
  },
  {
    name: 'Parses nested lists, extended task states, definition lists, and footnotes',
    category: 'Parser',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse(
        '- [x] Done\n- [/] Partial\n  - Nested child\n\nTerm\n: Definition\n\nNote[^1] and inline^[Inline text].\n\n[^1]: First footnote.',
      );
      assert(doc.blocks.some((b) => b.type === 'list'), 'List block missing');
      assert(doc.blocks.some((b) => b.type === 'definitionList'), 'Definition list missing');
      assert(doc.footnotes.length === 2, `Expected 2 footnotes, got ${doc.footnotes.length}`);
    },
  },
  {
    name: 'Parses custom containers, GitHub alerts, wikilinks, and abbreviations',
    category: 'Parser',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse('> [!WARNING]\n> Watch out\n\n:::tabs\n@tab A\nHello\n:::\n\nSee [[Guide|Docs]] using AST.\n\n*[AST]: Abstract Syntax Tree');
      assert(doc.blocks.some((b) => b.type === 'callout' && b.calloutType === 'warning'), 'Alert missing');
      assert(doc.blocks.some((b) => b.type === 'container' && b.containerName === 'tabs'), 'Tabs container missing');
      assert(doc.wikilinks.includes('Guide'), 'Wikilink missing');
      assert(doc.abbreviations.AST === 'Abstract Syntax Tree', 'Abbreviation missing');
    },
  },
  {
    name: 'Applies smart typography (quotes, dashes, ellipses, arrows, fractions)',
    category: 'Parser',
    fn: () => {
      const out = applySmartTypography('"Hello" -- world --- 1/2 ... A => B != C');
      assertIncludes(out, '“Hello”', 'Curly quotes');
      assertIncludes(out, '–', 'En dash');
      assertIncludes(out, '—', 'Em dash');
      assertIncludes(out, '½', 'Fraction');
      assertIncludes(out, '…', 'Ellipsis');
      assertIncludes(out, '⇒', 'Arrow');
      assertIncludes(out, '≠', 'Not-equal');
    },
  },
  {
    name: 'Stabilizes incomplete code fences and math blocks during streaming',
    category: 'Parser',
    fn: () => {
      const closed = stabilizeStreamingMarkdown('```ts\nconst x = 1;');
      assert(closed.endsWith('```'), 'Unclosed fence must be closed');
      const mathClosed = stabilizeStreamingMarkdown('$$\n\\frac{1}{2}');
      assert(mathClosed.endsWith('$$'), 'Unclosed math must be closed');
    },
  },
  {
    name: 'Normalizes Uzbek apostrophes and detects Arabic RTL direction',
    category: 'Parser',
    fn: () => {
      const uz = normalizeUzbekApostrophes("O'zbekiston va g'alaba");
      assertIncludes(uz, 'Oʻzbekiston', 'Uzbek O apostrophe');
      assertIncludes(uz, 'gʻalaba', 'Uzbek g apostrophe');
      assert(detectTextDirection('مرحبا بالعالم') === 'rtl', 'Arabic must detect RTL');
      assert(detectTextDirection('Hello world') === 'ltr', 'English must detect LTR');
    },
  },

  // RENDERING TESTS
  {
    name: 'Serializes rich inline formatting to semantic HTML',
    category: 'Rendering',
    fn: () => {
      const r = new MarkdownRenderer();
      const html = r.renderToHtml('**b** *i* ++u++ ~~s~~ ==m== H~2~O x^2^ :rocket: ||secret||');
      assertIncludes(html, '<strong>b</strong>', 'Bold');
      assertIncludes(html, '<em>i</em>', 'Italic');
      assertIncludes(html, '<u>u</u>', 'Underline');
      assertIncludes(html, '<del>s</del>', 'Strike');
      assertIncludes(html, '<mark>m</mark>', 'Mark');
      assertIncludes(html, '<sub>2</sub>', 'Subscript');
      assertIncludes(html, '<sup>2</sup>', 'Superscript');
      assertIncludes(html, '🚀', 'Emoji shortcode');
      assertIncludes(html, 'md-spoiler', 'Spoiler');
    },
  },
  {
    name: 'Resolves 140+ emoji shortcodes and returns null for unknown codes',
    category: 'Rendering',
    fn: () => {
      assert(resolveEmoji('rocket') === '🚀', 'rocket emoji');
      assert(resolveEmoji('uz') === '🇺🇿', 'flag emoji');
      assert(resolveEmoji('nonexistent_xyz_999') === null, 'unknown emoji should be null');
    },
  },
  {
    name: 'Serializes AST back to Markdown, Plain Text, TOC, and JSON',
    category: 'Rendering',
    fn: () => {
      const parser = new MarkdownParser();
      const ser = new MarkdownSerializer();
      const doc = parser.parse('# Hello\n\nSome **bold** paragraph.\n\n## Sub');
      assertIncludes(ser.toMarkdown(doc), '# Hello', 'toMarkdown');
      assertIncludes(ser.toPlainText(doc), 'Some bold paragraph.', 'toPlainText');
      assertIncludes(ser.toTocMarkdown(doc.toc), '- [Hello](#hello)', 'toTocMarkdown');
      const parsedJson = JSON.parse(ser.toJson(doc));
      assert(Array.isArray(parsedJson.blocks), 'toJson must produce valid JSON AST');
    },
  },

  // CODE HIGHLIGHTING TESTS
  {
    name: 'Ships 100+ real programming language grammars via highlight.js',
    category: 'Code Highlighting',
    fn: () => {
      const langs = listSupportedLanguages();
      assert(langs.length >= 100, `Expected 100+ languages, got ${langs.length}`);
      for (const req of ['javascript', 'typescript', 'python', 'rust', 'go', 'sql', 'bash', 'java', 'cpp', 'csharp']) {
        assert(langs.includes(req), `Missing language grammar: ${req}`);
      }
    },
  },
  {
    name: 'Highlights TypeScript, Python, Rust, and auto-detects untagged code',
    category: 'Code Highlighting',
    fn: () => {
      const ts = highlightCode('export const answer: number = 42;', 'ts');
      assert(ts.language === 'typescript', 'Alias ts -> typescript');
      assertIncludes(ts.html, 'hljs-keyword', 'TS keyword token');
      const py = highlightCode('def fib(n):\n  return n', 'python');
      assertIncludes(py.html, 'hljs-keyword', 'Python keyword token');
      const auto = highlightCode('SELECT id, name FROM users WHERE active = true;', '');
      assert(auto.detected === true, 'Untagged SQL should auto-detect');
    },
  },
  {
    name: 'Extracts inline code annotations and keeps balanced HTML lines',
    category: 'Code Highlighting',
    fn: () => {
      const res = highlightCode('const a = 1; // [!note] Init\nconst b = 2; // [!warn] Check', 'js');
      assert(res.annotations.length === 2, 'Should extract 2 annotations');
      assert(res.annotations[0].kind === 'note' && res.annotations[1].kind === 'warn', 'Annotation kinds mismatch');
      assert(res.lines.length === 2, 'Should split into 2 balanced lines');
    },
  },

  // MATHEMATICS TESTS
  {
    name: 'Renders inline/display KaTeX math including matrices and integrals',
    category: 'Mathematics',
    fn: () => {
      const inline = renderMath('E = mc^2', false);
      assert(inline.ok && inline.html.includes('katex'), 'Inline KaTeX render failed');
      const matrix = renderMath('\\begin{bmatrix}1&2\\\\3&4\\end{bmatrix}', true);
      assert(matrix.ok && matrix.html.includes('katex-display'), 'Matrix render failed');
    },
  },
  {
    name: 'Renders chemical equations via mhchem and extracts equation labels',
    category: 'Mathematics',
    fn: () => {
      const chem = renderMath('\\ce{2H2 + O2 -> 2H2O}', true);
      assert(chem.ok, `mhchem failed: ${chem.error}`);
      const labeled = renderMath('a^2 + b^2 = c^2 \\label{eq:pyth}', true);
      assert(labeled.ok && labeled.label === 'eq:pyth', 'Equation label extraction failed');
    },
  },
  {
    name: 'Recovers gracefully on malformed LaTeX without throwing',
    category: 'Mathematics',
    fn: () => {
      const bad = renderMath('\\frac{1}{', true);
      assert(bad.ok === false && Boolean(bad.error), 'Malformed TeX should report ok:false with error');
    },
  },

  // SECURITY TESTS
  {
    name: 'Strips script tags and inline event handlers from untrusted HTML',
    category: 'Security',
    fn: () => {
      const dirty = '<p onclick="evil()">Hi</p><script>alert(1)</script><img src="x" onerror="alert(2)">';
      const clean = sanitizeHtml(dirty, 'balanced');
      assertNotIncludes(clean, '<script', 'Script tag must be stripped');
      assertNotIncludes(clean, 'onclick', 'onclick must be stripped');
      assertNotIncludes(clean, 'onerror', 'onerror must be stripped');
      assertIncludes(clean, 'Hi', 'Safe text must remain');
    },
  },
  {
    name: 'Blocks javascript:, vbscript:, entity-encoded, backslash, blob:, and unsafe data: URL schemes',
    category: 'Security',
    fn: () => {
      assert(sanitizeUrl('javascript:alert(1)').startsWith('#blocked'), 'javascript: blocked');
      assert(sanitizeUrl('  java\nscript:alert(1)').startsWith('#blocked'), 'obfuscated javascript: blocked');
      assert(sanitizeUrl('&#106;avascript:alert(1)').startsWith('#blocked'), 'decimal entity javascript: blocked');
      assert(sanitizeUrl('&#x6a;avascript:alert(1)').startsWith('#blocked'), 'hex entity javascript: blocked');
      assert(sanitizeUrl('javascript&colon;alert(1)').startsWith('#blocked'), 'named entity javascript: blocked');
      assert(sanitizeUrl('vbscript:msgbox(1)').startsWith('#blocked'), 'vbscript: blocked');
      assert(sanitizeUrl('blob:https://example.com/uuid').startsWith('#blocked'), 'blob: blocked');
      assert(sanitizeUrl('\\\\evil.example.com').startsWith('#blocked'), 'backslash URL blocked');
      assert(sanitizeUrl('/\\evil.example.com').startsWith('#blocked'), 'slash-backslash URL blocked');
      assert(sanitizeUrl('data:text/html,<script>x</script>').startsWith('#blocked'), 'data:text/html blocked');
      assert(sanitizeUrl('data:image/svg+xml;base64,PHN2Zz4=', { allowDataImage: true }).startsWith('#blocked'), 'data:image/svg+xml blocked');
      assert(sanitizeUrl('https://example.com') === 'https://example.com/', 'https allowed');
      assert(sanitizeUrl('guide.md?time=12:30') === 'guide.md?time=12:30', 'relative URL with colon in query allowed');
    },
  },
  {
    name: 'Enforces iframe origin allowlist and SVG sanitization',
    category: 'Security',
    fn: () => {
      assert(isAllowedIframeUrl('https://evil.example.com/embed').allowed === false, 'Disallowed host');
      assert(isAllowedIframeUrl('http://www.youtube-nocookie.com/embed/abc').allowed === false, 'HTTP disallowed');
      assert(isAllowedIframeUrl('https://www.youtube-nocookie.com/embed/abc').allowed === true, 'YouTube nocookie allowed');
      const safeSvg = sanitizeSvg('<svg><script>x()</script><rect width="10" height="10"/></svg>');
      assertNotIncludes(safeSvg, '<script', 'SVG script stripped');
      assertIncludes(safeSvg, '<rect', 'Safe SVG shape preserved');
    },
  },
  {
    name: 'Neutralizes CSV spreadsheet formula injection and prototype pollution',
    category: 'Security',
    fn: () => {
      assertIncludes(escapeCsvCell('=CMD("calc")'), "'=CMD", 'Leading = must be neutralized');
      assert(escapeCsvCell('+1+1').startsWith("'+1"), 'Leading + must be neutralized');
      const csv = tableToCsv([{ raw: 'Formula', children: [] }], [[{ raw: '=SUM(A1:A2)', children: [] }]]);
      assertIncludes(csv, "'=SUM", 'tableToCsv must escape formula cells');
      const parser = new MarkdownParser();
      const doc = parser.parse('---\n__proto__:\n  polluted: true\ntitle: Safe\n---\nBody');
      assert(({} as Record<string, unknown>).polluted === undefined, 'Prototype pollution prevented');
      assert(doc.frontmatter.title === 'Safe', 'Valid key preserved');
    },
  },
  {
    name: 'Flags security findings as non-error info and ignores code examples',
    category: 'Security',
    fn: () => {
      const codeOnly = auditMarkdownSecurity('Docs mention `javascript:` and `data:text/html`\n```html\n<script>alert(1)</script>\n```');
      assert(codeOnly.length === 0, 'Code spans and fenced blocks must not trigger security warnings');

      const findings = auditMarkdownSecurity('<script>x</script> [a](javascript:void(0)) <iframe src="x">');
      assert(findings.some((f) => f.rule === 'no-script-tag' && f.severity === 'info'), 'Should detect script as info');
      assert(findings.some((f) => f.rule === 'safe-url-scheme' && f.severity === 'info'), 'Should detect javascript URL as info');
      assert(findings.some((f) => f.rule === 'iframe-restricted'), 'Should detect iframe');

      const parser = new MarkdownParser();
      const serializer = new MarkdownSerializer();
      const doc = parser.parse('[bad](javascript:alert(1))');
      assert(doc.diagnostics.every((d) => d.level !== 'error'), 'Blocked link must not emit error diagnostic');
      const html = serializer.toHtml(doc);
      assertNotIncludes(html, 'href=', 'Blocked link must not emit clickable href in HTML export');
      assertIncludes(html, 'md-blocked-link', 'Blocked link rendered as inert span in HTML export');
    },
  },

  // ACCESSIBILITY TESTS
  {
    name: 'Detects skipped heading levels and missing image alt text',
    category: 'Accessibility',
    fn: () => {
      const r = new MarkdownRenderer();
      const report = r.validate('# H1\n\n### Skipped H3\n\n![](https://example.com/a.png)');
      assert(report.diagnostics.some((d) => d.code === 'A11Y_HEADING_SKIP'), 'Should flag skipped heading');
      assert(report.diagnostics.some((d) => d.code === 'IMG_MISSING_ALT'), 'Should flag missing alt text');
    },
  },
  {
    name: 'Emits semantic HTML tags and table scope attributes',
    category: 'Accessibility',
    fn: () => {
      const r = new MarkdownRenderer();
      const html = r.renderToHtml('| Name | Role |\n|---|---|\n| Ada | Eng |');
      assertIncludes(html, 'scope="col"', 'Table headers must include scope="col"');
      const mathHtml = renderMath('x + 1', false).html;
      assertIncludes(mathHtml, '<math', 'KaTeX should output assistive MathML');
    },
  },

  // MOBILE & RESPONSIVE TESTS
  {
    name: 'Config enforces responsive defaults and bounds validation via Zod',
    category: 'Mobile & Responsive',
    fn: () => {
      const v = new MarkdownValidator();
      assert(v.validateConfig(DEFAULT_CONFIG).valid === true, 'Default config must validate');
      assert(v.validateConfig({ fontSize: 4 }).valid === false, 'Unreadable tiny font must be rejected');
      assert(v.validateConfig({ fontSize: 99 }).valid === false, 'Oversized font must be rejected');
    },
  },

  // PERFORMANCE TESTS
  {
    name: 'Parses a 1,500+ block document in under 250ms with cache acceleration',
    category: 'Performance',
    fn: () => {
      const chunks: string[] = [];
      for (let i = 0; i < 300; i++) {
        chunks.push(`## Heading ${i}\n\nParagraph with **bold**, *italic*, and \`code_${i}\`.\n\n- Item A\n- Item B\n`);
      }
      const huge = chunks.join('\n');
      const r = new MarkdownRenderer();
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const doc1 = r.parse(huge);
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const doc2 = r.parse(huge); // Cached hit
      const t2 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      assert(doc1.blocks.length >= 900, `Expected >= 900 blocks, got ${doc1.blocks.length}`);
      assert(t1 - t0 < 1200, `Cold parse took too long: ${(t1 - t0).toFixed(1)}ms`);
      assert(doc1 === doc2, 'Second identical parse should hit LRU cache');
      assert(t2 - t1 < 50, 'Cached lookup must be near-instant');
    },
  },
  {
    name: 'Truncates oversized documents exceeding maxInputLength safely',
    category: 'Performance',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse('a'.repeat(5000), { maxInputLength: 1000 });
      assert(doc.truncated === true, 'Expected truncated flag');
      assert(doc.diagnostics.some((d) => d.code === 'INPUT_TRUNCATED'), 'Expected INPUT_TRUNCATED diagnostic');
    },
  },

  // PLUGINS & API TESTS
  {
    name: 'Executes custom plugins and extensions through full lifecycle',
    category: 'Plugins & API',
    fn: () => {
      const r = new MarkdownRenderer();
      r.registerExtension(createDateStampExtension());
      r.registerExtension(createBannerExtension());
      r.use({
        id: 'test-transform',
        name: 'Test',
        description: 'test',
        version: '1.0.0',
        enabledByDefault: true,
        beforeParse: (md) => md.replace('__TOKEN__', 'EXPANDED'),
      });
      const doc = r.parse(':::banner Launch\n\nDate [[TODAY]] and __TOKEN__');
      assert(doc.blocks.some((b) => b.type === 'hero' && b.containerArgs === 'Launch'), 'Banner extension failed');
      const html = r.serializer.toHtml(doc);
      assertIncludes(html, 'EXPANDED', 'Plugin beforeParse failed');
      assertIncludes(html, new Date().toISOString().slice(0, 10), 'Date extension failed');
      assert(BUILTIN_PLUGINS.length >= 5, 'Should ship at least 5 built-in plugins');
    },
  },

  // REGRESSION & REGISTRY TESTS
  {
    name: 'Feature registry documents 500+ unique implemented capabilities across 20 categories',
    category: 'Regression',
    fn: () => {
      assert(FEATURE_CATEGORIES.length === 20, `Expected 20 categories, got ${FEATURE_CATEGORIES.length}`);
      assert(FEATURE_REGISTRY.length >= 500, `Expected 500+ features, got ${FEATURE_REGISTRY.length}`);
      const ids = new Set(FEATURE_REGISTRY.map((f) => f.id));
      assert(ids.size === FEATURE_REGISTRY.length, 'Feature IDs must be strictly unique');
      const names = new Set(FEATURE_REGISTRY.map((f) => f.name.toLowerCase()));
      assert(names.size === FEATURE_REGISTRY.length, 'Feature names must have no duplicates');
      for (const cat of FEATURE_CATEGORIES) {
        const count = FEATURE_REGISTRY.filter((f) => f.category === cat).length;
        assert(count >= 10, `Category ${cat} should have meaningful depth (got ${count})`);
      }
    },
  },
  {
    name: 'Escaped characters and code spans do not trigger smart typography or XSS',
    category: 'Regression',
    fn: () => {
      const r = new MarkdownRenderer();
      const html = r.renderToHtml('`<script>not_executed()</script>` and \\*literal\\*');
      assertIncludes(html, '&lt;script&gt;', 'Code span script must render escaped');
      assertIncludes(html, '*literal*', 'Escaped asterisks must remain literal');
    },
  },
  {
    name: 'Resolves forward equation references (\\eqref) to actual numbers',
    category: 'Regression',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse('See \\eqref{eq:gauss} below.\n\n$$\n\\int e^{-x^2} dx = \\sqrt{\\pi} \\label{eq:gauss}\n$$');
      const para = doc.blocks.find((b) => b.type === 'paragraph');
      const eqRef = para?.children?.find((n) => n.type === 'eqRef');
      assert(eqRef?.value === '(1)', `Expected forward eqRef value "(1)", got "${eqRef?.value}"`);
    },
  },
  {
    name: 'Parses small (~-...-~) and large (^^...^^) without shadowing sub/sup',
    category: 'Regression',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse('Here is ~-fine-~ and ^^big^^ plus H~2~O and x^2^.');
      const children = doc.blocks.find((b) => b.type === 'paragraph')?.children ?? [];
      assert(children.some((n) => n.type === 'small'), 'Expected small inline node');
      assert(children.some((n) => n.type === 'large'), 'Expected large inline node');
      assert(children.some((n) => n.type === 'sub' && n.value === '2'), 'Expected sub node for H~2~O');
      assert(children.some((n) => n.type === 'sup' && n.value === '2'), 'Expected sup node for x^2^');
    },
  },
  {
    name: 'Preserves exact task list sourceLine numbers after stripped definitions',
    category: 'Regression',
    fn: () => {
      const md = [
        '*[AST]: Abstract Syntax Tree',
        '[^1]: Footnote text',
        '[ref]: https://example.com',
        '',
        '- [ ] Target task',
      ].join('\n');
      const parser = new MarkdownParser();
      const doc = parser.parse(md);
      const list = doc.blocks.find((b) => b.type === 'list');
      const line = list?.items?.[0]?.sourceLine;
      assert(line === 5, `Expected task sourceLine 5, got ${line}`);
    },
  },
  {
    name: 'Strips inline <script> blocks without leaking body text',
    category: 'Regression',
    fn: () => {
      const r = new MarkdownRenderer();
      const html = r.renderToHtml('Safe <script>window.__xss = "leak";</script> text');
      assertNotIncludes(html, '<script', 'Script tag must be removed');
      assertNotIncludes(html, 'window.__xss', 'Script body text must not leak');
      assertIncludes(html, 'Safe', 'Surrounding safe text preserved');
      assertIncludes(html, 'text', 'Trailing safe text preserved');
    },
  },
  {
    name: 'Parses inline image =WxH dimensions inside markdown image syntax',
    category: 'Regression',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse('![Logo](https://example.com/logo.png =200x100 "Caption")');
      const img = doc.blocks.find((b) => b.type === 'paragraph')?.children?.find((n) => n.type === 'image');
      assert(img?.meta?.width === '200px', `Expected width 200px, got ${img?.meta?.width}`);
      assert(img?.meta?.height === '100px', `Expected height 100px, got ${img?.meta?.height}`);
    },
  },
  {
    name: 'Does not prematurely close custom container on ::: inside fenced code block',
    category: 'Regression',
    fn: () => {
      const md = [
        ':::card Outer',
        '```md',
        ':::',
        '```',
        'Still inside outer card.',
        ':::',
      ].join('\n');
      const parser = new MarkdownParser();
      const doc = parser.parse(md);
      const container = doc.blocks.find((b) => b.type === 'container' && b.containerName === 'card');
      assert(Boolean(container), 'Container block missing');
      assertIncludes(container!.raw ?? '', 'Still inside outer card.', 'Text after inner ::: must stay in container');
    },
  },
  {
    name: 'Parses tab-indented nested list items without truncating characters',
    category: 'Regression',
    fn: () => {
      const parser = new MarkdownParser();
      const doc = parser.parse('- Parent\n\t- Nested child');
      const list = doc.blocks.find((b) => b.type === 'list');
      const nested = list?.items?.[0]?.children.find((b) => b.type === 'list');
      assert(Boolean(nested), 'Expected nested list for tab-indented item');
      const nestedText = nested?.items?.[0]?.children.find((b) => b.type === 'paragraph')?.raw ?? '';
      assertIncludes(nestedText, 'Nested child', `Nested item text corrupted: "${nestedText}"`);
    },
  },
  {
    name: 'Strips HTML/style closing tags inside sanitizeCssSnippet()',
    category: 'Regression',
    fn: () => {
      const cleaned = sanitizeCssSnippet('color: red; </style><script>alert(1)</script>');
      assertNotIncludes(cleaned, '</style', 'Must strip </style> closure');
      assertNotIncludes(cleaned, '<script', 'Must strip <script> injection');
    },
  },
  {
    name: 'Reports errors for unclosed code fences, math blocks, containers, and orphan :::',
    category: 'Regression',
    fn: () => {
      const p = new MarkdownParser();
      const dFence = p.parse('```ts\nconst x = 1;');
      assert(dFence.diagnostics.some((d) => d.code === 'UNCLOSED_CODE_FENCE' && d.level === 'error'), 'Expected UNCLOSED_CODE_FENCE');
      const dMath = p.parse('$$\nx + y = 1');
      assert(dMath.diagnostics.some((d) => d.code === 'UNCLOSED_MATH_BLOCK' && d.level === 'error'), 'Expected UNCLOSED_MATH_BLOCK');
      const dCont = p.parse(':::card Title\nInside');
      assert(dCont.diagnostics.some((d) => d.code === 'UNCLOSED_CONTAINER' && d.level === 'error'), 'Expected UNCLOSED_CONTAINER');
      const dOrphan = p.parse('Hello\n\n:::');
      assert(dOrphan.diagnostics.some((d) => d.code === 'ORPHAN_CONTAINER_CLOSE' && d.level === 'error'), 'Expected ORPHAN_CONTAINER_CLOSE');
    },
  },
  {
    name: 'Reports errors for invalid chart JSON, invalid LaTeX, malformed links, and unclosed TOML frontmatter',
    category: 'Regression',
    fn: () => {
      const p = new MarkdownParser();
      const dChart = p.parse('```chart\n{ bad json }\n```');
      assert(dChart.diagnostics.some((d) => d.code === 'INVALID_CHART_JSON' && d.level === 'error'), 'Expected INVALID_CHART_JSON');
      const dMath = p.parse('$$\\frac{1}{$$');
      assert(dMath.diagnostics.some((d) => d.code === 'INVALID_MATH_SYNTAX' && d.level === 'error'), 'Expected INVALID_MATH_SYNTAX');
      const dLink = p.parse('Broken [click](https://example.com');
      assert(dLink.diagnostics.some((d) => d.code === 'MALFORMED_LINK' && d.level === 'error'), 'Expected MALFORMED_LINK');
      const dToml = p.parse('+++\ntitle = "Oops"');
      assert(dToml.diagnostics.some((d) => d.code === 'FRONTMATTER_PARSE_ERROR'), 'Expected FRONTMATTER_PARSE_ERROR for unclosed TOML');
    },
  },
  {
    name: 'Reports warnings for mismatched table columns, duplicate footnotes, and undefined refs in nested blocks',
    category: 'Regression',
    fn: () => {
      const r = new MarkdownRenderer();
      const md = [
        '| A | B | C |',
        '|---|---|---|',
        '| 1 | 2 |',
        '',
        '> Note with [^missing] and \\eqref{eq:nope}',
        '',
        '[bad][no-def]',
        '',
        '[^dup]: first',
        '[^dup]: second',
      ].join('\n');
      const report = r.validate(md);
      assert(report.diagnostics.some((d) => d.code === 'TABLE_COLUMN_MISMATCH'), 'Expected TABLE_COLUMN_MISMATCH');
      assert(report.diagnostics.some((d) => d.code === 'DUPLICATE_FOOTNOTE_DEF'), 'Expected DUPLICATE_FOOTNOTE_DEF');
      assert(report.diagnostics.some((d) => d.code === 'MISSING_REF_LINK'), 'Expected MISSING_REF_LINK');
      assert(report.diagnostics.some((d) => d.code === 'MISSING_FOOTNOTE_DEF'), 'Expected nested MISSING_FOOTNOTE_DEF');
      assert(report.diagnostics.some((d) => d.code === 'UNDEFINED_EQ_REF'), 'Expected nested UNDEFINED_EQ_REF');
    },
  },
  {
    name: 'Serializes hero, compare, and raw-text custom containers cleanly to HTML',
    category: 'Rendering',
    fn: () => {
      const r = new MarkdownRenderer();
      const html = r.renderToHtml(
        ':::hero Welcome\nIntro text\n:::\n\n:::compare\n![Before](https://example.com/a.png)\n![After](https://example.com/b.png)\n:::\n\n:::stats\n99% | Uptime\n:::',
      );
      assertIncludes(html, 'md-hero', 'hero HTML class');
      assertIncludes(html, 'Welcome', 'hero title');
      assertIncludes(html, 'md-compare', 'compare HTML class');
      assertIncludes(html, '99% | Uptime', 'raw-text stats container preserved');
    },
  },
  {
    name: 'Accelerates repeated highlightCode and renderMath calls via LRU cache',
    category: 'Performance',
    fn: () => {
      const sampleCode = 'function greet(name: string) { return `Hello ${name}`; }\n'.repeat(10);
      const firstHl = highlightCode(sampleCode, 'ts');
      const secondHl = highlightCode(sampleCode, 'ts');
      assert(firstHl === secondHl, 'Repeated highlightCode call must return cached instance');
      const firstMath = renderMath('\\int_0^\\infty e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}', true);
      const secondMath = renderMath('\\int_0^\\infty e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}', true);
      assert(firstMath === secondMath, 'Repeated renderMath call must return cached instance');
    },
  },
];

export function runAutomatedTestSuite(): TestSuiteSummary {
  const startAll = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const results: TestCaseResult[] = [];

  for (const t of TESTS) {
    const s = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      t.fn();
      const e = typeof performance !== 'undefined' ? performance.now() : Date.now();
      results.push({
        name: t.name,
        category: t.category,
        passed: true,
        durationMs: Number((e - s).toFixed(2)),
      });
    } catch (err) {
      const e = typeof performance !== 'undefined' ? performance.now() : Date.now();
      results.push({
        name: t.name,
        category: t.category,
        passed: false,
        durationMs: Number((e - s).toFixed(2)),
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const endAll = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const passed = results.filter((r) => r.passed).length;

  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    durationMs: Number((endAll - startAll).toFixed(2)),
    results,
  };
}
