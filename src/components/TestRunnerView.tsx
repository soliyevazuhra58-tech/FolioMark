import React, { useMemo, useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { runAutomatedTestSuite, type TestCategory } from '../tests/suite';

export const TestRunnerView: React.FC = () => {
  const [runCount, setRunCount] = useState(1);
  const [category, setCategory] = useState<'All' | TestCategory>('All');

  // eslint-disable-next-line react-hooks/exhaustive-deps -- runCount triggers explicit re-execution
  const summary = useMemo(() => runAutomatedTestSuite(), [runCount]);

  const categories = useMemo(
    () => Array.from(new Set(summary.results.map((r) => r.category))),
    [summary.results],
  );

  const visible = category === 'All' ? summary.results : summary.results.filter((r) => r.category === category);

  return (
    <main className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b pb-5 sm:pb-6" style={{ borderColor: 'var(--fm-ui-border)' }}>
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--fm-ui-text)' }}>
            Automated Test Suite
          </h1>
          <p className="text-sm tabular-nums" style={{ color: 'var(--fm-ui-muted)' }}>
            {summary.passed} passed · {summary.failed} failed · {summary.total} total · {summary.durationMs} ms
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRunCount((c) => c + 1)}
          className="self-start sm:self-auto flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium cursor-pointer shrink-0"
          style={{ backgroundColor: 'var(--fm-ui-accent)', color: '#ffffff' }}
        >
          <Play className="w-4 h-4" />
          Re-run Suite
        </button>
      </div>

      <div className="no-scrollbar flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto pb-1 sm:pb-0">
        <button
          type="button"
          onClick={() => setCategory('All')}
          className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            category === 'All' ? 'bg-[var(--fm-ui-accent)] text-white' : 'border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)]'
          }`}
        >
          All ({summary.total})
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat ? 'bg-[var(--fm-ui-accent)] text-white' : 'border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="rounded-lg border divide-y overflow-hidden" style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface)' }}>
        {visible.map((r, i) => (
          <div key={i} className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4 text-sm">
            <div className="flex items-start gap-2.5 min-w-0">
              {r.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="font-medium" style={{ color: 'var(--fm-ui-text)' }}>{r.name}</div>
                <div className="text-xs" style={{ color: 'var(--fm-ui-muted)' }}>{r.category}</div>
                {r.error && <p className="text-xs text-rose-600 dark:text-rose-400 font-mono mt-1">{r.error}</p>}
              </div>
            </div>
            <span className="text-xs font-mono tabular-nums shrink-0" style={{ color: 'var(--fm-ui-muted)' }}>
              {r.durationMs} ms
            </span>
          </div>
        ))}
      </div>

      <p className="text-xs" style={{ color: 'var(--fm-ui-muted)' }}>
        Run the identical suite from your terminal via <code className="font-mono">npx tsx src/tests/run.ts</code>.
      </p>
    </main>
  );
};
