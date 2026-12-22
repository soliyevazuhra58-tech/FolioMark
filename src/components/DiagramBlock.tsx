import React, { useEffect, useId, useMemo, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { sanitizeSvg } from '../engine/security';
import { DOC_THEMES } from '../engine/themes';
import type { MarkdownConfig } from '../engine/types';

interface DiagramBlockProps {
  source: string;
  config: MarkdownConfig;
  kind: 'mermaid' | 'chart';
  onNotify?: (msg: string) => void;
}

const CHART_PALETTE = [
  '#1d4ed8',
  '#0d9488',
  '#d97706',
  '#7c3aed',
  '#dc2626',
  '#0284c7',
  '#16a34a',
  '#db2777',
];

interface ChartSpec {
  type?: 'bar' | 'hbar' | 'line' | 'area' | 'pie' | 'donut' | 'scatter' | 'geo';
  title?: string;
  labels?: string[];
  data?: number[];
  series?: Array<{ name: string; values: number[]; color?: string }>;
  points?: Array<{ x: number; y: number; label?: string; value?: number }>;
  locations?: Array<{ name: string; lat: number; lng: number; value: number }>;
  unit?: string;
}

function parseChartSpec(raw: string): { spec?: ChartSpec; error?: string } {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { error: 'Chart JSON must be an object.' };
    return { spec: parsed as ChartSpec };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Invalid JSON in chart block.' };
  }
}

