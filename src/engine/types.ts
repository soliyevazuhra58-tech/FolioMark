export type LanguageCode = 'en' | 'uz' | 'ru' | 'tr' | 'ar' | 'zh' | 'ja' | 'ko';

export type RenderPresetId =
  | 'editorial'
  | 'github'
  | 'notion'
  | 'obsidian'
  | 'typora'
  | 'academic'
  | 'docs'
  | 'minimal';

export type CodeThemeId =
  | 'github-light'
  | 'github-dark'
  | 'nord'
  | 'dracula'
  | 'monokai'
  | 'solarized'
  | 'gruvbox'
  | 'tokyo-night';

export type DocThemeId =
  | 'editorial-paper'
  | 'obsidian-night'
  | 'github-light'
  | 'github-dark'
  | 'nord-frost'
  | 'solarized-warm'
  | 'high-contrast-light'
  | 'high-contrast-dark';

export type SecurityProfile = 'strict' | 'balanced' | 'permissive';

export type TableBorderMode = 'full' | 'horizontal' | 'minimal' | 'none';
export type TableDensity = 'compact' | 'comfortable' | 'spacious';

export type FeatureCategory =
  | 'Parsing'
  | 'Syntax'
  | 'Typography'
  | 'Code Rendering'
  | 'Mathematics'
  | 'Tables'
  | 'Images'
  | 'Media'
  | 'Diagrams & Charts'
  | 'Components'
  | 'Interactivity'
  | 'Security'
  | 'Accessibility'
  | 'Internationalization'
  | 'Themes'
  | 'Customization'
  | 'Developer APIs'
  | 'Performance'
  | 'Export'
  | 'Integrations';

export interface FeatureEntry {
  id: string;
  name: string;
  category: FeatureCategory;
  description: string;
  syntaxExample?: string;
  module: string;
  status: 'implemented';
}

export interface Diagnostic {
  level: 'info' | 'warning' | 'error';
  code: string;
  message: string;
  line?: number;
  category: 'security' | 'accessibility' | 'syntax' | 'links' | 'frontmatter' | 'performance';
}

export interface TocItem {
  id: string;
  text: string;
  level: number;
  line: number;
}

export interface FootnoteDef {
  id: string;
  content: string;
  index: number;
}

export interface EquationRef {
  label: string;
  number: number;
}

export interface CitationDef {
  key: string;
  raw: string;
  index: number;
}

export interface MarkdownAttrs {
  id?: string;
  classes?: string[];
  color?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  dir?: 'ltr' | 'rtl' | 'auto';
  width?: string;
  height?: string;
  caption?: string;
  raw?: Record<string, string>;
}

export interface InlineNode {
  type:
    | 'text'
    | 'bold'
    | 'italic'
    | 'boldItalic'
    | 'underline'
    | 'strike'
    | 'highlight'
    | 'sub'
    | 'sup'
    | 'small'
    | 'large'
    | 'smallCaps'
    | 'code'
    | 'kbd'
    | 'spoiler'
    | 'ruby'
    | 'emoji'
    | 'mention'
    | 'hashtag'
    | 'wikilink'
    | 'link'
    | 'image'
    | 'inlineMath'
    | 'eqRef'
    | 'footnoteRef'
    | 'inlineFootnote'
    | 'citation'
    | 'abbr'
    | 'badge'
    | 'button'
    | 'tooltip'
    | 'popover'
    | 'progress'
    | 'rating'
    | 'ins'
    | 'del'
    | 'color'
    | 'gradient'
    | 'htmlInline'
    | 'break'
    | 'softBreak';
  value?: string;
  href?: string;
  title?: string;
  alt?: string;
  rubyText?: string;
  target?: string;
  alias?: string;
  variant?: string;
  label?: string;
  color?: string;
  meta?: Record<string, string>;
  children?: InlineNode[];
}

export interface TableCell {
  raw: string;
  children: InlineNode[];
  colSpan?: number;
  rowSpan?: number;
  isHeader?: boolean;
}

export interface ListItemNode {
  children: BlockNode[];
  checked?: boolean | 'partial' | 'cancelled' | 'important' | 'question';
  marker?: string;
  sourceLine?: number;
}

export interface CodeMeta {
  lang: string;
  filename?: string;
  highlights: number[];
  startLine: number;
  terminal?: boolean;
  editable?: boolean;
  runnable?: boolean;
  fold?: boolean;
  maxHeight?: number;
  diff?: boolean;
  wrap?: boolean;
  caption?: string;
}

