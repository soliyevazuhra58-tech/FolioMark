import type { BlockNode, MarkdownConfig, MarkdownExtension, MarkdownPlugin, ParsedDocument } from './types';

export const readingStatsPlugin: MarkdownPlugin = {
  id: 'reading-stats',
  name: 'Reading Time & Stats',
  description: 'Computes multilingual word count, character count, and reading time estimates.',
  version: '1.0.0',
  enabledByDefault: true,
  afterParse(doc: ParsedDocument) {
    return {
      ...doc,
      readingTimeMinutes: Math.max(1, Math.ceil(doc.wordCount / 220)),
    };
  },
};

export const headingAnchorPlugin: MarkdownPlugin = {
  id: 'heading-anchors',
  name: 'Auto Heading Anchors',
  description: 'Guarantees every heading exposes a stable, unique URL anchor ID.',
  version: '1.0.0',
  enabledByDefault: true,
  transformAst(blocks: BlockNode[]) {
    const seen = new Set<string>();
    return blocks.map((b) => {
      if (b.type !== 'heading') return b;
      let id = b.id || 'section';
      let n = 1;
      while (seen.has(id)) {
        id = `${b.id || 'section'}-${n++}`;
      }
      seen.add(id);
      return { ...b, id };
    });
  },
};

export const issueAutolinkPlugin: MarkdownPlugin = {
  id: 'issue-autolink',
  name: 'GitHub Issue Auto-Linker',
  description: 'Turns shorthand issue mentions like GH-123 into structured external documentation links.',
  version: '1.0.0',
  enabledByDefault: false,
  beforeParse(markdown: string) {
    return markdown.replace(/\bGH-(\d{1,6})\b/g, '[GH-$1](https://github.com/issues/$1)');
  },
};

export const smartNbspPlugin: MarkdownPlugin = {
  id: 'smart-nbsp',
  name: 'Non-Breaking Prepositions',
  description: 'Prevents orphan single-letter words at line endings by inserting non-breaking spaces.',
  version: '1.0.0',
  enabledByDefault: true,
  beforeParse(markdown: string, config: MarkdownConfig) {
    if (!config.smartTypography) return markdown;
    // Skip fenced code blocks
    const parts = markdown.split(/(```[\s\S]*?```)/g);
    return parts
      .map((part, idx) => (idx % 2 === 1 ? part : part.replace(/\b([IaA])\s+/g, '$1\u00A0')))
      .join('');
  },
};

export const calloutSummaryPlugin: MarkdownPlugin = {
  id: 'callout-counter',
  name: 'Document Insights Tagging',
  description: 'Extracts tags and frontmatter metadata summary diagnostics for large technical docs.',
  version: '1.0.0',
  enabledByDefault: true,
  afterParse(doc: ParsedDocument) {
    if (doc.tags.length > 0 && !doc.frontmatter.detectedTags) {
      return {
        ...doc,
        frontmatter: {
          ...doc.frontmatter,
          detectedTags: doc.tags,
        },
      };
    }
    return doc;
  },
};

export const BUILTIN_PLUGINS: MarkdownPlugin[] = [
  readingStatsPlugin,
  headingAnchorPlugin,
  smartNbspPlugin,
  calloutSummaryPlugin,
  issueAutolinkPlugin,
];

export const createDateStampExtension = (): MarkdownExtension => ({
  id: 'inline-date-stamp',
  name: 'Inline Date Macro',
  description: 'Expands [[TODAY]] into the current ISO date.',
  inlineReplacer(text: string) {
    if (!text.includes('[[TODAY]]')) return text;
    return text.replace(/\[\[TODAY\]\]/g, new Date().toISOString().slice(0, 10));
  },
});

export function createBannerExtension(): MarkdownExtension {
  return {
    id: 'custom-banner',
    name: 'Release Banner Block',
    description: 'Turns :::banner lines into styled hero banners.',
    blockHandler(lines: string[], startIndex: number) {
      const m = lines[startIndex].match(/^:::banner\s+(.+)$/);
      if (!m) return null;
      return {
        node: {
          type: 'hero',
          containerArgs: m[1].trim(),
          raw: m[1].trim(),
          sourceLine: startIndex + 1,
        },
        nextIndex: startIndex + 1,
      };
    },
  };
}
