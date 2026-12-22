import React, { useMemo, useState } from 'react';
import { Check, ChevronRight, Copy, Terminal } from 'lucide-react';
import { highlightCode } from '../engine/highlighter';
import { copyTextToClipboard } from '../engine/exporter';
import { getLocale } from '../engine/i18n';
import { CODE_THEMES } from '../engine/themes';
import type { CodeMeta, MarkdownConfig } from '../engine/types';

interface CodeBlockProps {
  code: string;
  meta: CodeMeta;
  config: MarkdownConfig;
  onNotify?: (msg: string) => void;
}

export const CodeBlock: React.FC<CodeBlockProps> = React.memo(({ code, meta, config, onNotify }) => {
  const locale = getLocale(config.language);
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(Boolean(meta.fold));

  const wrap = meta.wrap ?? config.codeWordWrap;
  const showLines = config.codeLineNumbers && !meta.terminal;
  const hl = useMemo(() => highlightCode(code, meta.lang), [code, meta.lang]);
  const rawLines = useMemo(() => code.split('\n'), [code]);
  const highlightSet = useMemo(() => new Set(meta.highlights), [meta.highlights]);
  const annotationMap = useMemo(() => {
    const m = new Map<number, (typeof hl.annotations)[number]>();
    hl.annotations.forEach((a) => m.set(a.line, a));
    return m;
  }, [hl.annotations]);

  const isCodeDark = useMemo(
    () => CODE_THEMES.find((t) => t.id === config.codeTheme)?.dark ?? true,
    [config.codeTheme],
  );
  const btnHoverClass = isCodeDark ? 'hover:bg-white/10' : 'hover:bg-black/8';

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopied(true);
      onNotify?.(locale.copied);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const maxH = meta.maxHeight ?? config.codeMaxHeight;
  const headerLabel = meta.filename || (meta.terminal ? 'terminal' : hl.language);

  return (
    <div
      className={`code-theme-${config.codeTheme} fm-code-surface my-5 rounded-lg border overflow-hidden text-[12.5px] sm:text-[13px] w-full max-w-full`}
      style={{ borderColor: 'var(--hl-border)', tabSize: config.codeTabSize }}
    >
      {/* Minimal header: label + copy */}
      <div
        className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b text-xs"
        style={{ borderColor: 'var(--hl-border)', backgroundColor: 'rgba(127,127,127,0.06)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {meta.fold && (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand code block' : 'Collapse code block'}
              className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <ChevronRight className={`fm-chevron w-3.5 h-3.5 ${!collapsed ? 'open' : ''}`} />
            </button>
          )}
          {meta.terminal && <Terminal className="w-3.5 h-3.5 opacity-75 shrink-0" />}
          <span className="font-mono font-medium truncate">{headerLabel}</span>
          {meta.filename && hl.language && (
            <span className="hidden sm:inline opacity-55 shrink-0 font-mono">{hl.language}</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy code"
            className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors cursor-pointer ${btnHoverClass}`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copied ? locale.copied : locale.copy}</span>
          </button>
        </div>
      </div>

      {/* Code body */}
      <div className={`fm-collapse ${!collapsed ? 'open' : ''}`} aria-hidden={collapsed}>
        <div className="fm-collapse-inner">
          <div
            role="region"
            aria-label={`${hl.language} code block`}
            tabIndex={collapsed ? -1 : 0}
            className="fm-scroll overflow-auto py-3 font-mono-code"
            style={{ maxHeight: maxH ? `${maxH}px` : undefined }}
          >
          {hl.lines.map((lineHtml, idx) => {
            const displayLine = meta.startLine + idx;
            const rawLine = rawLines[idx] ?? '';
            const isHighlighted = highlightSet.has(idx + 1);
            const annotation = annotationMap.get(idx + 1);

            let diffClass = '';
            if (meta.diff) {
              if (rawLine.startsWith('+') && !rawLine.startsWith('+++')) diffClass = 'bg-emerald-500/15';
              else if (rawLine.startsWith('-') && !rawLine.startsWith('---')) diffClass = 'bg-rose-500/15';
            }

            const rowBg = isHighlighted ? 'bg-blue-500/15' : diffClass;

            return (
              <div
                key={idx}
                className={`flex items-start px-3 sm:px-4 leading-6 min-w-fit ${wrap ? 'min-w-0' : ''} ${rowBg}`}
              >
                {showLines && (
                  <span
                    aria-hidden="true"
                    className="select-none shrink-0 w-7 sm:w-8 pr-2.5 sm:pr-3 text-right text-[11px] sm:text-xs tabular-nums opacity-50 leading-6"
                    style={{ color: 'var(--hl-gutter)' }}
                  >
                    {displayLine}
                  </span>
                )}
                <span
                  className={`flex-1 min-w-0 ${wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'}`}
                >
                  {/* eslint-disable-next-line react/no-danger -- output produced by highlight.js with escaped source */}
                  <span dangerouslySetInnerHTML={{ __html: lineHtml || ' ' }} />
                  {annotation && (
                    <span
                      className={`ml-3 text-[11px] px-1.5 py-0.5 rounded font-sans ${
                        annotation.kind === 'error'
                          ? 'bg-rose-500/20 text-rose-300'
                          : annotation.kind === 'warn'
                            ? 'bg-amber-500/20 text-amber-200'
                            : 'bg-blue-500/20 text-blue-200'
                      }`}
                    >
                      {annotation.text}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
          </div>
        </div>
      </div>


      {meta.caption && (
        <div
          className="px-3 sm:px-4 py-1.5 border-t text-xs opacity-70"
          style={{ borderColor: 'var(--hl-border)' }}
        >
          {meta.caption}
        </div>
      )}
    </div>
  );
});

CodeBlock.displayName = 'CodeBlock';
