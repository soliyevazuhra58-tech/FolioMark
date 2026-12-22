import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { WorkspaceDoc } from '../engine/types';
import type { AppRoute } from './StudioHeader';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  docs: WorkspaceDoc[];
  onSelectDoc: (id: string) => void;
  onNavigate: (route: AppRoute) => void;
  onToggleTheme: () => void;
  onOpenExport: () => void;
  onOpenCustomizer: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  docs,
  onSelectDoc,
  onNavigate,
  onToggleTheme,
  onOpenExport,
  onOpenCustomizer,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const actions = useMemo(() => {
    const base = [
      { id: 'nav-editor', label: 'Go to Editor', group: 'Navigation', run: () => onNavigate('editor') },
      { id: 'nav-registry', label: 'Go to 500+ Feature Registry', group: 'Navigation', run: () => onNavigate('registry') },
      { id: 'nav-docs', label: 'Go to Documentation & Playground', group: 'Navigation', run: () => onNavigate('docs') },
      { id: 'nav-tests', label: 'Run Automated Test Suite', group: 'Navigation', run: () => onNavigate('tests') },
      { id: 'act-theme', label: 'Toggle Light / Dark Theme', group: 'Actions', run: onToggleTheme },
      { id: 'act-custom', label: 'Open Customizer & Diagnostics', group: 'Actions', run: onOpenCustomizer },
      { id: 'act-export', label: 'Export Document...', group: 'Actions', run: onOpenExport },
      ...docs.map((d) => ({
        id: `doc-${d.id}`,
        label: `Open: ${d.title}`,
        group: 'Documents',
        run: () => {
          onSelectDoc(d.id);
          onNavigate('editor');
        },
      })),
    ];
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q));
  }, [query, docs, onNavigate, onSelectDoc, onToggleTheme, onOpenExport, onOpenCustomizer]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-[8vh] sm:pt-[14vh] px-3 sm:px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-xl border shadow-xl overflow-hidden"
        style={{ backgroundColor: 'var(--fm-ui-surface)', borderColor: 'var(--fm-ui-border)' }}
      >
        <div className="flex items-center gap-2.5 px-3.5 sm:px-4 py-3 border-b" style={{ borderColor: 'var(--fm-ui-border)' }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-ui-muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to document, view, or command..."
            autoFocus
            className="flex-1 min-w-0 bg-transparent text-sm outline-none"
            style={{ color: 'var(--fm-ui-text)' }}
          />
          <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded border shrink-0" style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-muted)' }}>
            ESC
          </kbd>
        </div>
        <div className="fm-scroll max-h-[60dvh] overflow-y-auto py-2">
          {actions.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs" style={{ color: 'var(--fm-ui-muted)' }}>No matching commands.</p>
          ) : (
            actions.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  a.run();
                  onClose();
                }}
                className="w-full px-3.5 sm:px-4 py-2 text-left text-sm flex items-center justify-between gap-3 hover:bg-[var(--fm-ui-surface-2)] cursor-pointer"
                style={{ color: 'var(--fm-ui-text)' }}
              >
                <span className="truncate min-w-0">{a.label}</span>
                <span className="text-xs shrink-0" style={{ color: 'var(--fm-ui-muted)' }}>{a.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
