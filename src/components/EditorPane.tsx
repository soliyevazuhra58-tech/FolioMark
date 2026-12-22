import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bold,
  Code,
  Heading2,
  Highlighter,
  Italic,
  Link,
  List,
  ListTodo,
  Redo2,
  Search,
  Sigma,
  Table,
  Undo2,
  Upload,
  X,
} from 'lucide-react';

interface EditorPaneProps {
  value: string;
  onChange: (next: string) => void;
  onScrollRatio?: (ratio: number) => void;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  onImportFile?: (name: string, content: string) => void;
  isSplit?: boolean;
}

const SLASH_COMMANDS = [
  { key: 'note', label: 'Callout Note', snippet: '\n> [!NOTE]\n> Helpful context goes here.\n' },
  { key: 'table', label: 'Data Table', snippet: '\n| Column A | Column B | Value |\n| :--- | :---: | ---: |\n| Row 1 | Detail | 100 |\n' },
  { key: 'math', label: 'Display Equation', snippet: '\n$$\n\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}\n$$\n' },
  { key: 'chem', label: 'Chemical Equation', snippet: '\n$$\\ce{2H2 + O2 -> 2H2O}$$\n' },
  { key: 'code', label: 'TypeScript Block', snippet: '\n```ts title="example.ts"\nexport const greet = (name: string) => `Hello, ${name}`;\n```\n' },
  { key: 'mermaid', label: 'Mermaid Flowchart', snippet: '\n```mermaid\nflowchart LR\n  A[Start] --> B[Process] --> C[Done]\n```\n' },
  { key: 'chart', label: 'Bar Chart (SVG)', snippet: '\n```chart\n{\n  "type": "bar",\n  "title": "Sample Metrics",\n  "labels": ["Q1", "Q2", "Q3", "Q4"],\n  "data": [24, 48, 36, 62]\n}\n```\n' },
  { key: 'tabs', label: 'Tabbed Panel', snippet: '\n:::tabs\n@tab First\nPanel one\n@tab Second\nPanel two\n:::\n' },
  { key: 'timeline', label: 'Timeline', snippet: '\n:::timeline\n2026 Q1 | Milestone One | Description\n2026 Q2 | Milestone Two | Description\n:::\n' },
  { key: 'stats', label: 'Stats Strip', snippet: '\n:::stats\n120 | Items | Active\n99% | Coverage | Verified\n:::\n' },
];

