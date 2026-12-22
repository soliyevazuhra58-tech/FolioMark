import React from 'react';

export type AppRoute = 'editor' | 'registry' | 'docs' | 'tests';

interface StudioHeaderProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenExport: () => void;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string }> = [
  { id: 'editor', label: 'Editor' },
  { id: 'registry', label: 'Registry' },
  { id: 'docs', label: 'Docs' },
  { id: 'tests', label: 'Tests' },
];

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  activeRoute,
  onNavigate,
  onOpenExport,
}) => {
  return (
    <header
      className="sticky top-0 z-40 h-14 px-3 sm:px-6 border-b flex items-center justify-between gap-2 sm:gap-6"
      style={{
        backgroundColor: 'var(--fm-ui-surface)',
        borderColor: 'var(--fm-ui-border)',
      }}
    >
      {/* Zone 1: Single-element brand wordmark */}
      <button
        type="button"
        onClick={() => onNavigate('editor')}
        className="font-display text-base sm:text-lg font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
        style={{ color: 'var(--fm-ui-text)' }}
      >
        FolioMark
      </button>

      {/* Zone 2: Clean single-line text navigation */}
      <nav aria-label="Primary" className="no-scrollbar h-full min-w-0 flex items-center gap-3 sm:gap-7 overflow-x-auto px-1">
        {NAV_ITEMS.map((item) => {
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative h-full flex items-center text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--fm-ui-text)]'
                  : 'text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
              }`}
            >
              {item.label}
              {active && (
                <span
                  className="absolute left-0 right-0 bottom-0 h-[2px]"
                  style={{ backgroundColor: 'var(--fm-ui-accent)' }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="px-2.5 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 cursor-pointer"
          style={{ backgroundColor: 'var(--fm-ui-accent)', color: '#ffffff' }}
        >
          Export
        </button>
      </div>
    </header>
  );
};
