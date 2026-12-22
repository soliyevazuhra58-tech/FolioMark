import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, Check, ChevronRight, CornerDownLeft, Hash, HelpCircle, Minus } from 'lucide-react';
import { CodeBlock } from './CodeBlock';
import { DataTable } from './DataTable';
import { DiagramBlock } from './DiagramBlock';
import { MathBlock } from './MathBlock';
import { CompareSliderBlock, GalleryBlock, ImageFigure, MediaBlock } from './MediaBlocks';
import {
  CalloutBlock,
  ContainerBlock,
  FrontmatterPanel,
  InlinePopover,
  InlineProgress,
  InlineRating,
  InlineTooltip,
} from './CustomComponents';
import { copyTextToClipboard } from '../engine/exporter';
import { detectTextDirection, getLocale } from '../engine/i18n';
import { isBlockedUrl, isExternalUrl, sanitizeCssColor, sanitizeCssSnippet, sanitizeHtml, sanitizeUrl } from '../engine/security';
import { buildThemeCssVars } from '../engine/themes';
import { defaultRenderer } from '../engine/renderer';
import type { BlockNode, InlineNode, MarkdownConfig, ParsedDocument } from '../engine/types';

interface MarkdownViewProps {
  doc: ParsedDocument;
  config: MarkdownConfig;
  onToggleTask?: (sourceLine: number, nextChecked: boolean) => void;
  onWikilinkClick?: (target: string) => void;
  onJumpToLine?: (line: number) => void;
  onNotify?: (msg: string) => void;
  className?: string;
}

const BADGE_CLASSES: Record<string, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
  info: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  warning: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  error: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
};

const SpoilerSpan: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [revealed, setRevealed] = useState(false);
  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={revealed}
      aria-label={revealed ? 'Hide spoiler' : 'Reveal spoiler'}
      title={revealed ? 'Click to hide' : 'Click to reveal spoiler'}
      onClick={() => setRevealed((v) => !v)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setRevealed((v) => !v);
        }
      }}
      className={`md-spoiler ${revealed ? 'revealed' : ''}`}
    >
      <span className="md-spoiler-content">{children}</span>
    </span>
  );
};

