import type { WorkspaceDoc } from '../engine/types';

function buildStressTestDoc(): string {
  const sections: string[] = [
    '---\ntitle: Performance Stress Benchmark (500+ Blocks)\ncategory: Performance\n---\n',
    '# Large Document Performance Benchmark\n',
    'This document contains over 500 rendered blocks to exercise windowed virtualization, `content-visibility`, and LRU parse memoization.\n',
    '[TOC]\n',
  ];
  for (let i = 1; i <= 55; i++) {
    sections.push(`## Section ${i}: Engine Throughput Analysis\n`);
    sections.push(`Paragraph ${i}.1 demonstrates **bold**, *italic*, ==highlight==, and \`inline_code_${i}\` rendering with smart typography --- keeping layout fluid even at scale...\n`);
    sections.push(`- [x] Verify block ${i} parse pass\n- [ ] Benchmark scroll frame ${i}\n- [/] Profile memory footprint\n`);
    sections.push(`| Metric | Iteration | Value | Status |\n| :--- | :---: | ---: | :--- |\n| Parse | ${i} | ${(i * 1.37).toFixed(2)} ms | OK |\n| Render | ${i} | ${(i * 0.84).toFixed(2)} ms | OK |\n`);
    if (i % 5 === 0) {
      sections.push(`\`\`\`ts title="bench_${i}.ts"\nexport function sample${i}(n: number): number {\n  return n * ${i};\n}\n\`\`\`\n`);
    }
    if (i % 7 === 0) {
      sections.push(`$$\\sum_{k=1}^{${i}} k = \\frac{${i}(${i}+1)}{2}$$\n`);
    }
  }
  return sections.join('\n');
}