export const DiagramBlock: React.FC<DiagramBlockProps> = React.memo(({ source, config, kind }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(kind === 'mermaid');
  const [zoomed, setZoomed] = useState(false);
  const [hovered, setHovered] = useState<{ label: string; value: string; x: number; y: number } | null>(null);

  const isDark = DOC_THEMES[config.docTheme]?.mode === 'dark';

  useEffect(() => {
    if (kind !== 'mermaid') return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      let renderId = '';
      try {
        const mod = await import('mermaid');
        const mermaid = mod.default;
        mermaid.initialize({
          startOnLoad: false,
          theme: isDark ? 'dark' : 'default',
          securityLevel: 'strict',
          suppressErrorRendering: true,
          fontFamily: '"Plus Jakarta Sans", sans-serif',
        });
        renderId = `fm-mmd-${uid}-${Math.floor(Math.random() * 10000)}`;
        const { svg } = await mermaid.render(renderId, source.trim());
        if (!cancelled) {
          setSvgMarkup(sanitizeSvg(svg));
          setLoading(false);
        }
      } catch (err) {
        if (renderId && typeof document !== 'undefined') {
          document.getElementById(`d${renderId}`)?.remove();
          document.getElementById(renderId)?.remove();
        }
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to render Mermaid diagram.');
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [source, kind, isDark, uid]);

  const chartParsed = useMemo(() => (kind === 'chart' ? parseChartSpec(source) : null), [source, kind]);

  const renderSvgChart = (spec: ChartSpec) => {
    const type = spec.type ?? 'bar';
    const unit = spec.unit ? ` ${spec.unit}` : '';
    const labels = spec.labels ?? [];
    const values = spec.data ?? [];
    const series = spec.series ?? (values.length ? [{ name: spec.title || 'Value', values }] : []);
    const W = 680;
    const H = 300;
    const pad = { top: 28, right: 24, bottom: 48, left: 56 };
    const innerW = W - pad.left - pad.right;
    const innerH = H - pad.top - pad.bottom;

    if (type === 'pie' || type === 'donut') {
      const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
      const cx = 190;
      const cy = H / 2;
      const r = 104;
      const ir = type === 'donut' ? 58 : 0;
      let angle = -Math.PI / 2;

      const slices = values.map((v, i) => {
        const val = Math.max(0, v);
        const sweep = (val / total) * Math.PI * 2;
        const isFullCircle = sweep >= Math.PI * 2 - 1e-6;
        const x1 = cx + r * Math.cos(angle);
        const y1 = cy + r * Math.sin(angle);
        const x2 = cx + r * Math.cos(angle + sweep);
        const y2 = cy + r * Math.sin(angle + sweep);
        const large = sweep > Math.PI ? 1 : 0;
        let d = '';
        if (!isFullCircle) {
          if (ir > 0) {
            const ix1 = cx + ir * Math.cos(angle + sweep);
            const iy1 = cy + ir * Math.sin(angle + sweep);
            const ix2 = cx + ir * Math.cos(angle);
            const iy2 = cy + ir * Math.sin(angle);
            d = `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${ir} ${ir} 0 ${large} 0 ${ix2} ${iy2} Z`;
          } else {
            d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
          }
        }
        const midAngle = angle + sweep / 2;
        angle += sweep;
        return {
          d,
          isFullCircle,
          color: CHART_PALETTE[i % CHART_PALETTE.length],
          label: labels[i] ?? `Item ${i + 1}`,
          value: val,
          pct: Math.round((val / total) * 100),
          tx: cx + Math.cos(midAngle) * 70,
          ty: cy + Math.sin(midAngle) * 70,
        };
      });

      return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[460px] max-w-[680px] h-auto" role="img" aria-label={spec.title || 'Pie chart'}>
          {slices.map((s, idx) =>
            s.isFullCircle ? (
              ir > 0 ? (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={(r + ir) / 2}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={r - ir}
                  className="transition-opacity hover:opacity-85 cursor-pointer"
                  onMouseEnter={() => setHovered({ label: s.label, value: `${s.value}${unit} (${s.pct}%)`, x: s.tx, y: s.ty })}
                  onMouseLeave={() => setHovered(null)}
                />
              ) : (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={s.color}
                  stroke="var(--md-bg)"
                  strokeWidth="2"
                  className="transition-opacity hover:opacity-85 cursor-pointer"
                  onMouseEnter={() => setHovered({ label: s.label, value: `${s.value}${unit} (${s.pct}%)`, x: s.tx, y: s.ty })}
                  onMouseLeave={() => setHovered(null)}
                />
              )
            ) : (
              <path
                key={idx}
                d={s.d}
                fill={s.color}
                stroke="var(--md-bg)"
                strokeWidth="2"
                className="transition-opacity hover:opacity-85 cursor-pointer"
                onMouseEnter={() => setHovered({ label: s.label, value: `${s.value}${unit} (${s.pct}%)`, x: s.tx, y: s.ty })}
                onMouseLeave={() => setHovered(null)}
              />
            ),
          )}
          {type === 'donut' && (
            <g>
              <text x={cx} y={cy - 4} textAnchor="middle" fill="var(--md-heading)" fontSize="22" fontWeight="600" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {total}
              </text>
              <text x={cx} y={cy + 16} textAnchor="middle" fill="var(--md-muted)" fontSize="11">
                Total
              </text>
            </g>
          )}
          <g transform={`translate(360, ${Math.max(40, H / 2 - slices.length * 13)})`}>
            {slices.map((s, idx) => (
              <g key={idx} transform={`translate(0, ${idx * 26})`}>
                <rect x="0" y="0" width="12" height="12" rx="3" fill={s.color} />
                <text x="20" y="10" fill="var(--md-ink)" fontSize="12">
                  {s.label}
                </text>
                <text x="260" y="10" textAnchor="end" fill="var(--md-muted)" fontSize="12" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {s.value}{unit} ({s.pct}%)
                </text>
              </g>
            ))}
          </g>
        </svg>
      );
    }

    if (type === 'geo') {
      const locs = spec.locations ?? [];
      const maxVal = Math.max(1, ...locs.map((l) => l.value));
      const projX = (lng: number) => ((lng + 180) / 360) * 640 + 20;
      const projY = (lat: number) => ((90 - lat) / 180) * 260 + 20;
      // Simplified stylized continent outlines
      const landPaths = [
        'M 65 65 L 185 52 L 210 95 L 175 130 L 145 148 L 118 135 L 92 108 Z', // North America
        'M 168 158 L 208 162 L 222 205 L 195 256 L 172 248 L 160 198 Z', // South America
        'M 310 66 L 385 56 L 398 92 L 355 104 L 316 98 Z', // Europe
        'M 322 110 L 382 112 L 402 162 L 372 224 L 340 218 L 322 164 Z', // Africa
        'M 392 52 L 560 56 L 585 110 L 542 152 L 468 154 L 424 128 L 398 95 Z', // Asia
        'M 526 188 L 598 186 L 606 226 L 544 234 L 520 212 Z', // Australia
      ];
      return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[460px] max-w-[680px] h-auto" role="img" aria-label={spec.title || 'Geo map chart'}>
          <rect x="16" y="16" width="648" height="268" rx="8" fill="var(--md-surface)" stroke="var(--md-border)" />
          {[-60, -30, 0, 30, 60].map((lat) => (
            <line key={lat} x1="20" x2="660" y1={projY(lat)} y2={projY(lat)} stroke="var(--md-border)" strokeDasharray="3 4" strokeOpacity="0.6" />
          ))}
          {landPaths.map((d, i) => (
            <path key={i} d={d} fill="var(--md-border)" fillOpacity="0.45" stroke="var(--md-muted)" strokeWidth="0.6" strokeOpacity="0.35" />
          ))}
          {locs.map((loc, idx) => {
            const x = projX(loc.lng);
            const y = projY(loc.lat);
            const r = 5 + (loc.value / maxVal) * 11;
            const color = CHART_PALETTE[idx % CHART_PALETTE.length];
            return (
              <g
                key={idx}
                className="cursor-pointer"
                onMouseEnter={() => setHovered({ label: loc.name, value: `${loc.value}${unit}`, x, y })}
                onMouseLeave={() => setHovered(null)}
              >
                <circle cx={x} cy={y} r={r + 4} fill={color} fillOpacity="0.18" />
                <circle cx={x} cy={y} r={r} fill={color} stroke="var(--md-bg)" strokeWidth="1.5" />
                <text x={x} y={y - r - 4} textAnchor="middle" fill="var(--md-ink)" fontSize="10" fontWeight="500">
                  {loc.name}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    if (type === 'scatter') {
      const pts = spec.points ?? [];
      const maxX = Math.max(1, ...pts.map((p) => p.x));
      const maxY = Math.max(1, ...pts.map((p) => p.y));
      return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[420px] max-w-[680px] h-auto" role="img" aria-label={spec.title || 'Scatter plot'}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = pad.top + innerH * (1 - t);
            return (
              <g key={t}>
                <line x1={pad.left} x2={W - pad.right} y1={y} y2={y} stroke="var(--md-border)" strokeDasharray="2 3" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="var(--md-muted)" fontSize="11" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {Math.round(maxY * t)}
                </text>
              </g>
            );
          })}
          {pts.map((p, i) => {
            const cx = pad.left + (p.x / maxX) * innerW;
            const cy = pad.top + innerH - (p.y / maxY) * innerH;
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={p.value ? Math.max(4, Math.min(14, p.value)) : 6}
                fill={CHART_PALETTE[i % CHART_PALETTE.length]}
                fillOpacity="0.82"
                stroke="var(--md-bg)"
                strokeWidth="1.5"
                className="cursor-pointer"
                onMouseEnter={() => setHovered({ label: p.label || `Point ${i + 1}`, value: `(${p.x}, ${p.y})`, x: cx, y: cy })}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
        </svg>
      );
    }

    if (type === 'hbar') {
      const vals = series[0]?.values ?? [];
      const maxVal = Math.max(1, ...vals);
      const rowH = Math.max(24, Math.min(38, innerH / Math.max(1, vals.length)));
      const svgH = Math.max(180, pad.top + pad.bottom + vals.length * rowH);
      return (
        <svg viewBox={`0 0 ${W} ${svgH}`} className="w-full min-w-[420px] max-w-[680px] h-auto" role="img" aria-label={spec.title || 'Horizontal bar chart'}>
          {vals.map((v, i) => {
            const y = pad.top + i * rowH;
            const w = (Math.max(0, v) / maxVal) * (innerW - 80);
            const color = CHART_PALETTE[i % CHART_PALETTE.length];
            return (
              <g
                key={i}
                className="cursor-pointer"
                onMouseEnter={() => setHovered({ label: labels[i] ?? `#${i + 1}`, value: `${v}${unit}`, x: pad.left + 80 + w / 2, y })}
                onMouseLeave={() => setHovered(null)}
              >
                <text x={pad.left + 68} y={y + rowH * 0.55} textAnchor="end" fill="var(--md-ink)" fontSize="12">
                  {labels[i] ?? `Item ${i + 1}`}
                </text>
                <rect x={pad.left + 76} y={y + 4} width={w} height={rowH - 10} rx="4" fill={color} />
                <text x={pad.left + 84 + w} y={y + rowH * 0.55} fill="var(--md-muted)" fontSize="11" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {v}{unit}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    // Vertical Bar / Line / Area
    const allVals = series.flatMap((s) => s.values);
    const maxVal = Math.max(1, ...allVals);
    const n = Math.max(labels.length, ...series.map((s) => s.values.length), 1);

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[440px] max-w-[680px] h-auto" role="img" aria-label={spec.title || `${type} chart`}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = pad.top + innerH * (1 - t);
          return (
            <g key={t}>
              <line x1={pad.left} x2={W - pad.right} y1={y} y2={y} stroke="var(--md-border)" strokeDasharray={t === 0 ? undefined : '2 4'} />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="var(--md-muted)" fontSize="11" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}

        {type === 'bar' &&
          series.map((s, sIdx) => {
            const slotW = innerW / n;
            const barW = Math.max(8, (slotW * 0.72) / series.length);
            const color = s.color || CHART_PALETTE[sIdx % CHART_PALETTE.length];
            return s.values.map((v, i) => {
              const h = (Math.max(0, v) / maxVal) * innerH;
              const x = pad.left + i * slotW + slotW * 0.14 + sIdx * barW;
              const y = pad.top + innerH - h;
              return (
                <rect
                  key={`${sIdx}-${i}`}
                  x={x}
                  y={y}
                  width={barW - 2}
                  height={h}
                  rx="3"
                  fill={color}
                  className="transition-opacity hover:opacity-80 cursor-pointer"
                  onMouseEnter={() => setHovered({ label: `${labels[i] ?? i + 1} · ${s.name}`, value: `${v}${unit}`, x: x + barW / 2, y })}
                  onMouseLeave={() => setHovered(null)}
                />
              );
            });
          })}

        {(type === 'line' || type === 'area') &&
          series.map((s, sIdx) => {
            const color = s.color || CHART_PALETTE[sIdx % CHART_PALETTE.length];
            const coords = s.values.map((v, i) => {
              const x = pad.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
              const y = pad.top + innerH - (Math.max(0, v) / maxVal) * innerH;
              return { x, y, v, label: labels[i] ?? `${i + 1}` };
            });
            const pathD = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
            const areaD = `${pathD} L ${coords[coords.length - 1]?.x ?? pad.left} ${pad.top + innerH} L ${coords[0]?.x ?? pad.left} ${pad.top + innerH} Z`;
            return (
              <g key={sIdx}>
                {type === 'area' && <path d={areaD} fill={color} fillOpacity="0.16" />}
                <path d={pathD} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                {coords.map((c, idx) => (
                  <circle
                    key={idx}
                    cx={c.x}
                    cy={c.y}
                    r="4"
                    fill="var(--md-bg)"
                    stroke={color}
                    strokeWidth="2"
                    className="cursor-pointer"
                    onMouseEnter={() => setHovered({ label: `${c.label} · ${s.name}`, value: `${c.v}${unit}`, x: c.x, y: c.y })}
                    onMouseLeave={() => setHovered(null)}
                  />
                ))}
              </g>
            );
          })}

        {/* X Axis Labels */}
        {labels.map((lbl, i) => {
          const x =
            type === 'bar'
              ? pad.left + i * (innerW / n) + innerW / n / 2
              : pad.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
          return (
            <text key={i} x={x} y={H - 18} textAnchor="middle" fill="var(--md-muted)" fontSize="11">
              {lbl}
            </text>
          );
        })}

        {/* Multi-series Legend */}
        {series.length > 1 && (
          <g transform={`translate(${pad.left}, 12)`}>
            {series.map((s, idx) => (
              <g key={idx} transform={`translate(${idx * 120}, 0)`}>
                <rect x="0" y="-8" width="10" height="10" rx="2" fill={s.color || CHART_PALETTE[idx % CHART_PALETTE.length]} />
                <text x="15" y="1" fill="var(--md-ink)" fontSize="11">
                  {s.name}
                </text>
              </g>
            ))}
          </g>
        )}
      </svg>
    );
  };

  const titleLabel =
    kind === 'chart'
      ? chartParsed?.spec?.title || 'Chart'
      : 'Mermaid Diagram';

  const cardContent = (
    <figure className="relative my-5 rounded-lg border overflow-hidden" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-bg)' }}>
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 border-b text-xs"
        style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)', color: 'var(--md-muted)' }}
      >
        <span className="font-medium truncate" style={{ color: 'var(--md-heading)' }}>
          {titleLabel}
        </span>
        <button
          type="button"
          onClick={() => setZoomed((v) => !v)}
          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          aria-label={zoomed ? 'Close expanded diagram' : 'Zoom diagram'}
          title={zoomed ? 'Close' : 'Zoom'}
        >
          {zoomed ? <X className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="fm-scroll p-3 sm:p-4 overflow-x-auto flex flex-col items-start sm:items-center justify-center min-h-[140px] min-w-0">
        {kind === 'mermaid' ? (
          loading ? (
            <div className="w-full h-36 rounded animate-pulse" style={{ backgroundColor: 'var(--md-surface)' }} />
          ) : error ? (
            <div className="w-full text-left space-y-2">
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">Mermaid syntax error: {error}</p>
              <pre className="text-xs p-3 rounded overflow-x-auto font-mono" style={{ backgroundColor: 'var(--md-surface)' }}>
                {source}
              </pre>
            </div>
          ) : (
            <div
              className="max-w-full [&>svg]:max-w-full [&>svg]:h-auto"
              // eslint-disable-next-line react/no-danger -- Mermaid SVG sanitized via DOMPurify SVG profile
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          )
        ) : chartParsed?.error ? (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-mono">Chart error: {chartParsed.error}</p>
        ) : (
          chartParsed?.spec && renderSvgChart(chartParsed.spec)
        )}
      </div>

      {hovered && (
        <div
          className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-1.5 rounded-md border text-xs shadow-sm"
          style={{
            backgroundColor: 'var(--md-bg)',
            borderColor: 'var(--md-border)',
            color: 'var(--md-heading)',
          }}
        >
          <span className="font-medium">{hovered.label}:</span>{' '}
          <span className="tabular-nums font-mono">{hovered.value}</span>
        </div>
      )}
    </figure>
  );

  if (zoomed) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/75 p-3 sm:p-6 md:p-8 flex items-center justify-center overflow-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Expanded diagram"
        onClick={(e) => { if (e.target === e.currentTarget) setZoomed(false); }}
      >
        <div className="w-full max-w-5xl max-h-[92dvh] overflow-auto">{cardContent}</div>
      </div>
    );
  }

  return cardContent;
});

DiagramBlock.displayName = 'DiagramBlock';
