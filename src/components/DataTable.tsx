import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from 'lucide-react';
import { getLocale } from '../engine/i18n';
import type { InlineNode, MarkdownConfig, TableCell } from '../engine/types';

interface DataTableProps {
  headers: TableCell[];
  rows: TableCell[][];
  footer?: TableCell[];
  alignments: Array<'left' | 'center' | 'right' | 'decimal' | null>;
  caption?: string;
  config: MarkdownConfig;
  renderInlines: (nodes: InlineNode[]) => React.ReactNode;
  onNotify?: (msg: string) => void;
}

export const DataTable: React.FC<DataTableProps> = React.memo(
  ({ headers, rows, footer, alignments, caption, config, renderInlines }) => {
    const locale = getLocale(config.language);
    const [sortCol, setSortCol] = useState<number | null>(null);
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
    const [query, setQuery] = useState('');
    const [colWidths, setColWidths] = useState<Record<number, number>>({});
    const resizeRef = useRef<{ col: number; startX: number; startW: number } | null>(null);

    const hasMergedCells = useMemo(
      () => rows.some((row) => row.some((cell) => cell.colSpan !== undefined || cell.rowSpan !== undefined)),
      [rows],
    );

    const toggleSort = (colIdx: number) => {
      if (hasMergedCells) return;
      if (sortCol !== colIdx) {
        setSortCol(colIdx);
        setSortDir('asc');
      } else if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortCol(null);
      }
    };

    const filteredAndSorted = useMemo(() => {
      const q = query.trim().toLowerCase();
      let list = q
        ? rows.filter((row) => row.some((cell) => cell.raw.toLowerCase().includes(q)))
        : [...rows];

      if (!hasMergedCells && sortCol !== null) {
        list.sort((a, b) => {
          const av = (a[sortCol]?.raw ?? '').trim();
          const bv = (b[sortCol]?.raw ?? '').trim();
          const an = Number(av.replace(/[^0-9.-]/g, ''));
          const bn = Number(bv.replace(/[^0-9.-]/g, ''));
          const bothNumeric =
            av !== '' && bv !== '' && !Number.isNaN(an) && !Number.isNaN(bn) && /^[-+$€£¥\d.,% ]+$/.test(av) && /^[-+$€£¥\d.,% ]+$/.test(bv);
          const cmp = bothNumeric ? an - bn : av.localeCompare(bv, config.language);
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
      return list;
    }, [rows, query, sortCol, sortDir, config.language, hasMergedCells]);

    const handleResizeStart = (colIdx: number, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const th = (e.currentTarget as HTMLElement).parentElement;
      const startW = colWidths[colIdx] ?? th?.getBoundingClientRect().width ?? 140;
      resizeRef.current = { col: colIdx, startX: e.clientX, startW };

      const onMove = (ev: MouseEvent) => {
        if (!resizeRef.current) return;
        const delta = ev.clientX - resizeRef.current.startX;
        const nextW = Math.max(72, Math.min(600, resizeRef.current.startW + delta));
        setColWidths((prev) => ({ ...prev, [resizeRef.current!.col]: nextW }));
      };
      const onUp = () => {
        resizeRef.current = null;
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    };

    const padClass =
      config.tableDensity === 'compact'
        ? 'px-2.5 py-1.5 text-[13px]'
        : config.tableDensity === 'spacious'
          ? 'px-4 py-3.5 text-[15px]'
          : 'px-3 py-2.5 text-[14px]';

    const borderClass =
      config.tableBorderMode === 'full'
        ? 'border border-[var(--md-border)]'
        : config.tableBorderMode === 'horizontal'
          ? 'border-b border-[var(--md-border)]'
          : config.tableBorderMode === 'minimal'
            ? 'border-b border-[var(--md-border)]/60'
            : '';

    const alignClass = (idx: number) => {
      const a = alignments[idx];
      if (a === 'center') return 'text-center';
      if (a === 'right' || a === 'decimal') return 'text-right tabular-nums';
      return 'text-left';
    };

    return (
      <div className="my-5 sm:my-6 w-full max-w-full min-w-0 rounded-lg border overflow-hidden" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-bg)' }}>
        {/* Minimal Search Bar */}
        <div
          className="flex items-center justify-between gap-2 px-3 py-2 border-b text-xs"
          style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--md-muted)' }} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={locale.searchPlaceholder}
              aria-label="Filter table rows"
              className="w-full bg-transparent outline-none text-xs min-w-0"
              style={{ color: 'var(--md-ink)' }}
            />
            {query && (
              <>
                <span className="tabular-nums whitespace-nowrap shrink-0" style={{ color: 'var(--md-muted)' }}>
                  {filteredAndSorted.length}/{rows.length}
                </span>
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear table filter"
                  className="opacity-65 hover:opacity-100 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {caption && (
          <div
            className="px-3 py-1.5 text-xs font-medium border-b break-words"
            style={{ color: 'var(--md-muted)', borderColor: 'var(--md-border)', backgroundColor: 'var(--md-bg)' }}
          >
            {caption}
          </div>
        )}

        {/* Scrollable Accessible Table */}
        <div
          role="region"
          aria-label={caption || 'Data table'}
          tabIndex={0}
          className="fm-scroll overflow-x-auto max-h-[540px] w-full"
        >
          <table className="w-full min-w-full border-collapse">
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead
              className={config.tableStickyHeader ? 'sticky top-0 z-10' : ''}
              style={{ backgroundColor: 'var(--md-surface)' }}
            >
              <tr>
                {headers.map((h, idx) => {
                  const activeSort = hasMergedCells
                    ? undefined
                    : sortCol === idx
                      ? (sortDir === 'asc' ? 'ascending' : 'descending')
                      : 'none';
                  return (
                    <th
                      key={idx}
                      scope="col"
                      aria-sort={activeSort}
                      className={`relative select-none font-semibold whitespace-nowrap align-middle ${padClass} ${borderClass} ${alignClass(idx)}`}
                      style={{
                        color: 'var(--md-heading)',
                        width: colWidths[idx] ? `${colWidths[idx]}px` : undefined,
                        minWidth: colWidths[idx] ? `${colWidths[idx]}px` : undefined,
                      }}
                    >
                      {hasMergedCells ? (
                        <span>{renderInlines(h.children)}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleSort(idx)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap hover:opacity-80 cursor-pointer"
                        >
                          <span>{renderInlines(h.children)}</span>
                          {sortCol === idx ? (
                            sortDir === 'asc' ? <ArrowUp className="w-3 h-3 shrink-0" /> : <ArrowDown className="w-3 h-3 shrink-0" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 shrink-0 opacity-35" />
                          )}
                        </button>
                      )}
                      <span
                        role="separator"
                        aria-orientation="vertical"
                        onMouseDown={(e) => handleResizeStart(idx, e)}
                        title="Drag to resize column"
                        className="hidden sm:block absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[var(--md-accent)]/40"
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td
                    colSpan={headers.length}
                    className="px-4 py-8 text-center text-sm"
                    style={{ color: 'var(--md-muted)' }}
                  >
                    {locale.noResults}{' '}
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="underline cursor-pointer"
                      style={{ color: 'var(--md-accent)' }}
                    >
                      Reset filter
                    </button>
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={`transition-colors hover:bg-[var(--md-accent-soft)] ${
                      config.tableStriped && rIdx % 2 === 1 ? 'bg-black/[0.025] dark:bg-white/[0.03]' : ''
                    }`}
                  >
                    {row.map((cell, cIdx) => {
                      if (cell.colSpan === 0 || cell.rowSpan === 0) return null;
                      return (
                        <td
                          key={cIdx}
                          colSpan={cell.colSpan && cell.colSpan > 1 ? cell.colSpan : undefined}
                          rowSpan={cell.rowSpan && cell.rowSpan > 1 ? cell.rowSpan : undefined}
                          className={`${padClass} ${borderClass} ${alignClass(cIdx)} align-middle ${
                            alignments[cIdx] === 'right' || alignments[cIdx] === 'decimal'
                              ? 'whitespace-nowrap'
                              : 'max-w-[240px] sm:max-w-none'
                          }`}
                        >
                          {renderInlines(cell.children)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
            {footer && footer.length > 0 && (
              <tfoot style={{ backgroundColor: 'var(--md-surface)' }}>
                <tr className="font-semibold">
                  {footer.map((cell, idx) => (
                    <td key={idx} className={`${padClass} ${borderClass} ${alignClass(idx)} whitespace-nowrap align-middle`}>
                      {renderInlines(cell.children)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    );
  },
);

DataTable.displayName = 'DataTable';