export const STARTER_TEMPLATES: WorkspaceDoc[] = [
  {
    id: 'showcase',
    title: 'Engine Showcase',
    slug: 'engine-showcase',
    category: 'Overview',
    language: 'en',
    updatedAt: Date.now(),
    content: `---
title: FolioMark Engine Showcase
author: Engineering Team
version: 2.0
tags: [markdown, typography, math, diagrams, security]
status: Production
---

# :gradient[FolioMark] — Modern Markdown Engine

Welcome to a complete, extensible Markdown workbench built to unite **CommonMark**, **GFM**, **Markdown Extra**, **MultiMarkdown**, LaTeX mathematics, 100+ language code highlighting, diagrams, and interactive data tables.

:::stats
508 | Verified Features | Across 20 categories
190+ | Code Languages | highlight.js grammars
8 | UI Languages | Including RTL Arabic
0 | Arbitrary eval() | Strict DOMPurify safety
:::

[TOC]

## 1. Typography & Extended Syntax

Combine **bold**, *italic*, ***bold italic***, ++underline++, ~~strikethrough~~, ==highlight==, ~sub~script (H~2~O), ^sup^erscript (E=mc^2^), and ~-fine print-~ seamlessly. Press [[Ctrl+K]] for the command palette, hover :tooltip[AST]{Abstract Syntax Tree powering every renderer}, or reveal a spoiler: ||FolioMark supports 500+ working capabilities||.

Inline badges :badge[Stable]{success} :badge[WCAG AA]{info} :badge[Sanitized]{neutral}, progress :progress[92]{Coverage}, rating :rating[4.9/5], and inline revisions {+added safe CSV export+} {-removed legacy parser-} work right inside prose.

Abbreviations like HTML, AST, GFM, and XSS automatically render interactive tooltips. Footnotes[^1] and inline notes^[Inline footnotes are hoisted automatically into the footer.] stay linked smoothly.

--- Editorial Note ---

> [!NOTE]
> Callouts use hairline borders and paired light/dark surfaces with icons and explicit labels — never color alone.

> [!TIP]- Collapsible Tip (Click to expand)
> You can fold any GitHub alert by appending \`-\` after \`[!TIP]\`. Try toggling tasks below — changes sync right back to the Markdown source!

- [x] Implement CommonMark + GFM + Extra AST parser
- [x] Integrate KaTeX with chemical equations (\`mhchem\`)
- [/] Explore custom themes in the Customizer drawer
- [ ] Run the automated test suite in the **Tests** tab

## 2. Mathematics & Chemistry

Euler's identity and the Gaussian integral demonstrate automatic equation numbering and cross-referencing — see \\eqref{eq:gauss}:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi} \\label{eq:gauss}
$$

Matrix decomposition and chemical stoichiometry via \`mhchem\`:

$$
A = \\begin{bmatrix} 1 & \\alpha \\\\ 0 & \\beta \\end{bmatrix}, \\qquad \\ce{2H2 + O2 ->[\\Delta] 2H2O}
$$

Inline physics notation $\\langle \\psi | \\hat{H} | \\psi \\rangle = E \\langle \\psi | \\psi \\rangle$ sits cleanly on the baseline.

## 3. Code Block Engine

Search inside code, wrap lines, toggle line numbers, fold regions, edit live, download with the proper extension, or run sandboxed HTML/JS snippets.

\`\`\`typescript title="src/engine/renderer.ts" {2,5-7}
import { MarkdownRenderer } from './engine'; // [!note] Public facade

export function renderSpec(source: string): string {
  const engine = new MarkdownRenderer();
  return engine.renderToHtml(source, {
    securityProfile: 'balanced', // [!focus] DOMPurify active
    smartTypography: true,
  });
}
\`\`\`

\`\`\`diff title="sanitizer.patch"
- element.innerHTML = rawHtml;
+ element.innerHTML = sanitizeHtml(rawHtml, 'balanced');
  return element;
\`\`\`

## 4. Interactive Data Table

Sort columns, filter rows live, drag header dividers to resize columns, or export directly to formula-safe CSV, TSV, JSON, or Markdown.

Table: Core Subsystem Benchmarks
| Subsystem | Engine | Languages / Formats | Latency | Status |
| :--- | :--- | :---: | ---: | :--- |
| Parser | Custom Linear AST | 5 Specs | 1.2 ms | :badge[Fast]{success} |
| Highlighter | highlight.js | 190+ | 2.8 ms | :badge[Ready]{info} |
| Mathematics | KaTeX + mhchem | LaTeX / Chem | 0.9 ms | :badge[Ready]{info} |
| Sanitizer | DOMPurify | Strict / Balanced | 0.4 ms | :badge[Safe]{success} |
|===|===|===|===|===|
| **Total Pipeline** | Combined | All 20 Categories | **5.3 ms** | Verified |

## 5. Diagrams & Vector Charts

\`\`\`mermaid
flowchart LR
  MD[Markdown Input] --> SEC[Security Guard]
  SEC --> AST[Parser AST]
  AST --> PLG[Plugins]
  PLG --> REN[React Renderer]
  REN --> EXP[HTML / CSV / SVG]
\`\`\`

\`\`\`chart
{
  "type": "bar",
  "title": "Implemented Capabilities by Domain",
  "labels": ["Syntax", "Code", "Components", "Math", "Parsing", "Tables"],
  "data": [44, 36, 38, 32, 28, 28],
  "unit": " features"
}
\`\`\`

## 6. Interactive Components

:::tabs
@tab Architecture
Every feature is organized into clean modules under \`src/engine/\` with zero mock stubs and full TypeScript coverage.

@tab Security
All raw HTML is sanitized by DOMPurify, URLs block \`javascript:\` and \`data:text/html\`, and runnable code executes in an opaque-origin sandboxed iframe.

@tab Wikilinks
Click [[Scientific Math Paper]] or [[Multilingual I18n]] to navigate directly inside your persisted workspace library.
:::

:::cards
### Extensible API
Register custom plugins with \`beforeParse\`, \`transformAst\`, and \`afterParse\` hooks.
---
### Accessible First
Keyboard-navigable tabs, ARIA sorting, high-contrast WCAG AAA themes, and reduced motion.
---
### Multilingual
Ready for English, Uzbek, Russian, Turkish, Arabic (RTL), Chinese, Japanese, and Korean.
:::

:::author
Name: FolioMark Documentation Team
Role: Engine Maintainers
Org: Open Markdown Standard
Bio: Focused on typographic craft, safe parsing, and developer ergonomics.
:::

[^1]: FolioMark preserves footnotes and links them bidirectionally with keyboard-friendly return buttons.
`,
  },
  {
    id: 'math-chem',
    title: 'Scientific Math Paper',
    slug: 'scientific-math-paper',
    category: 'Science',
    language: 'en',
    updatedAt: Date.now() - 1000,
    content: `---
title: Variational Methods & Chemical Kinetics
authors: [Dr. A. Karimov, Prof. L. Chen]
field: Applied Mathematics
---

# Variational Methods & Reaction Kinetics

:::abstract
This manuscript demonstrates equation numbering, cross-references, aligned derivations, tensors, matrices, Dirac notation, and balanced chemical equations using KaTeX and \`mhchem\`.
:::

## 1. Maxwell & Schrödinger Equations

Using \\eqref{eq:schrodinger} alongside the divergence-free magnetic constraint:

$$
i\\hbar \\frac{\\partial}{\\partial t} \\Psi(\\mathbf{r}, t) = \\left[ -\\frac{\\hbar^2}{2m} \\nabla^2 + V(\\mathbf{r}, t) \\right] \\Psi(\\mathbf{r}, t) \\label{eq:schrodinger}
$$

Aligned derivation of the geometric series:

$$
\\begin{aligned}
S_n &= \\sum_{k=0}^{n-1} a r^k \\\\
r S_n &= \\sum_{k=1}^{n} a r^k \\\\
S_n &= a \\frac{1 - r^n}{1 - r} \\quad (r \\neq 1)
\\end{aligned}
$$

## 2. Linear Algebra & Piecewise Functions

$$
\\det\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix} = ad - bc, \\qquad
\\text{ReLU}(x) = \\begin{cases} x & x > 0 \\\\ 0 & x \\le 0 \\end{cases}
$$

Custom macros work automatically: $\\vec{x} \\in \\RR^n$, expectation $\\EE[X]$, probability $\\PP(A \\mid B)$.

## 3. Chemical Stoichiometry

- Synthesis of water: $\\ce{2H2(g) + O2(g) -> 2H2O(l)}$
- Acid-base equilibrium: $\\ce{CH3COOH + H2O <=> CH3COO- + H3O+}$
- Photosynthesis overview:

$$
\\ce{6CO2 + 6H2O ->[h\\nu][\\text{chlorophyll}] C6H12O6 + 6O2}
$$

Citation example referencing foundational typesetting literature [@knuth1984] and [@lamport1994].
`,
  },
  {
    id: 'charts-geo',
    title: 'Data & Geo Charts Report',
    slug: 'data-geo-charts',
    category: 'Analytics',
    language: 'en',
    updatedAt: Date.now() - 2000,
    content: `# Vector Data Visualizations & Geo Maps

Native interactive SVG charts render directly from clean JSON \`chart\` blocks — hover any bar, point, slice, or location pin for exact values, and export any figure as SVG.

## Multi-Series Line Trend

\`\`\`chart
{
  "type": "line",
  "title": "Render Throughput (docs/sec)",
  "labels": ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
  "series": [
    { "name": "Cached AST", "values": [420, 485, 510, 560, 620, 690] },
    { "name": "Cold Parse", "values": [180, 195, 220, 240, 268, 295] }
  ],
  "unit": " docs/s"
}
\`\`\`

## Global Latency Distribution (Geo Map)

\`\`\`chart
{
  "type": "geo",
  "title": "Edge Documentation Nodes",
  "locations": [
    { "name": "Tashkent", "lat": 41.3, "lng": 69.2, "value": 92 },
    { "name": "London", "lat": 51.5, "lng": -0.1, "value": 140 },
    { "name": "Tokyo", "lat": 35.6, "lng": 139.7, "value": 128 },
    { "name": "New York", "lat": 40.7, "lng": -74.0, "value": 156 },
    { "name": "Sao Paulo", "lat": -23.5, "lng": -46.6, "value": 74 },
    { "name": "Sydney", "lat": -33.8, "lng": 151.2, "value": 64 }
  ],
  "unit": " pts"
}
\`\`\`

## Composition Donut & Scatter Plot

\`\`\`chart
{
  "type": "donut",
  "title": "Document Composition",
  "labels": ["Prose", "Code", "Tables", "Math", "Diagrams"],
  "data": [45, 24, 13, 10, 8],
  "unit": "%"
}
\`\`\`

\`\`\`chart
{
  "type": "scatter",
  "title": "Document Size vs Parse Time",
  "points": [
    { "x": 10, "y": 1.2, "label": "Note", "value": 6 },
    { "x": 45, "y": 3.4, "label": "Guide", "value": 8 },
    { "x": 90, "y": 6.1, "label": "RFC", "value": 9 },
    { "x": 140, "y": 8.9, "label": "Spec", "value": 11 },
    { "x": 210, "y": 12.6, "label": "Manual", "value": 12 }
  ]
}
\`\`\`
`,
  },
  {
    id: 'multilingual',
    title: 'Multilingual I18n',
    slug: 'multilingual-i18n',
    category: 'I18n',
    language: 'en',
    updatedAt: Date.now() - 3000,
    content: `# Multilingual Typography & RTL Showcase

This document tests all 8 built-in interface languages, Unicode NFC normalization, Uzbek apostrophe handling, Arabic RTL flow, Cyrillic, Turkish, and CJK scripts with Ruby annotations.

| Language | Script | Sample Phrase | Flag |
| :--- | :--- | :--- | :---: |
| English | Latin (LTR) | Precision Markdown engineering | :us: |
| Oʻzbekcha | Latin (LTR) | Oʻzbek tilida mukammal hujjatlashtirish | :uz: |
| Русский | Cyrillic (LTR) | Современный движок для Markdown | :ru: |
| Türkçe | Latin (LTR) | Gelişmiş tipografi ve güvenlik desteği | :tr: |
| العربية | Arabic (RTL) | محرك ماركداون متقدم مع دعم الاتجاه من اليمين | :sa: |
| 中文 | Hanzi (LTR) | 高性能 Markdown 渲染引擎 | :cn: |
| 日本語 | Kana/Kanji | 高機能なマークダウンエンジン | :jp: |
| 한국어 | Hangul | 현대적인 마크다운 렌더링 엔진 | :kr: |

:::rtl
## العربية — دعم كامل للاتجاه من اليمين إلى اليسار

هذا مثال على فقرة عربية تُعرض باتجاه **من اليمين إلى اليسار** مع الحفاظ على تنسيق الشيفرة \`const x = 42;\` باتجاه صحيح من اليسار إلى اليمين.

- يدعم القوائم المتداخلة
- يدعم الجداول والمعادلات الرياضية
:::

## Ruby Annotations (Furigana / Pinyin)

Japanese reading guide: [日本語](^にほんご) を [勉強](^べんきょう) しています。
`,
  },
  {
    id: 'code-polyglot',
    title: 'Code Polyglot Reference',
    slug: 'code-polyglot',
    category: 'Engineering',
    language: 'en',
    updatedAt: Date.now() - 4000,
    content: `# Polyglot Code Engine (190+ Languages)

FolioMark uses **highlight.js** for accurate syntax highlighting across systems, web, mobile, scientific, query, and configuration languages.

\`\`\`rust title="src/main.rs" {3}
fn main() {
    let features = 508;
    println!("FolioMark ready with {} capabilities", features); // [!note] Verified
}
\`\`\`

\`\`\`python title="pipeline.py"
def normalize(items: list[str]) -> list[str]:
    return [item.strip().lower() for item in items if item]
\`\`\`

\`\`\`sql title="analytics.sql"
SELECT category, COUNT(*) AS total
FROM features
WHERE status = 'implemented'
GROUP BY category
ORDER BY total DESC;
\`\`\`

\`\`\`go title="server.go"
package main
import "fmt"
func main() { fmt.Println("Fast Markdown AST") }
\`\`\`

\`\`\`bash terminal title="CLI Tests"
$ npx tsx src/tests/run.ts
PASS  All automated suites succeeded
\`\`\`

\`\`\`javascript run title="Runnable Sandbox Example"
const sum = [10, 20, 30, 40].reduce((a, b) => a + b, 0);
console.log("Sandboxed result:", sum);
console.log("Click Play above to run inside an isolated iframe.");
\`\`\`
`,
  },
  {
    id: 'security-audit',
    title: 'Security & XSS Sandbox',
    slug: 'security-sandbox',
    category: 'Security',
    language: 'en',
    updatedAt: Date.now() - 5000,
    content: `# Security Sanitization Testbed

Untrusted Markdown is safely sanitized using **DOMPurify**, strict URL protocol checks, iframe allowlists, and input limits. None of the vectors below execute JavaScript.

> [!IMPORTANT]
> Open the **Customizer → Diagnostics** panel to inspect the live security audit findings detected in this document.

## Neutralized Vectors

1. Script tag attempt: <script>window.__xss = true;</script> *(stripped safely)*
2. Inline event handler: <img src="x" onerror="alert(1)" alt="Blocked handler demo" /> *(handler stripped)*
3. Unsafe URL scheme: [Blocked JS Link](javascript:alert(1)) *(blocked)*
4. Unsafe data HTML: [Blocked Data URL](data:text/html,<script>alert(1)</script>) *(blocked)*
5. Unapproved iframe embed:

@embed[https://untrusted.example.com/widget]{title="Disallowed Origin"}

## Allowed Safe Embed (Click-to-Load Facade)

@youtube[https://www.youtube.com/watch?v=dQw4w9WgXcQ]{title="Privacy-Enhanced YouTube Facade"}
`,
  },
  {
    id: 'project-kanban',
    title: 'Project Timeline & Kanban',
    slug: 'project-kanban',
    category: 'Planning',
    language: 'en',
    updatedAt: Date.now() - 6000,
    content: `# Release Planning & Architecture

:::timeline
Q1 2026 | Core AST Engine | Completed CommonMark, GFM, Extra, and frontmatter parsers.
Q2 2026 | Rich Renderers | Added KaTeX math, mhchem, Mermaid, SVG charts, and tables.
Q3 2026 | Security & I18n | DOMPurify profiles, 8 languages, RTL Arabic, and WCAG AAA.
Q4 2026 | Studio & Docs | Interactive workbench, 500+ Feature Registry, and CLI tests.
:::

:::kanban
## Backlog
- Custom PDF worker export
- Collaborative CRDT sync

## In Progress
- Plugin gallery presets
- Extended chart annotations

## Done
- 508 documented features
- 190+ code grammars
- Automated test runner
:::

:::tree
src/
  engine/
    parser.ts
    renderer.ts
    security.ts
    registry.ts
  components/
    MarkdownView.tsx
    CodeBlock.tsx
    DataTable.tsx
    DiagramBlock.tsx
:::

:::steps
Write Markdown | Use standard GFM, math, charts, or containers.
Validate | Check live security, heading hierarchy, and alt-text diagnostics.
Export | Download standalone HTML, PDF print, CSV tables, or SVG diagrams.
:::
`,
  },
  {
    id: 'api-docs',
    title: 'API Documentation',
    slug: 'api-docs',
    category: 'Reference',
    language: 'en',
    updatedAt: Date.now() - 7000,
    content: `# Developer API Quick Reference

:::props
Entry Point | \`src/engine/index.ts\`
Facade Class | \`MarkdownRenderer\`
AST Parser | \`MarkdownParser\`
Serializer | \`MarkdownSerializer\`
Validator | \`MarkdownValidator\`
:::

\`\`\`typescript title="usage.ts"
import { MarkdownRenderer, createDateStampExtension } from './engine';

const renderer = new MarkdownRenderer();
renderer.registerExtension(createDateStampExtension());

const doc = renderer.parse('# Hello [[TODAY]]');
const html = renderer.serializer.toHtml(doc);
const report = renderer.validator.validate(doc);
\`\`\`

:::details Inspect Custom Plugin Lifecycle
\`\`\`typescript
const plugin = {
  id: 'my-plugin',
  name: 'Example Plugin',
  version: '1.0.0',
  enabledByDefault: true,
  beforeParse: (md) => md,
  transformAst: (blocks) => blocks,
  afterParse: (doc) => doc,
};
\`\`\`
:::

:::accordion
# How do I register a custom theme?
Pass a \`MarkdownTheme\` token map with \`--md-bg\`, \`--md-ink\`, \`--md-border\`, and \`--md-accent\` CSS custom properties.
---
# How does caching work?
\`MarkdownRenderer\` caches parsed ASTs using an FNV-1a content+config hash inside a bounded 24-entry LRU map.
:::
`,
  },
  {
    id: 'rfc',
    title: 'Technical RFC',
    slug: 'technical-rfc',
    category: 'Architecture',
    language: 'en',
    updatedAt: Date.now() - 8000,
    content: `---
rfc: 042
title: Incremental AST Rendering Architecture
status: Accepted
reviewers: [@arch, @sec, @a11y]
---

# RFC 042: Incremental AST Rendering

:::pullquote Engineering Charter
Structure every document as a typed, validated tree so security and accessibility are structural guarantees rather than afterthoughts.
:::

## State Machine

\`\`\`mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Parsed: parse()
  Parsed --> Validated: validate()
  Validated --> Rendered: render()
  Rendered --> Exported: export()
\`\`\`

## Definition List

AST
: Typed intermediate representation separating parsing from presentation.

Virtualization
: Windowed slicing combined with CSS \`content-visibility\` for smooth large documents.

:::bookmark
Title: CommonMark Specification
URL: https://spec.commonmark.org
Desc: Unambiguous specification and test suite for Markdown parsers.
:::
`,
  },
  {
    id: 'stress-test',
    title: 'Large Stress Test (500+ Blocks)',
    slug: 'stress-test',
    category: 'Performance',
    language: 'en',
    updatedAt: Date.now() - 9000,
    content: buildStressTestDoc(),
  },
];
