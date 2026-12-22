import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { FEATURE_CATEGORIES, FEATURE_REGISTRY, getFeatureStats } from '../engine/registry';
import { triggerFileDownload } from '../engine/exporter';
import type { FeatureCategory } from '../engine/types';

export const RegistryExplorer: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const [selectedCat, setSelectedCat] = useState<'All' | FeatureCategory>('All');
  const [query, setQuery] = useState('');
  const stats = useMemo(() => getFeatureStats(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FEATURE_REGISTRY.filter((f) => {
      if (selectedCat !== 'All' && f.category !== selectedCat) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.module.toLowerCase().includes(q)
      );
    });
  }, [selectedCat, query]);

  const exportJson = () => {
    triggerFileDownload(JSON.stringify(FEATURE_REGISTRY, null, 2), 'foliomark-feature-registry.json', 'application/json');
    onNotify('Exported feature registry JSON');
  };

  const exportMd = () => {
    const lines = [
      `# FolioMark Feature Registry (${stats.total} Capabilities)`,
      '',
      '| ID | Feature | Category | Module | Description |',
      '| :--- | :--- | :--- | :--- | :--- |',
      ...FEATURE_REGISTRY.map((f) => `| ${f.id} | ${f.name} | ${f.category} | \`${f.module}\` | ${f.description} |`),
    ];
    triggerFileDownload(lines.join('\n'), 'foliomark-feature-registry.md', 'text/markdown');
    onNotify('Exported feature registry Markdown');
  };

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b pb-5 sm:pb-6" style={{ borderColor: 'var(--fm-ui-border)' }}>
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--fm-ui-text)' }}>
            Feature Registry
          </h1>
          <p className="text-sm tabular-nums" style={{ color: 'var(--fm-ui-muted)' }}>
            {stats.total} unique implemented capabilities across {FEATURE_CATEGORIES.length} engineering categories · Zero stubs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportJson}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface)', color: 'var(--fm-ui-text)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={exportMd}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface)', color: 'var(--fm-ui-text)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Export MD
          </button>
        </div>
      </div>

      {/* Category Summary Strip */}
      <div className="no-scrollbar flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
        <button
          type="button"
          onClick={() => setSelectedCat('All')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
            selectedCat === 'All'
              ? 'bg-[var(--fm-ui-accent)] text-white'
              : 'border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
          }`}
        >
          All ({stats.total})
        </button>
        {FEATURE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCat(cat)}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
              selectedCat === cat
                ? 'bg-[var(--fm-ui-accent)] text-white'
                : 'border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'
            }`}
          >
            {cat} ({stats.byCategory[cat]})
          </button>
        ))}
      </div>

      {/* Search */}
      <div
        className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border"
        style={{ backgroundColor: 'var(--fm-ui-surface)', borderColor: 'var(--fm-ui-border)' }}
      >
        <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-ui-muted)' }} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search features by name, module, syntax, or category..."
          className="flex-1 bg-transparent text-sm outline-none"
          style={{ color: 'var(--fm-ui-text)' }}
        />
        <span className="text-xs tabular-nums shrink-0" style={{ color: 'var(--fm-ui-muted)' }}>
          {filtered.length} shown
        </span>
      </div>

      {/* Clean Data Table */}
      <div className="fm-scroll rounded-lg border overflow-x-auto" style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface)' }}>
        <table className="w-full border-collapse text-sm">
          <thead className="border-b text-xs text-left" style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface-2)', color: 'var(--fm-ui-muted)' }}>
            <tr>
              <th scope="col" className="px-3.5 py-2.5 font-medium w-24 whitespace-nowrap">ID</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium whitespace-nowrap">Capability</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium whitespace-nowrap">Category</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium whitespace-nowrap">Module</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium whitespace-nowrap">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y text-[13px]" style={{ borderColor: 'var(--fm-ui-border)' }}>
            {filtered.map((f) => (
              <tr key={f.id} className="hover:bg-[var(--fm-ui-accent-soft)]/50 transition-colors">
                <td className="px-3.5 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap" style={{ color: 'var(--fm-ui-muted)' }}>{f.id}</td>
                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap" style={{ color: 'var(--fm-ui-text)' }}>{f.name}</td>
                <td className="px-3.5 py-2.5 whitespace-nowrap" style={{ color: 'var(--fm-ui-muted)' }}>{f.category}</td>
                <td className="px-3.5 py-2.5 font-mono text-xs whitespace-nowrap" style={{ color: 'var(--fm-ui-accent)' }}>{f.module}</td>
                <td className="px-3.5 py-2.5 min-w-[260px]" style={{ color: 'var(--fm-ui-muted)' }}>
                  <div>{f.description}</div>
                  {f.syntaxExample && (
                    <code className="inline-block mt-1 px-1.5 py-0.5 rounded text-[11px] font-mono bg-[var(--fm-ui-surface-2)]" style={{ color: 'var(--fm-ui-text)' }}>
                      {f.syntaxExample.replace(/\n/g, ' \\n ')}
                    </code>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
};
