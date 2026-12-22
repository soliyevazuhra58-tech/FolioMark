import React, { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { DOC_SECTIONS } from '../data/docsContent';
import { STARTER_TEMPLATES } from '../data/templates';
import { defaultRenderer } from '../engine/renderer';
import { MarkdownView } from './MarkdownView';
import type { MarkdownConfig, WorkspaceDoc } from '../engine/types';

interface DocsHubProps {
  config: MarkdownConfig;
  onLoadTemplate: (doc: WorkspaceDoc) => void;
  onNotify: (msg: string) => void;
}

export const DocsHub: React.FC<DocsHubProps> = ({ config, onLoadTemplate, onNotify }) => {
  const [activeId, setActiveId] = useState<string>('overview');
  const [playInput, setPlayInput] = useState('# API Playground\n\nTry **bold**, $\\ce{H2O}$, or [link](javascript:alert(1)).');
  const [playOutputMode, setPlayOutputMode] = useState<'html' | 'ast' | 'audit'>('html');

  const activeSection = DOC_SECTIONS.find((s) => s.id === activeId) ?? DOC_SECTIONS[0];
  const parsedDoc = useMemo(() => defaultRenderer.parse(activeSection.markdown, { ...config, showFrontmatterPanel: false }), [activeSection, config]);

  const playgroundResult = useMemo(() => {
    const doc = defaultRenderer.parse(playInput, config);
    if (playOutputMode === 'html') return defaultRenderer.serializer.toHtml(doc, config);
    if (playOutputMode === 'ast') return defaultRenderer.serializer.toJson(doc);
    return JSON.stringify(defaultRenderer.validator.validate(doc, playInput), null, 2);
  }, [playInput, playOutputMode, config]);

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-8 grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-5 lg:gap-8">
      <aside className="min-w-0">
        <div className="hidden lg:block text-xs font-semibold px-2.5 mb-2" style={{ color: 'var(--fm-ui-muted)' }}>
          Documentation
        </div>
        <nav
          aria-label="Documentation sections"
          className="no-scrollbar flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 border-b lg:border-b-0"
          style={{ borderColor: 'var(--fm-ui-border)' }}
        >
          {DOC_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveId(sec.id)}
              className={`lg:w-full text-left px-2.5 py-1.5 rounded text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeId === sec.id
                  ? 'font-medium bg-[var(--fm-ui-accent-soft)] text-[var(--fm-ui-accent)]'
                  : 'text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
              }`}
            >
              {sec.title}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setActiveId('examples')}
            className={`lg:w-full text-left px-2.5 py-1.5 rounded text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeId === 'examples'
                ? 'font-medium bg-[var(--fm-ui-accent-soft)] text-[var(--fm-ui-accent)]'
                : 'text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
            }`}
          >
            Examples Gallery
          </button>
          <button
            type="button"
            onClick={() => setActiveId('playground')}
            className={`lg:w-full text-left px-2.5 py-1.5 rounded text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeId === 'playground'
                ? 'font-medium bg-[var(--fm-ui-accent-soft)] text-[var(--fm-ui-accent)]'
                : 'text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
            }`}
          >
            API Playground
          </button>
        </nav>
      </aside>

      <div className="min-w-0">
        {activeId === 'examples' ? (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold" style={{ color: 'var(--fm-ui-text)' }}>Examples Gallery</h1>
              <p className="text-sm mt-1" style={{ color: 'var(--fm-ui-muted)' }}>
                Load any starter template straight into the live editor to inspect real syntax.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onLoadTemplate(tpl)}
                  className="p-5 rounded-lg border text-left hover:border-[var(--fm-ui-accent)] transition-colors cursor-pointer flex flex-col justify-between gap-3"
                  style={{ backgroundColor: 'var(--fm-ui-surface)', borderColor: 'var(--fm-ui-border)' }}
                >
                  <div>
                    <div className="text-xs mb-1" style={{ color: 'var(--fm-ui-muted)' }}>
                      {tpl.category} · {tpl.language.toUpperCase()}
                    </div>
                    <div className="font-semibold text-base" style={{ color: 'var(--fm-ui-text)' }}>{tpl.title}</div>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--fm-ui-accent)' }}>
                    Open in Editor
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : activeId === 'playground' ? (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold" style={{ color: 'var(--fm-ui-text)' }}>API Playground</h1>
              <p className="text-sm mt-1" style={{ color: 'var(--fm-ui-muted)' }}>
                Inspect live output from <code>MarkdownRenderer</code>, <code>MarkdownSerializer</code>, and <code>MarkdownValidator</code>.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <textarea
                value={playInput}
                onChange={(e) => setPlayInput(e.target.value)}
                rows={12}
                className="p-4 rounded-lg border font-mono text-xs outline-none resize-y"
                style={{ backgroundColor: 'var(--fm-ui-surface)', borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
              />
              <div className="rounded-lg border overflow-hidden flex flex-col" style={{ backgroundColor: 'var(--fm-ui-surface)', borderColor: 'var(--fm-ui-border)' }}>
                <div className="flex items-center gap-1 px-2 pt-2 border-b" style={{ borderColor: 'var(--fm-ui-border)' }}>
                  {(['html', 'ast', 'audit'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPlayOutputMode(m)}
                      className={`px-3 py-1.5 text-xs font-medium uppercase border-b-2 cursor-pointer ${
                        playOutputMode === m ? 'border-[var(--fm-ui-accent)] text-[var(--fm-ui-text)]' : 'border-transparent text-[var(--fm-ui-muted)]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <pre className="fm-scroll flex-1 p-3 text-xs font-mono overflow-auto max-h-[300px]" style={{ color: 'var(--fm-ui-text)' }}>
                  {playgroundResult}
                </pre>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--fm-ui-border)' }}>
            <MarkdownView doc={parsedDoc} config={config} onNotify={onNotify} />
          </div>
        )}
      </div>
    </main>
  );
};
