import React from 'react';
import {
  Command,
  Moon,
  PanelLeft,
  Play,
  Plus,
  SlidersHorizontal,
  Square,
  Sun,
} from 'lucide-react';
import { RENDER_PRESETS } from '../engine/themes';
import { formatLocalizedNumber, getLocale } from '../engine/i18n';
import type { MarkdownConfig, ParsedDocument, RenderPresetId, WorkspaceDoc } from '../engine/types';

export type ViewMode = 'split' | 'edit' | 'preview' | 'zen';

interface WorkspaceToolbarProps {
  docs: WorkspaceDoc[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onCreateDoc: () => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  config: MarkdownConfig;
  onChangePreset: (preset: RenderPresetId) => void;
  isDarkUi: boolean;
  onToggleDarkUi: () => void;
  tocOpen: boolean;
  onToggleToc: () => void;
  onOpenCustomizer: () => void;
  onOpenCommandPalette: () => void;
  streaming: boolean;
  onToggleStreaming: () => void;
  parsedDoc: ParsedDocument;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  docs,
  activeDocId,
  onSelectDoc,
  onCreateDoc,
  viewMode,
  onChangeViewMode,
  config,
  onChangePreset,
  isDarkUi,
  onToggleDarkUi,
  tocOpen,
  onToggleToc,
  onOpenCustomizer,
  onOpenCommandPalette,
  streaming,
  onToggleStreaming,
  parsedDoc,
}) => {
  const locale = getLocale(config.language);

  return (
    <div
      className="no-print border-b px-2.5 sm:px-4 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 text-xs"
      style={{
        backgroundColor: 'var(--fm-ui-surface)',
        borderColor: 'var(--fm-ui-border)',
      }}
    >
      {/* Row 1 (mobile) / Left (desktop): Document picker + actions */}
      <div className="flex items-center justify-between lg:justify-start gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 lg:flex-initial">
          <button
            type="button"
            onClick={onToggleToc}
            aria-label="Toggle outline sidebar"
            title="Outline & Backlinks"
            className={`p-1.5 rounded border cursor-pointer shrink-0 transition-colors ${
              tocOpen
                ? 'border-[var(--fm-ui-accent)] text-[var(--fm-ui-accent)]'
                : 'border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <select
            value={activeDocId}
            onChange={(e) => onSelectDoc(e.target.value)}
            aria-label="Select document"
            className="fm-select h-8 lg:h-7 flex-1 min-w-0 lg:flex-initial lg:w-52 px-2 rounded border text-xs font-medium bg-transparent cursor-pointer truncate"
            style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
          >
            {docs.map((d) => (
              <option key={d.id} value={d.id} className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">
                {d.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onCreateDoc}
            aria-label="Create new document"
            title="New document"
            className="p-1.5 rounded border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mobile quick utility icons stay neatly aligned right of doc selector */}
        <div className="flex lg:hidden items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Command Palette (Ctrl+K)"
            aria-label="Open command palette"
            className="p-1.5 rounded border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer shrink-0"
          >
            <Command className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleDarkUi}
            title={isDarkUi ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle color theme"
            className="p-1.5 rounded border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer shrink-0"
          >
            {isDarkUi ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onOpenCustomizer}
            aria-label="Customize engine"
            className="p-1.5 rounded border border-[var(--fm-ui-border)] text-[var(--fm-ui-text)] hover:bg-[var(--fm-ui-surface-2)] cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          className="hidden lg:inline-flex items-center p-0.5 rounded-md border shrink-0"
          style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface-2)' }}
          role="group"
          aria-label="Editor view mode"
        >
          {(['split', 'edit', 'preview', 'zen'] as ViewMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeViewMode(m)}
              className={`px-2.5 py-1 rounded text-xs font-medium capitalize whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                viewMode === m
                  ? 'bg-[var(--fm-ui-surface)] text-[var(--fm-ui-text)] shadow-xs'
                  : 'text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <select
          value={config.preset}
          onChange={(e) => onChangePreset(e.target.value as RenderPresetId)}
          aria-label="Rendering preset"
          className="fm-select hidden lg:block h-7 px-2 rounded border text-xs bg-transparent cursor-pointer shrink-0"
          style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
        >
          {Object.entries(RENDER_PRESETS).map(([id, p]) => (
            <option key={id} value={id} className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Row 2 (mobile/tablet only): View switcher + Stream */}
      <div className="flex lg:hidden items-center gap-2">
        <div
          className="flex-1 grid grid-cols-4 p-0.5 rounded-md border"
          style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface-2)' }}
          role="group"
          aria-label="Editor view mode"
        >
          {(['split', 'edit', 'preview', 'zen'] as ViewMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeViewMode(m)}
              className={`py-1.5 rounded text-xs font-medium capitalize whitespace-nowrap text-center transition-colors cursor-pointer ${
                viewMode === m
                  ? 'bg-[var(--fm-ui-surface)] text-[var(--fm-ui-text)] shadow-xs'
                  : 'text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onToggleStreaming}
          title={streaming ? 'Stop streaming simulation' : 'Stream document preview'}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            streaming
              ? 'border-[var(--fm-ui-accent)] text-[var(--fm-ui-accent)]'
              : 'border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
          }`}
        >
          {streaming ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{streaming ? 'Stop' : 'Stream'}</span>
        </button>
      </div>

      {/* Right (desktop): Quiet unboxed stats + utility controls */}
      <div className="hidden lg:flex items-center gap-2 sm:gap-3 shrink-0">
        <div
          className="hidden xl:flex items-center gap-2 text-xs tabular-nums"
          style={{ color: 'var(--fm-ui-muted)' }}
        >
          <span>{formatLocalizedNumber(parsedDoc.wordCount, config.language)} {locale.words}</span>
          <span aria-hidden="true">·</span>
          <span>{parsedDoc.readingTimeMinutes} {locale.minRead}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{parsedDoc.parseTimeMs.toFixed(1)} ms</span>
        </div>

        <button
          type="button"
          onClick={onToggleStreaming}
          title={streaming ? 'Stop streaming simulation' : 'Stream document preview'}
          className={`flex items-center gap-1 px-2 py-1 rounded border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            streaming
              ? 'border-[var(--fm-ui-accent)] text-[var(--fm-ui-accent)]'
              : 'border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
          }`}
        >
          {streaming ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{streaming ? 'Stop' : 'Stream'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          title="Command Palette (Ctrl+K)"
          aria-label="Open command palette"
          className="p-1.5 rounded border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer shrink-0"
        >
          <Command className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleDarkUi}
          title={isDarkUi ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle color theme"
          className="p-1.5 rounded border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer shrink-0"
        >
          {isDarkUi ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenCustomizer}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border-[var(--fm-ui-border)] text-[var(--fm-ui-text)] hover:bg-[var(--fm-ui-surface-2)]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Customize</span>
        </button>
      </div>
    </div>
  );
};