export const MarkdownView: React.FC<MarkdownViewProps> = React.memo(({
  doc,
  config,
  onToggleTask,
  onWikilinkClick,
  onJumpToLine,
  onNotify,
  className = '',
}) => {
  const locale = getLocale(config.language);
  const [visibleLimit, setVisibleLimit] = useState(config.virtualizeThreshold);
  const [copiedHeadingId, setCopiedHeadingId] = useState<string | null>(null);
  const [diagOpen, setDiagOpen] = useState(false);

  useEffect(() => {
    setVisibleLimit(config.virtualizeThreshold);
  }, [doc.blocks.length, config.virtualizeThreshold]);

  const isVirtualized = config.enableVirtualization && doc.blocks.length > visibleLimit;
  const blocksToRender = useMemo(
    () => (isVirtualized ? doc.blocks.slice(0, visibleLimit) : doc.blocks),
    [isVirtualized, doc.blocks, visibleLimit],
  );

  const actionableDiagnostics = useMemo(
    () =>
      doc.diagnostics.filter(
        (d) =>
          d.level === 'error' ||
          (d.level === 'warning' &&
            (d.category === 'syntax' || d.category === 'links' || d.category === 'frontmatter')),
      ),
    [doc.diagnostics],
  );
  const errorCount = useMemo(
    () => actionableDiagnostics.filter((d) => d.level === 'error').length,
    [actionableDiagnostics],
  );
  const warningCount = actionableDiagnostics.length - errorCount;

  const themeVars = useMemo(() => buildThemeCssVars(config) as React.CSSProperties, [config]);

  const scrollToAnchor = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: config.reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [config.reducedMotion]);

  const copyAnchor = async (id: string) => {
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedHeadingId(id);
      onNotify?.(`Copied link to #${id}`);
      setTimeout(() => setCopiedHeadingId(null), 1500);
    }
  };

  const renderInlines = useCallback(
    (nodes: InlineNode[]): React.ReactNode =>
      nodes.map((node, i) => {
        switch (node.type) {
          case 'text':
            return <React.Fragment key={i}>{node.value}</React.Fragment>;
          case 'bold':
            return <strong key={i}>{renderInlines(node.children ?? [])}</strong>;
          case 'italic':
            return <em key={i}>{renderInlines(node.children ?? [])}</em>;
          case 'boldItalic':
            return <strong key={i}><em>{renderInlines(node.children ?? [])}</em></strong>;
          case 'underline':
            return <u key={i}>{renderInlines(node.children ?? [])}</u>;
          case 'strike':
            return <del key={i} className="opacity-70">{renderInlines(node.children ?? [])}</del>;
          case 'highlight':
            return <mark key={i}>{renderInlines(node.children ?? [])}</mark>;
          case 'sub':
            return <sub key={i}>{node.value}</sub>;
          case 'sup':
            return <sup key={i}>{node.value}</sup>;
          case 'small':
            return <small key={i} className="md-small">{renderInlines(node.children ?? [])}</small>;
          case 'large':
            return <span key={i} className="md-large">{renderInlines(node.children ?? [])}</span>;
          case 'smallCaps':
            return <span key={i} className="md-small-caps">{node.value}</span>;
          case 'code':
            return <code key={i} className="inline-code" dir="ltr">{node.value}</code>;
          case 'kbd':
            return <kbd key={i} dir="ltr">{node.value}</kbd>;
          case 'spoiler':
            return <SpoilerSpan key={i}>{renderInlines(node.children ?? [])}</SpoilerSpan>;
          case 'ruby':
            return (
              <ruby key={i}>
                {node.value}
                <rt className="text-[0.62em] opacity-75">{node.rubyText}</rt>
              </ruby>
            );
          case 'emoji':
            return (
              <span key={i} role="img" aria-label={node.alias || 'emoji'}>
                {node.value}
              </span>
            );
          case 'mention':
            return (
              <span key={i} className="font-medium" style={{ color: 'var(--md-accent)' }}>
                @{node.value}
              </span>
            );
          case 'hashtag':
            return (
              <span key={i} className="font-medium opacity-80" style={{ color: 'var(--md-accent)' }}>
                #{node.value}
              </span>
            );
          case 'wikilink':
            return (
              <button
                key={i}
                type="button"
                onClick={() => onWikilinkClick?.(node.target ?? '')}
                className="underline decoration-dashed underline-offset-3 font-medium cursor-pointer"
                style={{ color: 'var(--md-accent)' }}
              >
                {node.alias ?? node.target}
              </button>
            );
          case 'link': {
            const safe = sanitizeUrl(node.href);
            if (isBlockedUrl(safe)) {
              return (
                <span
                  key={i}
                  title="Blocked unsafe URL"
                  aria-disabled="true"
                  className="line-through opacity-70 cursor-not-allowed"
                >
                  {renderInlines(node.children ?? [])}
                </span>
              );
            }
            const ext = isExternalUrl(safe);
            return (
              <a
                key={i}
                href={safe}
                title={node.title}
                target={ext && config.externalLinksNewTab ? '_blank' : undefined}
                rel={ext ? 'noopener noreferrer nofollow' : undefined}
              >
                {renderInlines(node.children ?? [])}
              </a>
            );
          }
          case 'image':
            return (
              <ImageFigure
                key={i}
                src={node.href ?? ''}
                alt={node.alt ?? ''}
                caption={node.title}
                width={node.meta?.width}
                height={node.meta?.height}
                align={node.meta?.align}
                dimInDark={config.imageDarkDim}
              />
            );
          case 'inlineMath':
            return <MathBlock key={i} tex={node.value ?? ''} display={false} macros={config.customMacros} />;
          case 'eqRef':
            return (
              <button
                key={i}
                type="button"
                onClick={() => scrollToAnchor(`eq-${node.target}`)}
                className="tabular-nums underline decoration-dotted cursor-pointer"
                style={{ color: 'var(--md-accent)' }}
              >
                {node.value}
              </button>
            );
          case 'footnoteRef':
            return (
              <sup key={i}>
                <button
                  type="button"
                  id={`fnref-${node.target}`}
                  title={node.title}
                  onClick={() => scrollToAnchor(`fn-${node.target}`)}
                  className="font-mono text-[0.78em] hover:underline cursor-pointer"
                  style={{ color: 'var(--md-accent)' }}
                >
                  [{node.value}]
                </button>
              </sup>
            );
          case 'citation':
            return (
              <button
                key={i}
                type="button"
                onClick={() => scrollToAnchor(`ref-${node.target}`)}
                className="text-[0.88em] font-mono hover:underline cursor-pointer"
                style={{ color: 'var(--md-accent)' }}
              >
                {node.value}
              </button>
            );
          case 'abbr':
            return (
              <abbr key={i} title={node.title} className="md-abbr">
                {node.value}
              </abbr>
            );
          case 'badge':
            return (
              <span
                key={i}
                className={`inline-block align-baseline text-[0.74em] font-medium px-1.5 py-0.5 rounded border mx-0.5 ${
                  BADGE_CLASSES[node.variant ?? 'neutral'] ?? BADGE_CLASSES.neutral
                }`}
              >
                {node.value}
              </span>
            );
          case 'button': {
            const safe = sanitizeUrl(node.href);
            if (isBlockedUrl(safe)) {
              return (
                <span
                  key={i}
                  title="Blocked unsafe URL"
                  aria-disabled="true"
                  className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium mx-0.5 line-through opacity-55 cursor-not-allowed border"
                  style={{ borderColor: 'var(--md-border)', color: 'var(--md-muted)' }}
                >
                  {node.value}
                </span>
              );
            }
            return (
              <a
                key={i}
                href={safe}
                target={isExternalUrl(safe) ? '_blank' : undefined}
                rel={isExternalUrl(safe) ? 'noopener noreferrer nofollow' : undefined}
                className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium no-underline mx-0.5 transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--md-accent)', color: '#ffffff' }}
              >
                {node.value}
              </a>
            );
          }
          case 'tooltip':
            return <InlineTooltip key={i} text={node.value ?? ''} tip={node.title ?? ''} />;
          case 'popover':
            return <InlinePopover key={i} text={node.value ?? ''} body={node.title ?? ''} />;
          case 'progress':
            return <InlineProgress key={i} value={node.value ?? '0'} label={node.label} />;
          case 'rating':
            return <InlineRating key={i} value={node.value ?? '0/5'} />;
          case 'ins':
            return (
              <ins key={i} className="no-underline bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 px-0.5 rounded">
                {renderInlines(node.children ?? [])}
              </ins>
            );
          case 'del':
            return (
              <del key={i} className="bg-rose-500/18 text-rose-800 dark:text-rose-200 px-0.5 rounded">
                {renderInlines(node.children ?? [])}
              </del>
            );
          case 'color':
            return (
              <span key={i} style={{ color: sanitizeCssColor(node.color) }}>
                {renderInlines(node.children ?? [])}
              </span>
            );
          case 'gradient':
            return (
              <span key={i} className="md-gradient-text">
                {renderInlines(node.children ?? [])}
              </span>
            );
          case 'htmlInline': {
            if (!config.enableHtml) return null;
            const safe = sanitizeHtml(node.value ?? '', config.securityProfile);
            if (!safe) return null;
            // eslint-disable-next-line react/no-danger -- DOMPurify sanitized
            return <span key={i} dangerouslySetInnerHTML={{ __html: safe }} />;
          }
          case 'break':
            return <br key={i} />;
          case 'softBreak':
            return <React.Fragment key={i}>{' '}</React.Fragment>;
          default:
            return <React.Fragment key={i}>{node.value}</React.Fragment>;
        }
      }),
    [config.externalLinksNewTab, config.imageDarkDim, config.customMacros, config.securityProfile, config.enableHtml, onWikilinkClick, scrollToAnchor],
  );

  const renderMarkdownString = useCallback(
    (md: string): React.ReactNode => {
      const subDoc = defaultRenderer.parse(md, { ...config, showFrontmatterPanel: false });
      return renderBlocks(subDoc.blocks);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config],
  );

  const renderBlocks = (blocks: BlockNode[], allowDropCap = false): React.ReactNode => {
    const firstParagraphIdx = allowDropCap ? blocks.findIndex((b) => b.type === 'paragraph') : -1;
    return blocks.map((block, idx) => renderBlock(block, idx, allowDropCap && idx === firstParagraphIdx));
  };

  const renderBlock = (block: BlockNode, idx: number, isFirstParagraph = false): React.ReactNode => {
    const key = `${block.type}-${block.sourceLine}-${idx}`;

    switch (block.type) {
      case 'frontmatter':
        return <FrontmatterPanel key={key} data={block.frontmatter ?? {}} label={locale.frontmatter} />;

      case 'heading': {
        const d = Math.min(6, Math.max(1, block.depth ?? 1));
        const Tag = `h${d}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        const dir = config.direction === 'auto' ? detectTextDirection(block.text ?? '') : config.direction;
        return (
          <Tag
            key={key}
            id={block.id}
            dir={dir}
            className="group relative flex items-baseline gap-2"
            style={{
              color: block.attrs?.color ? sanitizeCssColor(block.attrs.color) : undefined,
              textAlign: block.attrs?.align,
            }}
          >
            <span className="flex-1 min-w-0">{renderInlines(block.children ?? [])}</span>
            {config.enableHeadingAnchors && block.id && (
              <button
                type="button"
                onClick={() => copyAnchor(block.id!)}
                aria-label={`Copy link to section ${block.text}`}
                title="Copy anchor link"
                className="opacity-45 sm:opacity-0 sm:group-hover:opacity-65 focus-visible:opacity-100 hover:!opacity-100 shrink-0 transition-opacity cursor-pointer"
                style={{ color: 'var(--md-muted)' }}
              >
                {copiedHeadingId === block.id ? <Check className="w-4 h-4 text-emerald-500" /> : <Hash className="w-4 h-4" />}
              </button>
            )}
          </Tag>
        );
      }

      case 'paragraph': {
        const dir = block.attrs?.dir ?? (config.direction === 'auto' ? detectTextDirection(block.raw ?? '') : config.direction);
        return (
          <p
            key={key}
            dir={dir}
            className={`md-block-virtual ${isFirstParagraph && config.enableDropCapFirstParagraph ? 'has-drop-cap' : ''}`}
            style={{
              textAlign: block.attrs?.align ?? config.textAlign,
              color: block.attrs?.color ? sanitizeCssColor(block.attrs.color) : undefined,
            }}
          >
            {renderInlines(block.children ?? [])}
          </p>
        );
      }

      case 'blockquote':
        return (
          <blockquote
            key={key}
            className="my-4 sm:my-5 px-3.5 sm:px-5 py-3 sm:py-3.5 rounded-lg border italic overflow-x-auto fm-scroll [&>*:last-child]:mb-0"
            style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)', color: 'var(--md-muted)' }}
          >
            {renderBlocks(block.blocks ?? [])}
          </blockquote>
        );

      case 'callout':
        return <CalloutBlock key={key} block={block} config={config} renderBlocks={renderBlocks} />;

      case 'container':
        return <ContainerBlock key={key} block={block} renderBlocks={renderBlocks} renderMarkdownString={renderMarkdownString} />;

      case 'hero':
        return (
          <section
            key={key}
            className="my-5 sm:my-6 p-4 sm:p-6 md:p-8 rounded-xl border text-center"
            style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}
          >
            {block.containerArgs && (
              <h2 className="!mt-0 !border-0 !pb-0 font-display text-xl sm:text-2xl md:text-3xl" style={{ color: 'var(--md-heading)' }}>
                {block.containerArgs}
              </h2>
            )}
            {block.blocks && block.blocks.length > 0 && (
              <div className="mt-2 max-w-2xl mx-auto [&>*:last-child]:mb-0">{renderBlocks(block.blocks)}</div>
            )}
          </section>
        );

      case 'list': {
        const isTaskList = (block.items ?? []).some((it) => it.checked !== undefined);
        const Tag = block.ordered ? 'ol' : 'ul';
        const listClass = isTaskList
          ? 'list-none pl-0.5 sm:pl-1 space-y-2 my-4'
          : block.ordered
            ? block.listStyle === 'alpha'
              ? 'list-[lower-alpha] pl-5 sm:pl-6 space-y-1.5 my-4'
              : 'list-decimal pl-5 sm:pl-6 space-y-1.5 my-4'
            : 'list-disc pl-5 sm:pl-6 space-y-1.5 my-4';
        return (
          <Tag key={key} start={block.ordered ? block.start : undefined} className={listClass}>
            {(block.items ?? []).map((item, ii) => (
              <li key={ii} className={item.checked !== undefined ? 'flex items-start gap-2.5' : ''}>
                {item.checked !== undefined && (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.checked === true ? 'true' : item.checked === 'partial' ? 'mixed' : 'false'}
                    onClick={() => item.sourceLine && onToggleTask?.(item.sourceLine, item.checked !== true)}
                    className={`md-task-check mt-1 w-[18px] h-[18px] shrink-0 rounded-[5px] border-[1.5px] flex items-center justify-center cursor-pointer ${
                      item.checked === true
                        ? 'bg-[var(--md-accent)] border-[var(--md-accent)] text-white shadow-xs'
                        : item.checked === 'partial'
                          ? 'bg-amber-500/20 border-amber-500 text-amber-600 dark:text-amber-300'
                          : item.checked === 'important'
                            ? 'bg-rose-500/20 border-rose-500 text-rose-600 dark:text-rose-300'
                            : item.checked === 'question'
                              ? 'bg-blue-500/20 border-blue-500 text-blue-600 dark:text-blue-300'
                              : item.checked === 'cancelled'
                                ? 'bg-slate-500/15 border-slate-400 text-slate-500 dark:text-slate-400'
                                : 'border-[var(--md-muted)]/55 bg-[var(--md-bg)] hover:border-[var(--md-accent)]'
                    }`}
                  >
                    {item.checked === true ? (
                      <Check className="w-3 h-3" strokeWidth={3.2} />
                    ) : item.checked === 'partial' ? (
                      <Minus className="w-3 h-3" strokeWidth={3} />
                    ) : item.checked === 'cancelled' ? (
                      <Minus className="w-3 h-3" strokeWidth={2.5} />
                    ) : item.checked === 'important' ? (
                      <AlertCircle className="w-3 h-3" strokeWidth={2.6} />
                    ) : item.checked === 'question' ? (
                      <HelpCircle className="w-3 h-3" strokeWidth={2.6} />
                    ) : null}
                  </button>
                )}
                <div className={`min-w-0 flex-1 [&>p]:mb-1 ${item.checked === true || item.checked === 'cancelled' ? 'line-through opacity-65' : ''}`}>
                  {renderBlocks(item.children)}
                </div>
              </li>
            ))}
          </Tag>
        );
      }

      case 'code':
        return <CodeBlock key={key} code={block.raw ?? ''} meta={block.codeMeta ?? { lang: '', highlights: [], startLine: 1 }} config={config} onNotify={onNotify} />;

      case 'math':
        return <MathBlock key={key} tex={block.raw ?? ''} display label={block.label} eqNumber={block.eqNumber} macros={config.customMacros} onNotify={onNotify} />;

      case 'mermaid':
        return <DiagramBlock key={key} source={block.raw ?? ''} config={config} kind="mermaid" onNotify={onNotify} />;

      case 'chart':
        return <DiagramBlock key={key} source={block.raw ?? ''} config={config} kind="chart" onNotify={onNotify} />;

      case 'table':
        return block.tableData ? (
          <DataTable
            key={key}
            headers={block.tableData.headers}
            rows={block.tableData.rows}
            footer={block.tableData.footer}
            alignments={block.tableData.alignments}
            caption={block.tableData.caption}
            config={config}
            renderInlines={renderInlines}
            onNotify={onNotify}
          />
        ) : null;

      case 'definitionList':
        return (
          <dl key={key} className="my-5 space-y-3">
            {(block.definitions ?? []).map((def, di) => (
              <div key={di}>
                <dt className="font-semibold text-[var(--md-heading)]">{renderInlines(def.term)}</dt>
                {def.descriptions.map((desc, dsi) => (
                  <dd key={dsi} className="ml-3 sm:ml-5 mt-1 text-sm" style={{ color: 'var(--md-muted)' }}>
                    {renderInlines(desc)}
                  </dd>
                ))}
              </div>
            ))}
          </dl>
        );

      case 'hr':
        if (block.hrStyle === 'label' && block.text) {
          return (
            <div key={key} className="my-8 flex items-center gap-4">
              <div className="flex-1 h-px" style={{ backgroundColor: 'var(--md-border)' }} />
              <span className="text-xs font-medium tracking-wide shrink-0" style={{ color: 'var(--md-muted)' }}>
                {block.text}
              </span>
              <div className="flex-1 h-px" style={{ backgroundColor: 'var(--md-border)' }} />
            </div>
          );
        }
        if (block.hrStyle === 'ornamental') {
          return (
            <div key={key} className="my-8 text-center tracking-[0.6em] text-sm" style={{ color: 'var(--md-muted)' }} aria-hidden="true">
              ···
            </div>
          );
        }
        return (
          <hr
            key={key}
            className={`my-8 border-0 border-t ${block.hrStyle === 'dashed' ? 'border-dashed' : ''}`}
            style={{ borderColor: 'var(--md-border)' }}
          />
        );

      case 'gallery':
        return <GalleryBlock key={key} images={block.galleryImages ?? []} columns={block.galleryColumns ?? 3} dimInDark={config.imageDarkDim} />;

      case 'compare':
        return <CompareSliderBlock key={key} images={block.galleryImages ?? []} />;

      case 'media':
        return <MediaBlock key={key} block={block} config={config} />;

      case 'toc':
        return (
          <nav key={key} aria-label={locale.toc} className="my-4 sm:my-5 p-3 sm:p-4 rounded-lg border" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--md-heading)' }}>{locale.toc}</div>
            <ul className="space-y-1 text-sm list-none pl-0 !m-0">
              {doc.toc.map((t) => (
                <li key={t.id} style={{ paddingLeft: `${Math.min(t.level - 1, 4) * 11}px` }}>
                  <button
                    type="button"
                    onClick={() => scrollToAnchor(t.id)}
                    className="hover:underline text-left cursor-pointer"
                    style={{ color: 'var(--md-accent)' }}
                  >
                    {t.text}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        );

      case 'footnotes':
        return (
          <section key={key} id="footnotes" className="mt-10 pt-5 border-t text-xs" style={{ borderColor: 'var(--md-border)', color: 'var(--md-muted)' }}>
            <h2 className="!text-sm !mt-0 !mb-3 !border-0 !pb-0" style={{ color: 'var(--md-heading)' }}>{locale.footnotes}</h2>
            <ol className="space-y-2 list-decimal pl-5">
              {doc.footnotes.map((fn) => (
                <li key={fn.id} id={`fn-${fn.id}`} className="scroll-mt-24">
                  <span>{fn.content}</span>{' '}
                  <button
                    type="button"
                    onClick={() => scrollToAnchor(`fnref-${fn.id}`)}
                    aria-label={locale.backToRef}
                    className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                    style={{ color: 'var(--md-accent)' }}
                  >
                    <CornerDownLeft className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ol>
          </section>
        );

      case 'bibliography':
        return (
          <section key={key} id="references" className="mt-8 pt-5 border-t text-xs" style={{ borderColor: 'var(--md-border)', color: 'var(--md-muted)' }}>
            <h2 className="!text-sm !mt-0 !mb-3 !border-0 !pb-0" style={{ color: 'var(--md-heading)' }}>{locale.references}</h2>
            <ol className="space-y-1.5 list-decimal pl-5">
              {doc.citations.map((c) => (
                <li key={c.key} id={`ref-${c.key}`} className="scroll-mt-24 font-mono">
                  {c.raw}
                </li>
              ))}
            </ol>
          </section>
        );

      case 'html': {
        if (!config.enableHtml) return null;
        const safe = sanitizeHtml(block.raw ?? '', config.securityProfile);
        if (!safe.trim()) return null;
        return (
          <div
            key={key}
            className="my-4 max-w-full overflow-x-auto fm-scroll"
            // eslint-disable-next-line react/no-danger -- DOMPurify sanitized
            dangerouslySetInnerHTML={{ __html: safe }}
          />
        );
      }

      default:
        return null;
    }
  };

  const docDir = config.direction === 'auto' ? undefined : config.direction;
  const customStyleText = useMemo(
    () => (config.customCss ? sanitizeCssSnippet(config.customCss) : ''),
    [config.customCss],
  );

  return (
    <article
      style={themeVars}
      dir={docDir}
      className={`md-prose mx-auto w-full px-4 sm:px-6 md:px-8 py-5 sm:py-8 rounded-lg ${config.dropCaps ? 'drop-caps' : ''} ${
        config.dyslexiaMode ? 'dyslexia-mode' : ''
      } ${className}`}
    >
      {customStyleText && (
        <style>{`.md-prose { ${customStyleText} }`}</style>
      )}
      {doc.truncated && (
        <div className="mb-4 px-3 py-2 rounded border text-xs bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
          Input exceeded the configured size limit ({config.maxInputLength.toLocaleString()} characters) and was truncated for safety.
        </div>
      )}
      {actionableDiagnostics.length > 0 && (
        <aside
          role="alert"
          aria-live="polite"
          className={`mb-5 rounded-lg border overflow-hidden text-xs font-sans ${
            errorCount > 0
              ? 'border-rose-300 dark:border-rose-800/80 bg-rose-50/80 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200'
              : 'border-amber-300 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/35 text-amber-800 dark:text-amber-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setDiagOpen((v) => !v)}
            aria-expanded={diagOpen}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 font-medium cursor-pointer text-left"
          >
            <span className="flex items-center gap-2 min-w-0">
              {errorCount > 0 ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {[
                  errorCount > 0 ? `${errorCount} error${errorCount > 1 ? 's' : ''}` : '',
                  warningCount > 0 ? `${warningCount} warning${warningCount > 1 ? 's' : ''}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}{' '}
                in Markdown
              </span>
            </span>
            <ChevronRight className={`fm-chevron w-3.5 h-3.5 shrink-0 ${diagOpen ? 'open' : ''}`} />
          </button>
          <div className={`fm-collapse ${diagOpen ? 'open' : ''}`} aria-hidden={!diagOpen}>
            <div className="fm-collapse-inner">
              <ul className="border-t border-current/15 divide-y divide-current/10 list-none m-0 p-0 max-h-56 overflow-y-auto fm-scroll">
                {actionableDiagnostics.map((d, idx) => (
                  <li key={`${d.code}-${d.line ?? idx}-${idx}`} className="px-3 py-1.5 flex items-start justify-between gap-2">
                    <span className="min-w-0 break-words leading-snug">
                      {d.message}
                    </span>
                    {d.line && onJumpToLine ? (
                      <button
                        type="button"
                        onClick={() => onJumpToLine(d.line!)}
                        className="shrink-0 font-mono text-[11px] underline underline-offset-2 opacity-80 hover:opacity-100 cursor-pointer"
                      >
                        L{d.line}
                      </button>
                    ) : d.line ? (
                      <span className="shrink-0 font-mono text-[11px] opacity-75">L{d.line}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      )}
      <div className="md-render-body">{renderBlocks(blocksToRender, true)}</div>
      {isVirtualized && (
        <div className="mt-8 pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs" style={{ borderColor: 'var(--md-border)', color: 'var(--md-muted)' }}>
          <span className="tabular-nums">
            Showing {visibleLimit} of {doc.blocks.length} blocks (virtualized for speed)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleLimit((v) => v + 150)}
              className="px-3 py-1.5 rounded border hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ borderColor: 'var(--md-border)', color: 'var(--md-heading)' }}
            >
              Load 150 more
            </button>
            <button
              type="button"
              onClick={() => setVisibleLimit(doc.blocks.length)}
              className="px-3 py-1.5 rounded border hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ borderColor: 'var(--md-border)', color: 'var(--md-heading)' }}
            >
              Show all
            </button>
          </div>
        </div>
      )}
    </article>
  );
});

MarkdownView.displayName = 'MarkdownView';
