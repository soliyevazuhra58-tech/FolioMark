import React, { useEffect } from 'react';
import { Copy, Download, Printer, X } from 'lucide-react';
import {
  buildStandaloneHtml,
  copyRichHtmlToClipboard,
  copyTextToClipboard,
  triggerFileDownload,
} from '../engine/exporter';
import { exportThemeAsCss } from '../engine/themes';
import { defaultRenderer } from '../engine/renderer';
import type { MarkdownConfig, ParsedDocument } from '../engine/types';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  rawMarkdown: string;
  parsedDoc: ParsedDocument;
  config: MarkdownConfig;
  onNotify: (msg: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  title,
  rawMarkdown,
  parsedDoc,
  config,
  onNotify,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'document';

  const items = [
    {
      label: 'Standalone HTML',
      desc: 'Self-contained webpage with active theme CSS & KaTeX styles.',
      action: () => {
        triggerFileDownload(buildStandaloneHtml(parsedDoc, config, title), `${slug}.html`, 'text/html;charset=utf-8');
        onNotify('Downloaded standalone HTML');
      },
    },
    {
      label: 'Normalized Markdown',
      desc: 'Canonical serialized .md file from the parsed AST.',
      action: () => {
        triggerFileDownload(defaultRenderer.serializer.toMarkdown(parsedDoc), `${slug}.md`, 'text/markdown;charset=utf-8');
        onNotify('Downloaded normalized Markdown');
      },
    },
    {
      label: 'Plain Text',
      desc: 'Syntax-free readable text extract.',
      action: () => {
        triggerFileDownload(defaultRenderer.serializer.toPlainText(parsedDoc), `${slug}.txt`, 'text/plain;charset=utf-8');
        onNotify('Downloaded plain text');
      },
    },
    {
      label: 'JSON AST',
      desc: 'Full typed syntax tree, frontmatter, TOC, and diagnostics.',
      action: () => {
        triggerFileDownload(defaultRenderer.serializer.toJson(parsedDoc), `${slug}-ast.json`, 'application/json');
        onNotify('Downloaded JSON AST');
      },
    },
    {
      label: 'Theme CSS Variables',
      desc: 'Active :root variables stylesheet.',
      action: () => {
        triggerFileDownload(exportThemeAsCss(config), `${slug}-theme.css`, 'text/css');
        onNotify('Downloaded theme CSS');
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Export document"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-xl border shadow-xl overflow-hidden"
        style={{ backgroundColor: 'var(--fm-ui-surface)', borderColor: 'var(--fm-ui-border)' }}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b flex items-center justify-between gap-2 shrink-0" style={{ borderColor: 'var(--fm-ui-border)' }}>
          <h2 className="text-sm font-semibold truncate" style={{ color: 'var(--fm-ui-text)' }}>Export “{title}”</h2>
          <button type="button" onClick={onClose} aria-label="Close export modal" className="p-1 text-[var(--fm-ui-muted)] shrink-0 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="fm-scroll p-3 sm:p-4 space-y-2 overflow-y-auto">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              onClick={it.action}
              className="w-full p-3 rounded-lg border flex items-center justify-between gap-3 text-left hover:border-[var(--fm-ui-accent)] transition-colors cursor-pointer"
              style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-bg)' }}
            >
              <div>
                <div className="text-sm font-medium" style={{ color: 'var(--fm-ui-text)' }}>{it.label}</div>
                <div className="text-xs" style={{ color: 'var(--fm-ui-muted)' }}>{it.desc}</div>
              </div>
              <Download className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-ui-accent)' }} />
            </button>
          ))}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            <button
              type="button"
              onClick={async () => {
                const html = defaultRenderer.serializer.toHtml(parsedDoc, config);
                const plain = defaultRenderer.serializer.toPlainText(parsedDoc);
                await copyRichHtmlToClipboard(html, plain);
                onNotify('Copied rich text HTML');
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
            >
              <Copy className="w-3.5 h-3.5" />
              Rich Text
            </button>
            <button
              type="button"
              onClick={async () => {
                await copyTextToClipboard(rawMarkdown);
                onNotify('Copied Markdown');
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
            >
              <Copy className="w-3.5 h-3.5" />
              Markdown
            </button>
            <button
              type="button"
              onClick={async () => {
                await copyTextToClipboard(defaultRenderer.serializer.toTocMarkdown(parsedDoc.toc));
                onNotify('Copied TOC Markdown');
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
            >
              <Copy className="w-3.5 h-3.5" />
              Copy TOC
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                setTimeout(() => window.print(), 100);
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-text)' }}
            >
              <Printer className="w-3.5 h-3.5" />
              Print/PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