export const EditorPane: React.FC<EditorPaneProps> = ({
  value,
  onChange,
  onScrollRatio,
  textareaRef: externalRef,
  onImportFile,
  isSplit = false,
}) => {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const taRef = externalRef ?? internalRef;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [history, setHistory] = useState<string[]>([value]);
  const [histIdx, setHistIdx] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const pushChange = (next: string) => {
    onChange(next);
    const sliced = history.slice(0, histIdx + 1);
    const updated = [...sliced, next].slice(-120);
    setHistory(updated);
    setHistIdx(updated.length - 1);
  };

  const wrapSelection = (before: string, after = before, placeholder = 'text') => {
    const el = taRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || placeholder;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    pushChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertSnippet = (snippet: string, replaceSlash = false) => {
    const el = taRef.current;
    if (!el) {
      pushChange(value + snippet);
      return;
    }
    const start = el.selectionStart;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const shouldReplace = replaceSlash && /^\/[a-z]*$/i.test(value.slice(lineStart, start));
    const from = shouldReplace ? lineStart : start;
    const textToInsert = shouldReplace ? snippet.replace(/^\n/, '') : snippet;
    const next = value.slice(0, from) + textToInsert + value.slice(el.selectionEnd);
    pushChange(next);
    setSlashQuery(null);
    requestAnimationFrame(() => {
      el.focus();
      const caret = from + textToInsert.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const handleUndo = () => {
    if (histIdx > 0) {
      const nextIdx = histIdx - 1;
      setHistIdx(nextIdx);
      onChange(history[nextIdx]);
    }
  };

  const handleRedo = () => {
    if (histIdx < history.length - 1) {
      const nextIdx = histIdx + 1;
      setHistIdx(nextIdx);
      onChange(history[nextIdx]);
    }
  };

  const matchCount = useMemo(() => {
    if (!findQuery) return 0;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return (value.match(new RegExp(escaped, 'gi')) || []).length;
  }, [value, findQuery]);

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    pushChange(value.replace(new RegExp(escaped, 'gi'), () => replaceQuery));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    if (mod && key === 'b') {
      e.preventDefault();
      wrapSelection('**');
    } else if (mod && key === 'i') {
      e.preventDefault();
      wrapSelection('*');
    } else if (mod && key === 'f') {
      e.preventDefault();
      setFindOpen(true);
    } else if (mod && key === 'z' && !e.shiftKey) {
      e.preventDefault();
      handleUndo();
    } else if ((mod && key === 'z' && e.shiftKey) || (mod && key === 'y')) {
      e.preventDefault();
      handleRedo();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      insertSnippet('  ');
    } else if (e.key === 'Escape') {
      if (slashQuery !== null) setSlashQuery(null);
      else if (findOpen) setFindOpen(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    pushChange(next);
    const cursor = e.target.selectionStart;
    const lineStart = next.lastIndexOf('\n', cursor - 1) + 1;
    const beforeCursor = next.slice(lineStart, cursor);
    const m = beforeCursor.match(/^\/([a-z]*)$/);
    setSlashQuery(m ? m[1] : null);
  };

  const filteredSlash = useMemo(() => {
    if (slashQuery === null) return [];
    return SLASH_COMMANDS.filter(
      (c) => c.key.includes(slashQuery.toLowerCase()) || c.label.toLowerCase().includes(slashQuery.toLowerCase()),
    );
  }, [slashQuery]);

  const readDroppedFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (onImportFile) onImportFile(file.name, reader.result);
        else pushChange(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const tools = [
    { icon: <Heading2 className="w-3.5 h-3.5" />, label: 'Heading', onClick: () => insertSnippet('\n## ') },
    { icon: <Bold className="w-3.5 h-3.5" />, label: 'Bold (Ctrl+B)', onClick: () => wrapSelection('**') },
    { icon: <Italic className="w-3.5 h-3.5" />, label: 'Italic (Ctrl+I)', onClick: () => wrapSelection('*') },
    { icon: <Highlighter className="w-3.5 h-3.5" />, label: 'Highlight', onClick: () => wrapSelection('==') },
    { icon: <Code className="w-3.5 h-3.5" />, label: 'Inline Code', onClick: () => wrapSelection('`') },
    { icon: <Link className="w-3.5 h-3.5" />, label: 'Link', onClick: () => wrapSelection('[', '](https://example.com)', 'link text') },
    { icon: <List className="w-3.5 h-3.5" />, label: 'Bullet List', onClick: () => insertSnippet('\n- Item') },
    { icon: <ListTodo className="w-3.5 h-3.5" />, label: 'Task Item', onClick: () => insertSnippet('\n- [ ] Task') },
    { icon: <Sigma className="w-3.5 h-3.5" />, label: 'Math Block', onClick: () => insertSnippet('\n$$\nE = mc^2\n$$\n') },
    { icon: <Table className="w-3.5 h-3.5" />, label: 'Table', onClick: () => insertSnippet('\n| Col A | Col B |\n| :--- | ---: |\n| 1 | 2 |\n') },
    { icon: <AlertCircle className="w-3.5 h-3.5" />, label: 'Callout', onClick: () => insertSnippet('\n> [!NOTE]\n> Callout content.\n') },
  ];

  return (
    <div
      className={`relative flex flex-col h-full min-h-0 min-w-0 ${
        isSplit ? 'border-b lg:border-b-0 lg:border-r' : ''
      } ${dragActive ? 'ring-2 ring-[var(--fm-ui-accent)] ring-inset' : ''}`}
      style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-bg)' }}
      onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) readDroppedFile(file);
      }}
    >
      {/* Formatting bar */}
      <div
        className="flex items-center justify-between gap-1 px-2 py-1.5 border-b"
        style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface)' }}
      >
        <div className="no-scrollbar flex items-center gap-0.5 min-w-0 overflow-x-auto pr-1">
          {tools.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={t.onClick}
              title={t.label}
              aria-label={t.label}
              className="p-1.5 rounded text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] hover:bg-[var(--fm-ui-surface-2)] cursor-pointer transition-colors"
            >
              {t.icon}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 shrink-0 pl-1 border-l" style={{ borderColor: 'var(--fm-ui-border)' }}>
          <button
            type="button"
            onClick={handleUndo}
            disabled={histIdx === 0}
            title="Undo"
            aria-label="Undo"
            className="p-1.5 rounded text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] disabled:opacity-30 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={histIdx >= history.length - 1}
            title="Redo"
            aria-label="Redo"
            className="p-1.5 rounded text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] disabled:opacity-30 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFindOpen((v) => !v)}
            title="Find & Replace (Ctrl+F)"
            aria-label="Find and replace"
            className={`p-1.5 rounded cursor-pointer ${findOpen ? 'text-[var(--fm-ui-accent)]' : 'text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)]'}`}
          >
            <Search className="w-3.5 h-3.5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) readDroppedFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import local .md file"
            aria-label="Import Markdown file"
            className="p-1.5 rounded text-[var(--fm-ui-muted)] hover:text-[var(--fm-ui-text)] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Find & Replace Drawer */}
      {findOpen && (
        <div
          className="flex flex-wrap items-center gap-2 px-3 py-2 border-b text-xs"
          style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface-2)' }}
        >
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Find..."
            className="h-7 px-2 rounded border bg-[var(--fm-ui-surface)] text-[var(--fm-ui-text)] outline-none min-w-[120px] flex-1"
            style={{ borderColor: 'var(--fm-ui-border)' }}
            autoFocus
          />
          <input
            type="text"
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            placeholder="Replace with..."
            className="h-7 px-2 rounded border bg-[var(--fm-ui-surface)] text-[var(--fm-ui-text)] outline-none min-w-[120px] flex-1"
            style={{ borderColor: 'var(--fm-ui-border)' }}
          />
          <span className="tabular-nums text-[var(--fm-ui-muted)] shrink-0">{matchCount} matches</span>
          <button
            type="button"
            onClick={handleReplaceAll}
            className="px-2.5 py-1 rounded border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--fm-ui-border)', backgroundColor: 'var(--fm-ui-surface)', color: 'var(--fm-ui-text)' }}
          >
            Replace all
          </button>
          <button type="button" onClick={() => setFindOpen(false)} aria-label="Close find bar" className="p-1 cursor-pointer text-[var(--fm-ui-muted)]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Textarea */}
      <div className="relative flex-1 min-h-0">
        <textarea
          ref={taRef}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = el.scrollHeight - el.clientHeight;
            if (max > 0 && onScrollRatio) onScrollRatio(el.scrollTop / max);
          }}
          spellCheck={false}
          aria-label="Markdown source editor"
          placeholder="Start writing Markdown... Type / on a new line for quick blocks or drop a .md file."
          className="fm-scroll w-full h-full p-3.5 sm:p-5 lg:p-6 font-mono-code text-[13px] sm:text-[13.5px] leading-6 bg-transparent outline-none resize-none"
          style={{ color: 'var(--fm-ui-text)' }}
        />

        {/* Slash command helper popover */}
        {slashQuery !== null && filteredSlash.length > 0 && (
          <div
            className="absolute bottom-3 left-3 right-3 sm:right-auto sm:bottom-4 sm:left-5 sm:w-64 z-20 rounded-lg border shadow-lg overflow-hidden"
            style={{ backgroundColor: 'var(--fm-ui-surface)', borderColor: 'var(--fm-ui-border)' }}
          >
            <div className="px-3 py-1.5 text-[11px] font-medium border-b" style={{ borderColor: 'var(--fm-ui-border)', color: 'var(--fm-ui-muted)' }}>
              Insert block (type to filter)
            </div>
            <div className="max-h-56 overflow-y-auto py-1">
              {filteredSlash.map((cmd) => (
                <button
                  key={cmd.key}
                  type="button"
                  onClick={() => insertSnippet(cmd.snippet, true)}
                  className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-[var(--fm-ui-surface-2)] cursor-pointer"
                  style={{ color: 'var(--fm-ui-text)' }}
                >
                  <span className="font-medium">{cmd.label}</span>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--fm-ui-muted)' }}>/{cmd.key}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {dragActive && (
          <div className="pointer-events-none absolute inset-0 bg-[var(--fm-ui-accent)]/10 flex items-center justify-center">
            <div className="px-5 py-3 rounded-lg border text-sm font-medium bg-[var(--fm-ui-surface)]" style={{ borderColor: 'var(--fm-ui-accent)', color: 'var(--fm-ui-accent)' }}>
              Drop Markdown file to import
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
