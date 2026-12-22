import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, RotateCcw, ShieldAlert, Upload, X } from 'lucide-react';
import { CODE_THEMES, DEFAULT_CONFIG, DOC_THEMES, MarkdownConfigSchema, exportThemeAsCss } from '../engine/themes';
import { LANGUAGE_LIST } from '../engine/i18n';
import { BUILTIN_PLUGINS } from '../engine/plugins';
import { triggerFileDownload } from '../engine/exporter';
import type { ValidationReport } from '../engine/validator';
import type { DocThemeId, MarkdownConfig } from '../engine/types';

interface CustomizerDrawerProps {
  open: boolean;
  onClose: () => void;
  config: MarkdownConfig;
  onChange: (patch: Partial<MarkdownConfig>) => void;
  onReset: () => void;
  report: ValidationReport;
  onNotify: (msg: string) => void;
}

type DrawerTab = 'theme' | 'typography' | 'features' | 'plugins' | 'diagnostics' | 'css';

export const CustomizerDrawer: React.FC<CustomizerDrawerProps> = ({
  open,
  onClose,
  config,
  onChange,
  onReset,
  report,
  onNotify,
}) => {
  const [tab, setTab] = useState<DrawerTab>('theme');
  const [importError, setImportError] = useState<string | null>(null);

  if (!open) return null;

  const togglePlugin = (id: string) => {
    const disabled = new Set(config.disabledPlugins);
    if (disabled.has(id)) disabled.delete(id);
    else disabled.add(id);
    onChange({ disabledPlugins: Array.from(disabled) });
  };

  const handleImportConfig = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = MarkdownConfigSchema.safeParse(parsed);
        if (!res.success) {
          setImportError(res.error.issues.map((i) => i.message).join('; '));
          return;
        }
        onChange(parsed as Partial<MarkdownConfig>);
        setImportError(null);
        onNotify('Imported configuration JSON');
      } catch {
        setImportError('Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const tabs: Array<{ id: DrawerTab; label: string }> = [
    { id: 'theme', label: 'Theme' },
    { id: 'typography', label: 'Type' },
    { id: 'features', label: 'Features' },
    { id: 'plugins', label: 'Plugins' },
    { id: 'diagnostics', label: `Audit (${report.diagnostics.length})` },
    { id: 'css', label: 'CSS/JSON' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Engine customization drawer"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full sm:max-w-md h-[100dvh] flex flex-col border-l shadow-xl"
        style={{ backgroundColor: 'var(--fm-ui-surface)', borderColor: 'var(--fm-ui-border)' }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--fm-ui-border)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--fm-ui-text)' }}>Customize Engine</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReset}
              title="Reset to defaults"
              className="flex items-center gap-1 px-2 py-1 rounded text-xs border border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
            <button type="button" onClick={onClose} aria-label="Close customizer" className="p-1 text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 px-2 pt-2 border-b overflow-x-auto" style={{ borderColor: 'var(--fm-ui-border)' }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                tab === t.id
                  ? 'border-[var(--fm-ui-accent)] text-[var(--fm-ui-text)]'
                  : 'border-transparent text-[var(--fm-ui-muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="fm-scroll flex-1 overflow-y-auto p-4 space-y-5 text-xs">
          {tab === 'theme' && (
            <>
              <div>
                <h3 className="font-semibold mb-2" style={{ color: 'var(--fm-ui-text)' }}>Document Theme</h3>
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                  {(Object.keys(DOC_THEMES) as DocThemeId[]).map((id) => {
                    const th = DOC_THEMES[id];
                    const active = config.docTheme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChange({ docTheme: id, codeTheme: th.defaultCodeTheme })}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                          active ? 'border-[var(--fm-ui-accent)] ring-1 ring-[var(--fm-ui-accent)]' : 'border-[var(--fm-ui-border)]'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="w-4 h-4 rounded-full border" style={{ backgroundColor: th.vars['--md-bg'], borderColor: th.vars['--md-border'] }} />
                          <span className="w-4 h-4 rounded-full" style={{ backgroundColor: th.vars['--md-accent'] }} />
                        </div>
                        <div className="font-medium" style={{ color: 'var(--fm-ui-text)' }}>{th.name}</div>
                        <div className="text-[11px] capitalize" style={{ color: 'var(--fm-ui-muted)' }}>{th.mode}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-2" style={{ color: 'var(--fm-ui-text)' }}>Code Syntax Theme</h3>
                <div className="grid grid-cols-2 gap-2">
                  {CODE_THEMES.map((ct) => (
                    <button
                      key={ct.id}
                      type="button"
                      onClick={() => onChange({ codeTheme: ct.id })}
                      className={`px-3 py-2 rounded border text-left cursor-pointer ${
                        config.codeTheme === ct.id
                          ? 'border-[var(--fm-ui-accent)] bg-[var(--fm-ui-accent-soft)] text-[var(--fm-ui-text)] font-medium'
                          : 'border-[var(--fm-ui-border)] text-[var(--fm-ui-muted)]'
                      }`}
                    >
                      {ct.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-2" style={{ color: 'var(--fm-ui-text)' }}>Language & Direction</h3>
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                  <select
                    value={config.language}
                    onChange={(e) => onChange({ language: e.target.value as MarkdownConfig['language'] })}
                    className="fm-select h-8 px-2 rounded border bg-transparent cursor-pointer"
                    style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                  >
                    {LANGUAGE_LIST.map((l) => (
                      <option key={l.code} value={l.code} className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">
                        {l.nativeName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={config.direction}
                    onChange={(e) => onChange({ direction: e.target.value as MarkdownConfig['direction'] })}
                    className="fm-select h-8 px-2 rounded border bg-transparent cursor-pointer"
                    style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                  >
                    <option value="auto" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Auto (Bidi)</option>
                    <option value="ltr" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">LTR</option>
                    <option value="rtl" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">RTL</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {tab === 'typography' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span style={{ color: 'var(--fm-ui-muted)' }}>Display Font</span>
                  <select
                    value={config.fontFamilyDisplay}
                    onChange={(e) => onChange({ fontFamilyDisplay: e.target.value as MarkdownConfig['fontFamilyDisplay'] })}
                    className="fm-select w-full h-8 px-2 rounded border bg-transparent cursor-pointer"
                    style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                  >
                    <option value="serif" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Fraunces Serif</option>
                    <option value="sans" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Plus Jakarta Sans</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--fm-ui-muted)' }}>Body Font</span>
                  <select
                    value={config.fontFamilyBody}
                    onChange={(e) => onChange({ fontFamilyBody: e.target.value as MarkdownConfig['fontFamilyBody'] })}
                    className="fm-select w-full h-8 px-2 rounded border bg-transparent cursor-pointer"
                    style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                  >
                    <option value="serif" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Source Serif 4</option>
                    <option value="sans" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Plus Jakarta Sans</option>
                    <option value="mono" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">JetBrains Mono</option>
                  </select>
                </label>
              </div>

              {[
                { label: 'Font Size', key: 'fontSize' as const, min: 12, max: 24, step: 1, unit: 'px' },
                { label: 'Line Height', key: 'lineHeight' as const, min: 1.3, max: 2.2, step: 0.05, unit: '' },
                { label: 'Letter Spacing', key: 'letterSpacing' as const, min: -0.02, max: 0.1, step: 0.005, unit: 'em' },
                { label: 'Line Measure', key: 'measureCh' as const, min: 50, max: 110, step: 2, unit: 'ch' },
                { label: 'Paragraph Gap', key: 'paragraphGap' as const, min: 0.5, max: 2, step: 0.05, unit: 'em' },
                { label: 'Heading Scale', key: 'headingScale' as const, min: 0.8, max: 1.35, step: 0.05, unit: '×' },
                { label: 'First-Line Indent', key: 'firstLineIndent' as const, min: 0, max: 3, step: 0.25, unit: 'em' },
              ].map((s) => (
                <label key={s.key} className="block space-y-1">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--fm-ui-muted)' }}>{s.label}</span>
                    <span className="tabular-nums font-mono" style={{ color: 'var(--fm-ui-text)' }}>
                      {config[s.key]}{s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={config[s.key]}
                    onChange={(e) => onChange({ [s.key]: Number(e.target.value) })}
                    className="w-full accent-[var(--fm-ui-accent)]"
                  />
                </label>
              ))}

              <label className="block space-y-1">
                <span style={{ color: 'var(--fm-ui-muted)' }}>Text Alignment</span>
                <select
                  value={config.textAlign}
                  onChange={(e) => onChange({ textAlign: e.target.value as MarkdownConfig['textAlign'] })}
                  className="fm-select w-full h-8 px-2 rounded border bg-transparent cursor-pointer"
                  style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                >
                  <option value="left" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Left</option>
                  <option value="center" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Center</option>
                  <option value="right" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Right</option>
                  <option value="justify" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Justify</option>
                </select>
              </label>

              <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--fm-ui-border)' }}>
                {[
                  { key: 'smartTypography' as const, label: 'Smart typography (quotes, dashes, ellipses)' },
                  { key: 'enableDropCapFirstParagraph' as const, label: 'Drop cap on opening paragraph' },
                  { key: 'dyslexiaMode' as const, label: 'Dyslexia-friendly spacing preset' },
                  { key: 'reducedMotion' as const, label: 'Reduced motion mode' },
                ].map((t) => (
                  <label key={t.key} className="flex items-center justify-between gap-2 cursor-pointer">
                    <span style={{ color: 'var(--fm-ui-text)' }}>{t.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config[t.key])}
                      onChange={(e) => onChange({ [t.key]: e.target.checked })}
                      className="fm-checkbox"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {tab === 'features' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="font-semibold" style={{ color: 'var(--fm-ui-text)' }}>Syntax Extensions</h3>
                {[
                  { key: 'enableMath' as const, label: 'LaTeX / KaTeX & Chemistry' },
                  { key: 'enableDiagrams' as const, label: 'Mermaid Diagrams & SVG Charts' },
                  { key: 'enableTables' as const, label: 'Interactive Tables' },
                  { key: 'enableContainers' as const, label: 'Custom Containers & Callouts' },
                  { key: 'enableFootnotes' as const, label: 'Footnotes & Inline Notes' },
                  { key: 'enableAbbreviations' as const, label: 'Abbreviation Tooltips' },
                  { key: 'enableWikilinks' as const, label: 'Obsidian Wikilinks' },
                  { key: 'enableEmoji' as const, label: 'Emoji Shortcodes' },
                  { key: 'enableHtml' as const, label: 'Sanitized HTML Blocks' },
                  { key: 'enableHeadingAnchors' as const, label: 'Heading Anchor Copy Buttons' },
                  { key: 'showFrontmatterPanel' as const, label: 'Show Frontmatter Panel' },
                  { key: 'imageDarkDim' as const, label: 'Dim bright images in dark mode' },
                  { key: 'enableVirtualization' as const, label: 'Windowed virtualization for large docs' },
                ].map((t) => (
                  <label key={t.key} className="flex items-center justify-between gap-2 cursor-pointer">
                    <span style={{ color: 'var(--fm-ui-text)' }}>{t.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config[t.key])}
                      onChange={(e) => onChange({ [t.key]: e.target.checked })}
                      className="fm-checkbox"
                    />
                  </label>
                ))}
              </div>

              <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--fm-ui-border)' }}>
                <h3 className="font-semibold" style={{ color: 'var(--fm-ui-text)' }}>Table & Code Defaults</h3>
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                  <select
                    value={config.tableBorderMode}
                    onChange={(e) => onChange({ tableBorderMode: e.target.value as MarkdownConfig['tableBorderMode'] })}
                    className="fm-select h-8 px-2 rounded border bg-transparent cursor-pointer"
                    style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                  >
                    <option value="horizontal" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Horizontal borders</option>
                    <option value="full" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Full grid</option>
                    <option value="minimal" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Minimal</option>
                    <option value="none" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Borderless</option>
                  </select>
                  <select
                    value={config.tableDensity}
                    onChange={(e) => onChange({ tableDensity: e.target.value as MarkdownConfig['tableDensity'] })}
                    className="fm-select h-8 px-2 rounded border bg-transparent cursor-pointer"
                    style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                  >
                    <option value="compact" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Compact rows</option>
                    <option value="comfortable" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Comfortable</option>
                    <option value="spacious" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Spacious</option>
                  </select>
                </div>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span style={{ color: 'var(--fm-ui-text)' }}>Striped table rows</span>
                  <input type="checkbox" checked={config.tableStriped} onChange={(e) => onChange({ tableStriped: e.target.checked })} className="fm-checkbox" />
                </label>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span style={{ color: 'var(--fm-ui-text)' }}>Sticky table header</span>
                  <input type="checkbox" checked={config.tableStickyHeader} onChange={(e) => onChange({ tableStickyHeader: e.target.checked })} className="fm-checkbox" />
                </label>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span style={{ color: 'var(--fm-ui-text)' }}>Default code line numbers</span>
                  <input type="checkbox" checked={config.codeLineNumbers} onChange={(e) => onChange({ codeLineNumbers: e.target.checked })} className="fm-checkbox" />
                </label>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span style={{ color: 'var(--fm-ui-text)' }}>Default code word wrap</span>
                  <input type="checkbox" checked={config.codeWordWrap} onChange={(e) => onChange({ codeWordWrap: e.target.checked })} className="fm-checkbox" />
                </label>
              </div>
            </div>
          )}

          {tab === 'plugins' && (
            <div className="space-y-3">
              <p style={{ color: 'var(--fm-ui-muted)' }}>Enable or disable built-in engine plugins live.</p>
              {BUILTIN_PLUGINS.map((p) => {
                const enabled = !config.disabledPlugins.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex items-start justify-between gap-3 p-3 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-bg)' }}
                  >
                    <div className="space-y-0.5">
                      <div className="font-medium" style={{ color: 'var(--fm-ui-text)' }}>{p.name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--fm-ui-muted)' }}>{p.description}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => togglePlugin(p.id)}
                      className="mt-0.5 fm-checkbox"
                    />
                  </label>
                );
              })}
            </div>
          )}

          {tab === 'diagnostics' && (
            <div className="space-y-4">
              <label className="block space-y-1">
                <span className="font-semibold" style={{ color: 'var(--fm-ui-text)' }}>Security Sanitization Profile</span>
                <select
                  value={config.securityProfile}
                  onChange={(e) => onChange({ securityProfile: e.target.value as MarkdownConfig['securityProfile'] })}
                  className="fm-select w-full h-8 px-2 rounded border bg-transparent cursor-pointer"
                  style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                >
                  <option value="strict" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Strict (no SVG/style/data attrs)</option>
                  <option value="balanced" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Balanced (recommended)</option>
                  <option value="permissive" className="text-slate-900 bg-white dark:bg-slate-900 dark:text-slate-100">Permissive (still blocks XSS)</option>
                </select>
              </label>

              <div className="text-xs flex items-center gap-3 pb-2 border-b tabular-nums" style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-muted)' }}>
                <span>Errors: {report.errorCount}</span>
                <span>·</span>
                <span>Warnings: {report.warningCount}</span>
                <span>·</span>
                <span>Info: {report.infoCount}</span>
              </div>

              {report.diagnostics.length === 0 ? (
                <div className="flex items-center gap-2 p-3 rounded-lg border text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>No security, accessibility, or heading issues found.</span>
                </div>
              ) : (
                <ul className="space-y-2">
                  {report.diagnostics.map((d, i) => (
                    <li
                      key={i}
                      className="p-2.5 rounded-lg border flex items-start gap-2"
                      style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-bg)' }}
                    >
                      {d.level === 'error' ? (
                        <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium" style={{ color: 'var(--fm-ui-text)' }}>{d.message}</div>
                        <div className="text-[11px] font-mono" style={{ color: 'var(--fm-ui-muted)' }}>
                          {d.category} · {d.code}{d.line ? ` · L${d.line}` : ''}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'css' && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="font-semibold" style={{ color: 'var(--fm-ui-text)' }}>Scoped Custom CSS</span>
                <textarea
                  value={config.customCss}
                  onChange={(e) => onChange({ customCss: e.target.value })}
                  rows={6}
                  placeholder="/* Example: font-variant-ligatures: normal; */"
                  className="w-full p-2.5 rounded border font-mono text-xs bg-transparent outline-none"
                  style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerFileDownload(exportThemeAsCss(config), 'foliomark-theme.css', 'text/css');
                    onNotify('Exported CSS variables');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs cursor-pointer border-[var(--fm-ui-border)]"
                  style={{ color: 'var(--fm-ui-text)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSS Vars
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerFileDownload(JSON.stringify(config, null, 2), 'foliomark-config.json', 'application/json');
                    onNotify('Exported config JSON');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs cursor-pointer border-[var(--fm-ui-border)]"
                  style={{ color: 'var(--fm-ui-text)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Config JSON
                </button>
                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs cursor-pointer border-[var(--fm-ui-border)]" style={{ color: 'var(--fm-ui-text)' }}>
                  <Upload className="w-3.5 h-3.5" />
                  Import JSON
                  <input type="file" accept=".json" className="hidden" onChange={handleImportConfig} />
                </label>
              </div>
              {importError && <p className="text-rose-600 dark:text-rose-400 text-xs">{importError}</p>}

              <button
                type="button"
                onClick={() => onChange(DEFAULT_CONFIG)}
                className="text-xs underline cursor-pointer"
                style={{ color: 'var(--fm-ui-muted)' }}
              >
                Restore factory defaults
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
