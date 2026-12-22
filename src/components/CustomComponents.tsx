import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Bug,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileCode2,
  Folder,
  HelpCircle,
  Info,
  Lightbulb,
  Quote,
  ShieldAlert,
  Sparkles,
  Star,
} from 'lucide-react';
import { getLocale } from '../engine/i18n';
import { isBlockedUrl, sanitizeUrl } from '../engine/security';
import type { BlockNode, MarkdownConfig } from '../engine/types';

const CALLOUT_STYLES: Record<
  string,
  { icon: React.ReactNode; tone: string; bg: string }
> = {
  note: { icon: <Info className="w-4 h-4 shrink-0" />, tone: 'text-blue-700 dark:text-blue-300', bg: 'bg-blue-50/70 dark:bg-blue-950/35 border-blue-200 dark:border-blue-900' },
  info: { icon: <Info className="w-4 h-4 shrink-0" />, tone: 'text-sky-700 dark:text-sky-300', bg: 'bg-sky-50/70 dark:bg-sky-950/35 border-sky-200 dark:border-sky-900' },
  tip: { icon: <Lightbulb className="w-4 h-4 shrink-0" />, tone: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-900' },
  success: { icon: <CheckCircle2 className="w-4 h-4 shrink-0" />, tone: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-900' },
  important: { icon: <Sparkles className="w-4 h-4 shrink-0" />, tone: 'text-indigo-700 dark:text-indigo-300', bg: 'bg-indigo-50/70 dark:bg-indigo-950/35 border-indigo-200 dark:border-indigo-900' },
  warning: { icon: <AlertTriangle className="w-4 h-4 shrink-0" />, tone: 'text-amber-800 dark:text-amber-300', bg: 'bg-amber-50/75 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900' },
  caution: { icon: <ShieldAlert className="w-4 h-4 shrink-0" />, tone: 'text-orange-800 dark:text-orange-300', bg: 'bg-orange-50/75 dark:bg-orange-950/35 border-orange-200 dark:border-orange-900' },
  error: { icon: <AlertCircle className="w-4 h-4 shrink-0" />, tone: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-50/70 dark:bg-rose-950/35 border-rose-200 dark:border-rose-900' },
  danger: { icon: <AlertCircle className="w-4 h-4 shrink-0" />, tone: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-50/70 dark:bg-rose-950/35 border-rose-200 dark:border-rose-900' },
  question: { icon: <HelpCircle className="w-4 h-4 shrink-0" />, tone: 'text-cyan-800 dark:text-cyan-300', bg: 'bg-cyan-50/70 dark:bg-cyan-950/35 border-cyan-200 dark:border-cyan-900' },
  example: { icon: <BookOpen className="w-4 h-4 shrink-0" />, tone: 'text-violet-700 dark:text-violet-300', bg: 'bg-violet-50/70 dark:bg-violet-950/35 border-violet-200 dark:border-violet-900' },
  quote: { icon: <Quote className="w-4 h-4 shrink-0" />, tone: 'text-slate-700 dark:text-slate-300', bg: 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800' },
  bug: { icon: <Bug className="w-4 h-4 shrink-0" />, tone: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-50/70 dark:bg-rose-950/35 border-rose-200 dark:border-rose-900' },
  abstract: { icon: <BookOpen className="w-4 h-4 shrink-0" />, tone: 'text-slate-800 dark:text-slate-200', bg: 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800' },
};

export const CalloutBlock: React.FC<{
  block: BlockNode;
  config: MarkdownConfig;
  renderBlocks: (blocks: BlockNode[]) => React.ReactNode;
}> = ({ block, config, renderBlocks }) => {
  const locale = getLocale(config.language);
  const type = block.calloutType ?? 'note';
  const style = CALLOUT_STYLES[type] ?? CALLOUT_STYLES.note;
  const label = block.calloutTitle?.replace(/\b(collapsible|fold|closed)\b/gi, '').trim() || locale.alerts[type] || type;
  const [open, setOpen] = useState(block.defaultOpen ?? true);

  return (
    <aside className={`my-4 sm:my-5 rounded-lg border px-3 sm:px-4 py-2.5 sm:py-3 overflow-hidden min-w-0 ${style.bg}`} role="note" aria-label={label}>
      {block.collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`w-full flex items-center justify-between gap-2 text-sm font-semibold cursor-pointer ${style.tone}`}
        >
          <span className="flex items-center gap-2">
            {style.icon}
            <span>{label}</span>
          </span>
          <ChevronRight className={`fm-chevron w-4 h-4 shrink-0 ${open ? 'open' : ''}`} />
        </button>
      ) : (
        <div className={`flex items-center gap-2 text-sm font-semibold mb-1.5 ${style.tone}`}>
          {style.icon}
          <span>{label}</span>
        </div>
      )}
      {block.collapsible ? (
        <div className={`fm-collapse ${open ? 'open' : ''}`} aria-hidden={!open}>
          <div className="fm-collapse-inner">
            <div className="text-[0.95em] [&>*:last-child]:mb-0 pt-1.5">
              {renderBlocks(block.blocks ?? [])}
            </div>
          </div>
        </div>
      ) : (
        <div className="text-[0.95em] [&>*:last-child]:mb-0 mt-1.5">
          {renderBlocks(block.blocks ?? [])}
        </div>
      )}
    </aside>
  );
};

export const ContainerBlock: React.FC<{
  block: BlockNode;
  renderBlocks: (blocks: BlockNode[]) => React.ReactNode;
  renderMarkdownString: (md: string) => React.ReactNode;
}> = ({ block, renderBlocks, renderMarkdownString }) => {
  const name = block.containerName ?? 'box';
  const args = block.containerArgs ?? '';
  const raw = block.raw ?? '';

  if (name === 'details') {
    return <DetailsComponent summary={args || 'Details'}>{renderBlocks(block.blocks ?? [])}</DetailsComponent>;
  }

  if (name === 'accordion') {
    const items = raw.split(/\n---\s*\n/).map((chunk) => {
      const lines = chunk.trim().split('\n');
      const title = lines[0]?.replace(/^#{1,4}\s+/, '').trim() || 'Item';
      return { title, body: lines.slice(1).join('\n').trim() };
    });
    return <AccordionComponent items={items} renderMarkdownString={renderMarkdownString} />;
  }

  if (name === 'tabs') {
    const sections = raw.split(/^@tab\s+/m).filter((s) => s.trim());
    const tabs = sections.map((sec) => {
      const idx = sec.indexOf('\n');
      const label = (idx === -1 ? sec : sec.slice(0, idx)).trim();
      const body = idx === -1 ? '' : sec.slice(idx + 1).trim();
      return { label, body };
    });
    return <TabsComponent tabs={tabs} renderMarkdownString={renderMarkdownString} />;
  }

  if (name === 'card') {
    return (
      <div className="my-4 sm:my-5 p-3.5 sm:p-5 rounded-lg border overflow-x-auto fm-scroll min-w-0" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
        {args && <h4 className="!mt-0 !mb-2 font-semibold" style={{ color: 'var(--md-heading)' }}>{args}</h4>}
        <div className="[&>*:last-child]:mb-0">{renderBlocks(block.blocks ?? [])}</div>
      </div>
    );
  }

  if (name === 'cards') {
    const cards = raw.split(/\n---\s*\n/).map((c) => c.trim()).filter(Boolean);
    return (
      <div className="my-5 sm:my-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {cards.map((c, idx) => (
          <div key={idx} className="p-3.5 sm:p-4 rounded-lg border min-w-0 overflow-x-auto fm-scroll [&>*:first-child]:mt-0 [&>*:last-child]:mb-0" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
            {renderMarkdownString(c)}
          </div>
        ))}
      </div>
    );
  }

  if (name === 'stats') {
    const items = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [value, label, note] = l.split('|').map((s) => s.trim());
        return { value, label, note };
      });
    return (
      <div className="my-5 sm:my-6 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 py-4 border-y" style={{ borderColor: 'var(--md-border)' }}>
        {items.map((it, idx) => (
          <div key={idx} className="space-y-0.5 min-w-0">
            <div className="text-xl sm:text-2xl font-semibold tabular-nums font-display break-words" style={{ color: 'var(--md-heading)' }}>
              {it.value}
            </div>
            <div className="text-xs font-medium break-words" style={{ color: 'var(--md-ink)' }}>{it.label}</div>
            {it.note && <div className="text-[11px] break-words" style={{ color: 'var(--md-muted)' }}>{it.note}</div>}
          </div>
        ))}
      </div>
    );
  }

  if (name === 'timeline') {
    const events = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [date, title, desc] = l.split('|').map((s) => s.trim());
        return { date, title, desc };
      });
    return (
      <ol className="my-6 space-y-4 list-none pl-0">
        {events.map((ev, idx) => (
          <li key={idx} className="flex flex-col sm:flex-row gap-1 sm:gap-4 items-start pb-4 border-b last:border-b-0" style={{ borderColor: 'var(--md-border)' }}>
            <span className="shrink-0 sm:w-24 text-xs font-mono tabular-nums pt-0.5" style={{ color: 'var(--md-muted)' }}>
              {ev.date}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold" style={{ color: 'var(--md-heading)' }}>{ev.title}</div>
              {ev.desc && <div className="text-sm mt-0.5" style={{ color: 'var(--md-muted)' }}>{ev.desc}</div>}
            </div>
          </li>
        ))}
      </ol>
    );
  }

  if (name === 'steps') {
    const steps = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [title, desc] = l.split('|').map((s) => s.trim());
        return { title, desc };
      });
    return (
      <ol className="my-6 space-y-3 list-none pl-0">
        {steps.map((s, idx) => (
          <li key={idx} className="flex items-start gap-3">
            <span
              className="shrink-0 w-6 h-6 rounded-full border text-xs font-semibold tabular-nums flex items-center justify-center mt-0.5"
              style={{ borderColor: 'var(--md-border)', color: 'var(--md-accent)', backgroundColor: 'var(--md-accent-soft)' }}
            >
              {idx + 1}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold" style={{ color: 'var(--md-heading)' }}>{s.title}</div>
              {s.desc && <div className="text-sm" style={{ color: 'var(--md-muted)' }}>{s.desc}</div>}
            </div>
          </li>
        ))}
      </ol>
    );
  }

  if (name === 'author') {
    const kv = parseKvLines(raw);
    return (
      <aside className="my-6 p-4 rounded-lg border flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
        <div
          className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border shrink-0 flex items-center justify-center font-display text-base sm:text-lg font-semibold"
          style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-bg)', color: 'var(--md-heading)' }}
        >
          {(kv.name || 'A').slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold" style={{ color: 'var(--md-heading)' }}>{kv.name || 'Author'}</div>
          <div className="text-xs" style={{ color: 'var(--md-muted)' }}>
            {[kv.role, kv.org].filter(Boolean).join(' · ')}
          </div>
          {kv.bio && <p className="text-xs mt-1 !mb-0" style={{ color: 'var(--md-ink)' }}>{kv.bio}</p>}
        </div>
      </aside>
    );
  }

  if (name === 'bookmark') {
    const kv = parseKvLines(raw);
    const safe = sanitizeUrl(kv.url || args);
    if (isBlockedUrl(safe)) {
      return (
        <div
          className="my-4 sm:my-5 p-3 sm:p-4 rounded-lg border flex items-center justify-between gap-3 opacity-75"
          style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}
        >
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate line-through" style={{ color: 'var(--md-muted)' }}>{kv.title || 'Blocked bookmark'}</div>
            <div className="text-[11px] mt-1" style={{ color: 'var(--md-muted)' }}>Blocked unsafe URL</div>
          </div>
        </div>
      );
    }
    return (
      <a
        href={safe}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="my-4 sm:my-5 p-3 sm:p-4 rounded-lg border flex items-center justify-between gap-3 sm:gap-4 no-underline hover:opacity-90 transition-opacity"
        style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate" style={{ color: 'var(--md-heading)' }}>{kv.title || safe}</div>
          {kv.desc && <div className="text-xs mt-0.5 line-clamp-2" style={{ color: 'var(--md-muted)' }}>{kv.desc}</div>}
          <div className="text-[11px] mt-1 truncate" style={{ color: 'var(--md-accent)' }}>{safe}</div>
        </div>
        <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--md-muted)' }} />
      </a>
    );
  }

  if (name === 'kanban') {
    const cols = raw.split(/^##\s+/m).filter((s) => s.trim());
    return (
      <div className="my-5 sm:my-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {cols.map((col, idx) => {
          const lines = col.trim().split('\n');
          const title = lines[0].trim();
          const tasks = lines.slice(1).map((l) => l.replace(/^[-*]\s*/, '').trim()).filter(Boolean);
          return (
            <div key={idx} className="p-3 rounded-lg border space-y-2 min-w-0" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
              <div className="text-xs font-semibold flex items-center justify-between gap-2" style={{ color: 'var(--md-heading)' }}>
                <span className="truncate">{title}</span>
                <span className="tabular-nums opacity-60 shrink-0">{tasks.length}</span>
              </div>
              <ul className="space-y-1.5 list-none pl-0 !m-0">
                {tasks.map((t, ti) => (
                  <li key={ti} className="px-2.5 py-2 rounded border text-xs break-words" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-bg)' }}>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    );
  }

  if (name === 'props') {
    const rows = raw.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split('|').map((s) => s.trim()));
    return (
      <dl className="my-4 sm:my-5 rounded-lg border divide-y overflow-hidden" style={{ borderColor: 'var(--md-border)' }}>
        {rows.map(([k, v], idx) => (
          <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-4 px-3 sm:px-4 py-2.5 text-sm">
            <dt className="sm:w-40 shrink-0 font-mono text-xs break-words" style={{ color: 'var(--md-muted)' }}>{k}</dt>
            <dd className="min-w-0 font-medium break-words" style={{ color: 'var(--md-ink)' }}>{v}</dd>
          </div>
        ))}
      </dl>
    );
  }

  if (name === 'tree') {
    const lines = raw.split('\n').filter((l) => l.trim());
    return (
      <div className="fm-scroll my-4 sm:my-5 p-3 sm:p-4 rounded-lg border font-mono text-xs space-y-1 overflow-x-auto" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
        {lines.map((l, idx) => {
          const indent = l.match(/^(\s*)/)?.[1].length ?? 0;
          const label = l.trim().replace(/^[-*]\s*/, '');
          const isDir = label.endsWith('/');
          return (
            <div key={idx} className="flex items-center gap-1.5 whitespace-nowrap" style={{ paddingLeft: `${indent * 8}px` }}>
              {isDir ? <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--md-accent)' }} /> : <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-65" />}
              <span>{label}</span>
            </div>
          );
        })}
      </div>
    );
  }

  if (name === 'pullquote') {
    return (
      <figure className="my-7 py-5 px-3 sm:px-6 border-y text-center" style={{ borderColor: 'var(--md-border)' }}>
        <blockquote className="font-display text-lg sm:text-xl md:text-2xl leading-snug !my-0" style={{ color: 'var(--md-heading)' }}>
          {renderBlocks(block.blocks ?? [])}
        </blockquote>
        {args && <figcaption className="mt-2 text-xs" style={{ color: 'var(--md-muted)' }}>— {args}</figcaption>}
      </figure>
    );
  }

  if (name === 'compare-table') {
    return <div className="fm-scroll my-5 min-w-0 max-w-full overflow-x-auto">{renderBlocks(block.blocks ?? [])}</div>;
  }

  if (name === 'rtl' || name === 'ltr') {
    return <div dir={name} className="my-3">{renderBlocks(block.blocks ?? [])}</div>;
  }

  if (name === 'center' || name === 'right' || name === 'justify') {
    return <div className={`my-3 text-${name}`}>{renderBlocks(block.blocks ?? [])}</div>;
  }

  return (
    <section className="my-5 p-4 rounded-lg border" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
      {args && <div className="text-xs font-semibold mb-2" style={{ color: 'var(--md-heading)' }}>{args}</div>}
      {renderBlocks(block.blocks ?? [])}
    </section>
  );
};

const DetailsComponent: React.FC<{ summary: string; children: React.ReactNode }> = ({ summary, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="my-4 rounded-lg border overflow-hidden" style={{ borderColor: 'var(--md-border)' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium text-left cursor-pointer"
        style={{ backgroundColor: 'var(--md-surface)', color: 'var(--md-heading)' }}
      >
        <span>{summary}</span>
        <ChevronRight className={`fm-chevron w-4 h-4 shrink-0 ${open ? 'open' : ''}`} />
      </button>
      <div className={`fm-collapse ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="fm-collapse-inner">
          <div className="fm-scroll px-3 sm:px-4 py-3 text-sm border-t overflow-x-auto min-w-0 [&>*:last-child]:mb-0" style={{ borderColor: 'var(--md-border)' }}>{children}</div>
        </div>
      </div>
    </div>
  );
};

const AccordionComponent: React.FC<{
  items: Array<{ title: string; body: string }>;
  renderMarkdownString: (md: string) => React.ReactNode;
}> = React.memo(({ items, renderMarkdownString }) => {
  const [openSet, setOpenSet] = useState<Set<number>>(() => new Set([0]));
  const renderedBodies = useMemo(
    () => items.map((it) => renderMarkdownString(it.body)),
    [items, renderMarkdownString],
  );
  const toggle = (i: number) => {
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };
  return (
    <div className="my-5 rounded-lg border divide-y overflow-hidden" style={{ borderColor: 'var(--md-border)' }}>
      {items.map((it, idx) => {
        const isOpen = openSet.has(idx);
        return (
          <div key={idx}>
            <button
              type="button"
              onClick={() => toggle(idx)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-left cursor-pointer"
              style={{ backgroundColor: 'var(--md-surface)', color: 'var(--md-heading)' }}
            >
              <span>{it.title}</span>
              <ChevronRight className={`fm-chevron w-4 h-4 shrink-0 ${isOpen ? 'open' : ''}`} />
            </button>
            <div className={`fm-collapse ${isOpen ? 'open' : ''}`} aria-hidden={!isOpen}>
              <div className="fm-collapse-inner">
                <div className="fm-scroll px-3 sm:px-4 py-3 text-sm border-t overflow-x-auto min-w-0 [&>*:last-child]:mb-0" style={{ borderColor: 'var(--md-border)' }}>
                  {renderedBodies[idx]}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
});

const TabsComponent: React.FC<{
  tabs: Array<{ label: string; body: string }>;
  renderMarkdownString: (md: string) => React.ReactNode;
}> = React.memo(({ tabs, renderMarkdownString }) => {
  const [active, setActive] = useState(0);
  const activeBody = tabs[active]?.body ?? '';
  const renderedActive = useMemo(
    () => renderMarkdownString(activeBody),
    [activeBody, renderMarkdownString],
  );
  if (!tabs.length) return null;

  const onKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') setActive((idx + 1) % tabs.length);
    if (e.key === 'ArrowLeft') setActive((idx - 1 + tabs.length) % tabs.length);
  };

  return (
    <div className="my-5 rounded-lg border overflow-hidden" style={{ borderColor: 'var(--md-border)' }}>
      <div
        role="tablist"
        className="flex items-center gap-1 px-2 pt-2 border-b overflow-x-auto"
        style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}
      >
        {tabs.map((t, idx) => (
          <button
            key={idx}
            type="button"
            role="tab"
            aria-selected={active === idx}
            tabIndex={active === idx ? 0 : -1}
            onClick={() => setActive(idx)}
            onKeyDown={(e) => onKeyDown(e, idx)}
            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              active === idx
                ? 'border-[var(--md-accent)] text-[var(--md-heading)]'
                : 'border-transparent text-[var(--md-muted)] hover:text-[var(--md-heading)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="fm-scroll p-3 sm:p-4 overflow-x-auto min-w-0 [&>*:last-child]:mb-0">
        {renderedActive}
      </div>
    </div>
  );
});

export const InlineProgress: React.FC<{ value: string; label?: string }> = ({ value, label }) => {
  const num = Math.max(0, Math.min(100, parseFloat(value) || 0));
  return (
    <span className="inline-flex items-center gap-2 align-middle min-w-[120px] max-w-full">
      {label && <span className="text-xs" style={{ color: 'var(--md-muted)' }}>{label}</span>}
      <span className="flex-1 h-2 rounded-full overflow-hidden min-w-[80px]" style={{ backgroundColor: 'var(--md-border)' }}>
        <span
          className="block h-full rounded-full"
          style={{ width: `${num}%`, backgroundColor: 'var(--md-accent)' }}
        />
      </span>
      <span className="text-xs tabular-nums font-mono" style={{ color: 'var(--md-muted)' }}>{Math.round(num)}%</span>
    </span>
  );
};

export const InlineRating: React.FC<{ value: string }> = ({ value }) => {
  const parts = value.split('/');
  const score = Math.max(0, Math.min(5, parseFloat(parts[0]) || 0));
  const outOf = parts[1] || '5';
  return (
    <span className="inline-flex items-center gap-0.5 align-middle" aria-label={`Rating ${score} out of ${outOf}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${i <= Math.round(score) ? 'fill-amber-400 text-amber-400' : 'opacity-25'}`}
        />
      ))}
      <span className="ml-1 text-xs tabular-nums font-mono" style={{ color: 'var(--md-muted)' }}>
        {score}/{outOf}
      </span>
    </span>
  );
};

export const InlineTooltip: React.FC<{ text: string; tip: string }> = ({ text, tip }) => {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-block border-b border-dotted cursor-help"
      style={{ borderColor: 'var(--md-accent)' }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      tabIndex={0}
    >
      {text}
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 w-max max-w-[min(220px,80vw)] whitespace-normal text-center px-2.5 py-1.5 rounded border text-xs shadow-sm pointer-events-none"
          style={{ backgroundColor: 'var(--md-heading)', color: 'var(--md-bg)', borderColor: 'var(--md-border)' }}
        >
          {tip}
        </span>
      )}
    </span>
  );
};

export const InlinePopover: React.FC<{ text: string; body: string }> = ({ text, body }) => {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="underline decoration-dotted underline-offset-3 cursor-pointer"
        style={{ color: 'var(--md-accent)' }}
      >
        {text}
      </button>
      {open && (
        <span
          role="dialog"
          className="absolute left-0 top-full mt-1.5 z-30 w-[min(15rem,82vw)] p-3 rounded-lg border text-xs shadow-md"
          style={{ backgroundColor: 'var(--md-bg)', color: 'var(--md-ink)', borderColor: 'var(--md-border)' }}
        >
          {body}
        </span>
      )}
    </span>
  );
};

export const FrontmatterPanel: React.FC<{ data: Record<string, unknown>; label: string }> = ({ data, label }) => {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(data);
  if (!entries.length) return null;

  return (
    <aside className="mb-6 rounded-lg border overflow-hidden" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium cursor-pointer"
        style={{ color: 'var(--md-muted)' }}
      >
        <span>{label} · {entries.length} fields</span>
        <ChevronRight className={`fm-chevron w-3.5 h-3.5 ${open ? 'open' : ''}`} />
      </button>
      <div className={`fm-collapse ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="fm-collapse-inner">
          <dl className="border-t divide-y text-xs px-3.5 py-1" style={{ borderColor: 'var(--md-border)' }}>
            {entries.map(([k, v]) => (
              <div key={k} className="flex flex-col sm:flex-row gap-0.5 sm:gap-3 py-1.5">
                <dt className="sm:w-28 shrink-0 font-mono" style={{ color: 'var(--md-muted)' }}>{k}</dt>
                <dd className="min-w-0 break-words" style={{ color: 'var(--md-ink)' }}>
                  {Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </aside>
  );
};

function parseKvLines(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  raw.split('\n').forEach((line) => {
    const idx = line.indexOf(':');
    if (idx > 0) {
      out[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
    }
  });
  return out;
}
