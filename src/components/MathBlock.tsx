import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { renderMath } from '../engine/math';
import { copyTextToClipboard } from '../engine/exporter';

interface MathBlockProps {
  tex: string;
  display?: boolean;
  label?: string;
  eqNumber?: number;
  macros?: Record<string, string>;
  onNotify?: (msg: string) => void;
}

export const MathBlock: React.FC<MathBlockProps> = React.memo(
  ({ tex, display = false, label, eqNumber, macros, onNotify }) => {
    const [copied, setCopied] = useState(false);
    const rendered = useMemo(() => renderMath(tex, display, macros), [tex, display, macros]);

    if (!display) {
      if (!rendered.ok && !rendered.html) {
        return (
          <code className="inline-code text-rose-600 dark:text-rose-400" title={rendered.error}>
            ${tex}$
          </code>
        );
      }
      return (
        <span
          className="inline-math align-baseline"
          title={rendered.ok ? undefined : rendered.error}
          // eslint-disable-next-line react/no-danger -- KaTeX output rendered with trust: false
          dangerouslySetInnerHTML={{ __html: rendered.html }}
        />
      );
    }

    const handleCopy = async () => {
      const ok = await copyTextToClipboard(tex);
      if (ok) {
        setCopied(true);
        onNotify?.('Copied LaTeX source');
        setTimeout(() => setCopied(false), 1600);
      }
    };

    return (
      <figure
        id={label ? `eq-${label}` : undefined}
        className="group relative my-4 sm:my-5 px-2.5 sm:px-4 py-3 sm:py-4 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 scroll-mt-24 max-w-full overflow-hidden"
        style={{ backgroundColor: 'var(--md-surface)', borderColor: 'var(--md-border)' }}
      >
        <div className="fm-scroll flex-1 min-w-0 text-center overflow-x-auto">
          {rendered.ok ? (
            // eslint-disable-next-line react/no-danger -- KaTeX output rendered with trust: false
            <div dangerouslySetInnerHTML={{ __html: rendered.html }} />
          ) : (
            <div className="text-left space-y-2">
              {rendered.html && (
                // eslint-disable-next-line react/no-danger
                <div dangerouslySetInnerHTML={{ __html: rendered.html }} />
              )}
              <p className="text-xs text-rose-600 dark:text-rose-400 font-mono break-words">
                Math error: {rendered.error}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          {eqNumber !== undefined && (
            <span className="text-xs sm:text-sm tabular-nums" style={{ color: 'var(--md-muted)' }}>
              ({eqNumber})
            </span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy LaTeX source"
            title="Copy LaTeX"
            className="opacity-65 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/10 transition-opacity cursor-pointer"
            style={{ color: 'var(--md-muted)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </figure>
    );
  },
);

MathBlock.displayName = 'MathBlock';
