import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { StudioHeader, type AppRoute } from './components/StudioHeader';
import { WorkspaceToolbar, type ViewMode } from './components/WorkspaceToolbar';
import { EditorPane } from './components/EditorPane';
import { MarkdownView } from './components/MarkdownView';
import { TocSidebar } from './components/TocSidebar';
import { CustomizerDrawer } from './components/CustomizerDrawer';
import { RegistryExplorer } from './components/RegistryExplorer';
import { DocsHub } from './components/DocsHub';
import { TestRunnerView } from './components/TestRunnerView';
import { CommandPalette } from './components/CommandPalette';
import { ExportModal } from './components/ExportModal';
import { STARTER_TEMPLATES } from './data/templates';
import { DEFAULT_CONFIG, DOC_THEMES, RENDER_PRESETS } from './engine/themes';
import { defaultRenderer } from './engine/renderer';
import type { MarkdownConfig, RenderPresetId, WorkspaceDoc } from './engine/types';

const STORAGE_DOCS_KEY = 'foliomark_docs_v1';
const STORAGE_CONFIG_KEY = 'foliomark_config_v1';
const STORAGE_DARK_KEY = 'foliomark_dark_v1';

function loadInitialDocs(): WorkspaceDoc[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return STARTER_TEMPLATES;
}

function loadInitialConfig(preferDark: boolean): MarkdownConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  if (preferDark) {
    return {
      ...DEFAULT_CONFIG,
      docTheme: 'obsidian-night',
      codeTheme: 'tokyo-night',
    };
  }
  return DEFAULT_CONFIG;
}

function loadInitialDark(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_DARK_KEY);
    if (saved !== null) return saved === 'true';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