export interface BlockNode {
  type:
    | 'heading'
    | 'paragraph'
    | 'blockquote'
    | 'list'
    | 'code'
    | 'math'
    | 'table'
    | 'hr'
    | 'html'
    | 'callout'
    | 'container'
    | 'definitionList'
    | 'mermaid'
    | 'chart'
    | 'media'
    | 'gallery'
    | 'compare'
    | 'toc'
    | 'footnotes'
    | 'bibliography'
    | 'frontmatter'
    | 'hero';
  id?: string;
  depth?: number;
  raw?: string;
  text?: string;
  children?: InlineNode[];
  blocks?: BlockNode[];
  ordered?: boolean;
  listStyle?: 'decimal' | 'alpha' | 'roman' | 'bullet';
  start?: number;
  items?: ListItemNode[];
  definitions?: Array<{ term: InlineNode[]; descriptions: InlineNode[][] }>;
  codeMeta?: CodeMeta;
  label?: string;
  eqNumber?: number;
  tableData?: {
    headers: TableCell[];
    rows: TableCell[][];
    footer?: TableCell[];
    alignments: Array<'left' | 'center' | 'right' | 'decimal' | null>;
    caption?: string;
  };
  hrStyle?: 'solid' | 'dashed' | 'dotted' | 'ornamental' | 'label';
  calloutType?:
    | 'note'
    | 'tip'
    | 'important'
    | 'warning'
    | 'caution'
    | 'info'
    | 'success'
    | 'error'
    | 'danger'
    | 'question'
    | 'example'
    | 'quote'
    | 'bug'
    | 'abstract';
  calloutTitle?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  containerName?: string;
  containerArgs?: string;
  attrs?: MarkdownAttrs;
  mediaKind?: 'video' | 'audio' | 'youtube' | 'vimeo' | 'bookmark' | 'pdf' | 'codepen' | 'blocked';
  mediaUrl?: string;
  mediaTitle?: string;
  mediaPoster?: string;
  galleryImages?: Array<{ alt: string; url: string; caption?: string }>;
  galleryColumns?: number;
  frontmatter?: Record<string, unknown>;
  sourceLine: number;
  endLine?: number;
}

export interface ParsedDocument {
  blocks: BlockNode[];
  frontmatter: Record<string, unknown>;
  frontmatterRaw?: string;
  frontmatterFormat?: 'yaml' | 'toml' | 'json';
  toc: TocItem[];
  footnotes: FootnoteDef[];
  abbreviations: Record<string, string>;
  references: Record<string, { url: string; title?: string }>;
  equations: EquationRef[];
  citations: CitationDef[];
  wikilinks: string[];
  tags: string[];
  mentions: string[];
  wordCount: number;
  charCount: number;
  readingTimeMinutes: number;
  diagnostics: Diagnostic[];
  parseTimeMs: number;
  truncated?: boolean;
}

export interface MarkdownTheme {
  id: DocThemeId;
  name: string;
  mode: 'light' | 'dark';
  description: string;
  vars: {
    '--md-bg': string;
    '--md-surface': string;
    '--md-border': string;
    '--md-ink': string;
    '--md-heading': string;
    '--md-muted': string;
    '--md-accent': string;
    '--md-accent-soft': string;
    '--md-code-bg': string;
    '--md-code-ink': string;
    '--md-mark-bg': string;
    '--md-mark-ink': string;
  };
  defaultCodeTheme: CodeThemeId;
  displayFont?: string;
  bodyFont?: string;
}

export interface MarkdownConfig {
  preset: RenderPresetId;
  docTheme: DocThemeId;
  codeTheme: CodeThemeId;
  language: LanguageCode;
  direction: 'auto' | 'ltr' | 'rtl';
  fontFamilyBody: 'serif' | 'sans' | 'mono';
  fontFamilyDisplay: 'serif' | 'sans';
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  measureCh: number;
  paragraphGap: number;
  headingScale: number;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  firstLineIndent: number;
  dropCaps: boolean;
  smartTypography: boolean;
  enableEmoji: boolean;
  enableMath: boolean;
  enableDiagrams: boolean;
  enableTables: boolean;
  enableHtml: boolean;
  enableContainers: boolean;
  enableFootnotes: boolean;
  enableAbbreviations: boolean;
  enableWikilinks: boolean;
  enableHeadingAnchors: boolean;
  enableDropCapFirstParagraph: boolean;
  tableBorderMode: TableBorderMode;
  tableDensity: TableDensity;
  tableStriped: boolean;
  tableStickyHeader: boolean;
  codeLineNumbers: boolean;
  codeWordWrap: boolean;
  codeMaxHeight: number;
  codeTabSize: number;
  showFrontmatterPanel: boolean;
  imageDarkDim: boolean;
  securityProfile: SecurityProfile;
  maxInputLength: number;
  maxNestingDepth: number;
  externalLinksNewTab: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  dyslexiaMode: boolean;
  virtualizeThreshold: number;
  enableVirtualization: boolean;
  customCssVars: Record<string, string>;
  customMacros: Record<string, string>;
  customAbbreviations: Record<string, string>;
  disabledPlugins: string[];
  customCss: string;
}

export interface MarkdownExtension {
  id: string;
  name: string;
  description: string;
  blockHandler?: (lines: string[], startIndex: number) => { node: BlockNode; nextIndex: number } | null;
  inlineReplacer?: (text: string) => string;
}

export interface MarkdownPlugin {
  id: string;
  name: string;
  description: string;
  version: string;
  enabledByDefault: boolean;
  beforeParse?: (markdown: string, config: MarkdownConfig) => string;
  afterParse?: (doc: ParsedDocument, config: MarkdownConfig) => ParsedDocument;
  transformAst?: (blocks: BlockNode[], config: MarkdownConfig) => BlockNode[];
  beforeRender?: (doc: ParsedDocument, config: MarkdownConfig) => void;
  afterRender?: (stats: { blockCount: number; renderMs: number }) => void;
}

export interface MarkdownComponent {
  name: string;
  syntax: string;
  description: string;
  category: string;
  props: Array<{ name: string; type: string; defaultValue?: string; description: string }>;
}

export interface WorkspaceDoc {
  id: string;
  title: string;
  slug: string;
  category: string;
  language: LanguageCode;
  content: string;
  updatedAt: number;
}
