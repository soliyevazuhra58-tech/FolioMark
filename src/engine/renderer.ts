import { MarkdownParser } from './parser';
import { BUILTIN_PLUGINS } from './plugins';
import { MarkdownSerializer } from './serializer';
import { DEFAULT_CONFIG } from './themes';
import { MarkdownValidator, type ValidationReport } from './validator';
import type { MarkdownConfig, MarkdownExtension, MarkdownPlugin, ParsedDocument } from './types';

function hashParts(a: string, b: string): string {
  let h = 2166136261;
  for (let i = 0; i < a.length; i++) {
    h ^= a.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= 124; // '|'
  h = Math.imul(h, 16777619);
  for (let i = 0; i < b.length; i++) {
    h ^= b.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36) + ':' + a.length + ':' + b.length;
}

export class MarkdownRenderer {
  public readonly parser: MarkdownParser;
  public readonly serializer: MarkdownSerializer;
  public readonly validator: MarkdownValidator;
  private plugins: MarkdownPlugin[] = [...BUILTIN_PLUGINS];
  private cache = new Map<string, ParsedDocument>();
  private maxCacheSize = 24;

  constructor() {
    this.parser = new MarkdownParser();
    this.serializer = new MarkdownSerializer();
    this.validator = new MarkdownValidator();
  }

  use(plugin: MarkdownPlugin): this {
    this.plugins = this.plugins.filter((p) => p.id !== plugin.id);
    this.plugins.push(plugin);
    this.clearCache();
    return this;
  }

  removePlugin(id: string): this {
    this.plugins = this.plugins.filter((p) => p.id !== id);
    this.clearCache();
    return this;
  }

  listPlugins(): MarkdownPlugin[] {
    return [...this.plugins];
  }

  registerExtension(ext: MarkdownExtension): this {
    this.parser.registerExtension(ext);
    this.clearCache();
    return this;
  }

  clearCache(): void {
    this.cache.clear();
  }

  getCacheSize(): number {
    return this.cache.size;
  }

  parse(
    rawMarkdown: string,
    configInput?: Partial<MarkdownConfig>,
    opts?: { streaming?: boolean; bypassCache?: boolean },
  ): ParsedDocument {
    const config: MarkdownConfig = { ...DEFAULT_CONFIG, ...(configInput ?? {}) };
    const disabled = new Set(config.disabledPlugins ?? []);
    const activePlugins = this.plugins.filter((p) => !disabled.has(p.id));

    const cacheKey = opts?.streaming
      ? ''
      : hashParts(
          rawMarkdown,
          JSON.stringify({
            lang: config.language,
            smart: config.smartTypography,
            emoji: config.enableEmoji,
            math: config.enableMath,
            diag: config.enableDiagrams,
            tbl: config.enableTables,
            html: config.enableHtml,
            cont: config.enableContainers,
            fn: config.enableFootnotes,
            abbr: config.enableAbbreviations,
            wiki: config.enableWikilinks,
            fm: config.showFrontmatterPanel,
            sec: config.securityProfile,
            max: config.maxInputLength,
            dis: config.disabledPlugins,
            cAbbr: config.customAbbreviations,
          }),
        );

    if (cacheKey && !opts?.bypassCache && this.cache.has(cacheKey)) {
      const hit = this.cache.get(cacheKey)!;
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, hit);
      return hit;
    }

    let input = rawMarkdown;
    for (const p of activePlugins) {
      if (p.beforeParse) input = p.beforeParse(input, config);
    }

    let doc = this.parser.parse(input, config, { streaming: opts?.streaming });

    for (const p of activePlugins) {
      if (p.transformAst) {
        doc = { ...doc, blocks: p.transformAst(doc.blocks, config) };
      }
      if (p.afterParse) {
        doc = p.afterParse(doc, config);
      }
    }

    if (cacheKey && !opts?.bypassCache) {
      if (this.cache.size >= this.maxCacheSize) {
        const oldest = this.cache.keys().next().value;
        if (oldest) this.cache.delete(oldest);
      }
      this.cache.set(cacheKey, doc);
    }

    return doc;
  }

  renderToHtml(rawMarkdown: string, configInput?: Partial<MarkdownConfig>): string {
    const doc = this.parse(rawMarkdown, configInput);
    return this.serializer.toHtml(doc, configInput);
  }

  validate(rawMarkdown: string, configInput?: Partial<MarkdownConfig>): ValidationReport {
    const doc = this.parse(rawMarkdown, configInput);
    return this.validator.validate(doc, rawMarkdown);
  }
}

export const defaultRenderer = new MarkdownRenderer();