export default function App() {
  const [initialDocs] = useState<WorkspaceDoc[]>(loadInitialDocs);
  const [initialDark] = useState<boolean>(loadInitialDark);
  const [route, setRoute] = useState<AppRoute>('editor');
  const [docs, setDocs] = useState<WorkspaceDoc[]>(initialDocs);
  const [activeDocId, setActiveDocId] = useState<string>(initialDocs[0]?.id ?? 'showcase');
  const [config, setConfig] = useState<MarkdownConfig>(() => loadInitialConfig(initialDark));
  const [isDarkUi, setIsDarkUi] = useState<boolean>(initialDark);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [tocOpen, setTocOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Streaming simulation state
  const [streaming, setStreaming] = useState(false);
  const [streamCursor, setStreamCursor] = useState(0);

  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkUi);
    try {
      localStorage.setItem(STORAGE_DARK_KEY, String(isDarkUi));
    } catch {
      // ignore
    }
  }, [isDarkUi]);

  // Sync reduced motion class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', config.reducedMotion);
  }, [config.reducedMotion]);

  // Debounced persistence so typing in large docs never blocks main thread on JSON.stringify
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docs));
      } catch {
        // ignore quota errors
      }
    }, 400);
    return () => window.clearTimeout(id);
  }, [docs]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
      } catch {
        // ignore
      }
    }, 250);
    return () => window.clearTimeout(id);
  }, [config]);

  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeDocId) ?? docs[0] ?? STARTER_TEMPLATES[0],
    [docs, activeDocId],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setViewMode((m) => (m === 'split' ? 'preview' : m === 'preview' ? 'edit' : 'split'));
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setCustomizerOpen(false);
        setExportOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Streaming simulation timer
  useEffect(() => {
    if (!streaming) return;
    const targetLen = activeDoc.content.length;
    if (streamCursor >= targetLen) {
      setStreaming(false);
      notify('Streaming playback complete');
      return;
    }
    const id = window.setInterval(() => {
      setStreamCursor((c) => Math.min(targetLen, c + Math.max(12, Math.floor(targetLen / 90))));
    }, 35);
    return () => window.clearInterval(id);
  }, [streaming, streamCursor, activeDoc.content.length, notify]);

  const toggleStreaming = () => {
    if (streaming) {
      setStreaming(false);
    } else {
      setStreamCursor(12);
      setStreaming(true);
      if (viewMode === 'edit') setViewMode('split');
    }
  };

  const effectiveMarkdown = streaming
    ? activeDoc.content.slice(0, streamCursor)
    : activeDoc.content;

  const deferredMarkdown = useDeferredValue(effectiveMarkdown);

  const parsedDoc = useMemo(
    () => defaultRenderer.parse(deferredMarkdown, config, { streaming }),
    [deferredMarkdown, config, streaming],
  );

  const validationReport = useMemo(
    () => defaultRenderer.validator.validate(parsedDoc, deferredMarkdown),
    [parsedDoc, deferredMarkdown],
  );

  // Scroll-spy for TOC active heading (throttled via requestAnimationFrame)
  useEffect(() => {
    if (route !== 'editor' || !previewScrollRef.current) return;
    const root = previewScrollRef.current;
    let rafId = 0;
    const updateActive = () => {
      rafId = 0;
      let current: string | null = null;
      for (const h of parsedDoc.toc) {
        const el = document.getElementById(h.id);
        if (el && el.getBoundingClientRect().top <= 160) {
          current = h.id;
        }
      }
      setActiveHeadingId(current ?? parsedDoc.toc[0]?.id ?? null);
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateActive);
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    updateActive();
    return () => {
      root.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [route, parsedDoc.toc]);

  const backlinks = useMemo(() => {
    const titleLower = activeDoc.title.toLowerCase();
    return docs.filter(
      (d) =>
        d.id !== activeDoc.id &&
        d.content.toLowerCase().includes(`[[${titleLower}`),
    );
  }, [docs, activeDoc]);

  const handleUpdateContent = useCallback(
    (nextContent: string) => {
      setStreaming(false);
      setDocs((prev) =>
        prev.map((d) =>
          d.id === activeDoc.id ? { ...d, content: nextContent, updatedAt: Date.now() } : d,
        ),
      );
    },
    [activeDoc.id],
  );

  const handleToggleTask = useCallback(
    (sourceLine: number, nextChecked: boolean) => {
      const lines = activeDoc.content.split('\n');
      const idx = sourceLine - 1;
      if (idx >= 0 && idx < lines.length) {
        lines[idx] = lines[idx].replace(/\[[ xX/\-!?]\]/, nextChecked ? '[x]' : '[ ]');
        handleUpdateContent(lines.join('\n'));
      }
    },
    [activeDoc.content, handleUpdateContent],
  );

  const handleJumpToLine = useCallback(
    (line: number) => {
      if (viewMode === 'preview' || viewMode === 'zen') setViewMode('split');
      requestAnimationFrame(() => {
        const ta = editorRef.current;
        if (!ta) return;
        const lines = ta.value.split('\n');
        const targetIdx = Math.max(0, Math.min(lines.length - 1, line - 1));
        let pos = 0;
        for (let i = 0; i < targetIdx; i++) pos += lines[i].length + 1;
        ta.focus();
        ta.setSelectionRange(pos, pos + (lines[targetIdx]?.length ?? 0));
        const approxLineHeight = 22;
        ta.scrollTop = Math.max(0, targetIdx * approxLineHeight - ta.clientHeight * 0.35);
      });
    },
    [viewMode],
  );

  const handleCreateDoc = () => {
    const id = `doc-${Date.now()}`;
    const newDoc: WorkspaceDoc = {
      id,
      title: `Untitled ${docs.length + 1}`,
      slug: id,
      category: 'Draft',
      language: config.language,
      updatedAt: Date.now(),
      content: `# Untitled Document ${docs.length + 1}\n\nStart writing with **Markdown**, LaTeX math ($E = mc^2$), tables, diagrams, or type \`/\` for quick blocks.\n`,
    };
    setDocs((prev) => [newDoc, ...prev]);
    setActiveDocId(id);
    setRoute('editor');
    notify('Created new document');
  };

  const handleImportFile = (filename: string, content: string) => {
    const title = filename.replace(/\.(md|markdown|txt)$/i, '');
    const id = `import-${Date.now()}`;
    setDocs((prev) => [
      { id, title, slug: id, category: 'Imported', language: config.language, content, updatedAt: Date.now() },
      ...prev,
    ]);
    setActiveDocId(id);
    notify(`Imported ${filename}`);
  };

  const handleWikilink = (target: string) => {
    const found = docs.find((d) => d.title.toLowerCase() === target.toLowerCase() || d.slug === target.toLowerCase());
    if (found) {
      setActiveDocId(found.id);
      setRoute('editor');
      notify(`Opened “${found.title}”`);
    } else {
      notify(`No document named “${target}” yet`);
    }
  };

  const handleChangeConfig = (patch: Partial<MarkdownConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.docTheme) {
        setIsDarkUi(DOC_THEMES[patch.docTheme].mode === 'dark');
      }
      return next;
    });
  };

  const handleToggleDarkUi = () => {
    const nextDark = !isDarkUi;
    setIsDarkUi(nextDark);
    setConfig((prev) => ({
      ...prev,
      docTheme: nextDark ? 'obsidian-night' : 'editorial-paper',
      codeTheme: nextDark ? 'tokyo-night' : 'github-light',
    }));
  };

  const handleChangePreset = (preset: RenderPresetId) => {
    const p = RENDER_PRESETS[preset];
    if (!p) return;
    handleChangeConfig({ preset, ...p.overrides });
    notify(`Applied ${p.name} preset`);
  };

  const handleJumpHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: config.reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const handleEditorScrollRatio = (ratio: number) => {
    const pane = previewScrollRef.current;
    if (!pane || viewMode !== 'split') return;
    requestAnimationFrame(() => {
      const max = pane.scrollHeight - pane.clientHeight;
      if (max > 0) pane.scrollTop = ratio * max;
    });
  };

  const handleLoadTemplate = (tpl: WorkspaceDoc) => {
    const existing = docs.find((d) => d.id === tpl.id);
    if (existing) setActiveDocId(existing.id);
    else {
      setDocs((prev) => [tpl, ...prev]);
      setActiveDocId(tpl.id);
    }
    setRoute('editor');
    notify(`Loaded “${tpl.title}”`);
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--fm-ui-bg)', color: 'var(--fm-ui-text)' }}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-3 focus:py-2 focus:rounded focus:bg-[var(--fm-ui-accent)] focus:text-white"
      >
        Skip to content
      </a>

      <StudioHeader
        activeRoute={route}
        onNavigate={setRoute}
        onOpenExport={() => setExportOpen(true)}
      />

      {route === 'editor' && (
        <div className="flex-1 flex flex-col min-h-0 h-[calc(100dvh-3.5rem)]">
          {viewMode !== 'zen' && (
            <WorkspaceToolbar
              docs={docs}
              activeDocId={activeDoc.id}
              onSelectDoc={(id) => {
                setStreaming(false);
                setActiveDocId(id);
              }}
              onCreateDoc={handleCreateDoc}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              config={config}
              onChangePreset={handleChangePreset}
              isDarkUi={isDarkUi}
              onToggleDarkUi={handleToggleDarkUi}
              tocOpen={tocOpen}
              onToggleToc={() => setTocOpen((v) => !v)}
              onOpenCustomizer={() => setCustomizerOpen(true)}
              onOpenCommandPalette={() => setCommandOpen(true)}
              streaming={streaming}
              onToggleStreaming={toggleStreaming}
              parsedDoc={parsedDoc}
            />
          )}

          {viewMode === 'zen' && (
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className="no-print fixed bottom-5 right-5 z-30 px-3.5 py-2 rounded-full border text-xs font-medium shadow-md cursor-pointer"
              style={{
                backgroundColor: 'var(--fm-ui-surface)',
                borderColor: 'var(--fm-ui-border)',
                color: 'var(--fm-ui-text)',
              }}
            >
              Exit Zen Mode
            </button>
          )}

          <div id="main-content" className="flex-1 flex min-h-0 overflow-hidden">
            {viewMode !== 'zen' && (
              <TocSidebar
                open={tocOpen}
                onClose={() => setTocOpen(false)}
                toc={parsedDoc.toc}
                activeHeadingId={activeHeadingId}
                language={config.language}
                backlinks={backlinks}
                tags={parsedDoc.tags}
                onJumpHeading={handleJumpHeading}
                onSelectDoc={setActiveDocId}
              />
            )}

            <div
              className={`flex-1 min-w-0 grid min-h-0 ${
                viewMode === 'split'
                  ? 'grid-cols-1 grid-rows-2 lg:grid-rows-1 lg:grid-cols-2'
                  : 'grid-cols-1 grid-rows-1'
              }`}
            >
              {(viewMode === 'split' || viewMode === 'edit') && (
                <EditorPane
                  key={activeDoc.id}
                  value={activeDoc.content}
                  onChange={handleUpdateContent}
                  onScrollRatio={handleEditorScrollRatio}
                  textareaRef={editorRef}
                  onImportFile={handleImportFile}
                  isSplit={viewMode === 'split'}
                />
              )}

              {(viewMode === 'split' || viewMode === 'preview' || viewMode === 'zen') && (
                <div
                  ref={previewScrollRef}
                  className="fm-scroll overflow-y-auto h-full min-h-0 min-w-0 px-2.5 sm:px-6 py-4 sm:py-6"
                  style={{ backgroundColor: DOC_THEMES[config.docTheme]?.vars['--md-bg'] ?? 'var(--fm-ui-bg)' }}
                >
                  <MarkdownView
                    key={activeDoc.id}
                    doc={parsedDoc}
                    config={config}
                    onToggleTask={handleToggleTask}
                    onWikilinkClick={handleWikilink}
                    onJumpToLine={handleJumpToLine}
                    onNotify={notify}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {route === 'registry' && (
        <div id="main-content" className="flex-1">
          <RegistryExplorer onNotify={notify} />
        </div>
      )}

      {route === 'docs' && (
        <div id="main-content" className="flex-1">
          <DocsHub config={config} onLoadTemplate={handleLoadTemplate} onNotify={notify} />
        </div>
      )}

      {route === 'tests' && (
        <div id="main-content" className="flex-1">
          <TestRunnerView />
        </div>
      )}

      <CustomizerDrawer
        open={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
        config={config}
        onChange={handleChangeConfig}
        onReset={() => {
          setConfig(DEFAULT_CONFIG);
          setIsDarkUi(false);
          notify('Reset settings to defaults');
        }}
        report={validationReport}
        onNotify={notify}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        docs={docs}
        onSelectDoc={setActiveDocId}
        onNavigate={setRoute}
        onToggleTheme={handleToggleDarkUi}
        onOpenExport={() => setExportOpen(true)}
        onOpenCustomizer={() => setCustomizerOpen(true)}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={activeDoc.title}
        rawMarkdown={activeDoc.content}
        parsedDoc={parsedDoc}
        config={config}
        onNotify={notify}
      />

      {/* Accessible Toast Announcer */}
      <div
        role="status"
        aria-live="polite"
        className={`no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] pointer-events-none transition-all duration-150 ${
          toast ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        {toast && (
          <div
            className="px-4 py-2 rounded-full border text-xs font-medium shadow-md max-w-[calc(100vw-2rem)] truncate"
            style={{
              backgroundColor: 'var(--fm-ui-text)',
              color: 'var(--fm-ui-bg)',
              borderColor: 'var(--fm-ui-border)',
            }}
          >
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
