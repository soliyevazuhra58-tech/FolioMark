import React from 'react';
import { X } from 'lucide-react';
import { getLocale } from '../engine/i18n';
import type { LanguageCode, TocItem, WorkspaceDoc } from '../engine/types';

interface TocSidebarProps {
  open: boolean;
  onClose: () => void;
  toc: TocItem[];
  activeHeadingId: string | null;
  language: LanguageCode;
  backlinks: WorkspaceDoc[];
  tags: string[];
  onJumpHeading: (id: string) => void;
  onSelectDoc: (id: string) => void;
}

export const TocSidebar: React.FC<TocSidebarProps> = ({
  open,
  onClose,
  toc,
  activeHeadingId,
  language,
  backlinks,
  tags,
  onJumpHeading,
  onSelectDoc,
}) => {
  const locale = getLocale(language);

  if (!open) return null;

  const sidebarContent = (closeAfterSelect: boolean) => (
    <div className="space-y-6 text-xs">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-xs tracking-wide" style={{ color: 'var(--fm-ui-text)' }}>
            {locale.toc}
          </h2>
          {closeAfterSelect && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close outline"
              className="p-1 rounded text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {toc.length === 0 ? (
          <p style={{ color: 'var(--fm-ui-muted)' }}>Add headings to build the outline.</p>
        ) : (
          <ul className="space-y-1">
            {toc.map((item) => {
              const active = activeHeadingId === item.id;
              return (
                <li key={item.id} style={{ paddingLeft: `${Math.max(0, item.level - 1) * 12}px` }}>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpHeading(item.id);
                      if (closeAfterSelect) onClose();
                    }}
                    className={`w-full text-left py-1.5 lg:py-1 px-2 rounded transition-colors truncate cursor-pointer ${
                      active
                        ? 'font-medium bg-[var(--fm-ui-accent-soft)] text-[var(--fm-ui-accent)]'
                        : 'text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
                    }`}
                  >
                    {item.text}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {backlinks.length > 0 && (
        <div className="pt-4 border-t" style={{ borderColor: 'var(--fm-ui-border)' }}>
          <h3 className="font-semibold mb-2 text-xs" style={{ color: 'var(--fm-ui-text)' }}>
            Backlinks
          </h3>
          <ul className="space-y-1">
            {backlinks.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectDoc(d.id);
                    if (closeAfterSelect) onClose();
                  }}
                  className="text-left hover:underline cursor-pointer"
                  style={{ color: 'var(--fm-ui-accent)' }}
                >
                  {d.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tags.length > 0 && (
        <div className="pt-4 border-t" style={{ borderColor: 'var(--fm-ui-border)' }}>
          <h3 className="font-semibold mb-2 text-xs" style={{ color: 'var(--fm-ui-text)' }}>
            Tags
          </h3>
          <p className="leading-relaxed" style={{ color: 'var(--fm-ui-muted)' }}>
            {tags.map((t) => `#${t}`).join(' · ')}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop inline sidebar */}
      <aside
        className="fm-scroll hidden lg:flex flex-col w-60 shrink-0 border-r overflow-y-auto px-4 py-5"
        style={{
          backgroundColor: 'var(--fm-ui-surface)',
          borderColor: 'var(--fm-ui-border)',
        }}
        aria-label="Document outline and links"
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile & tablet slide-over drawer */}
      <div
        className="lg:hidden fixed inset-0 z-50 flex bg-black/45"
        role="dialog"
        aria-modal="true"
        aria-label="Document outline and links"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <aside
          className="fm-scroll w-[min(18rem,84vw)] h-[100dvh] border-r overflow-y-auto px-4 py-5 shadow-xl"
          style={{
            backgroundColor: 'var(--fm-ui-surface)',
            borderColor: 'var(--fm-ui-border)',
          }}
        >
          {sidebarContent(true)}
        </aside>
      </div>
    </>
  );
};
