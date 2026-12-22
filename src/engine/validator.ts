import { auditMarkdownSecurity, isBlockedUrl, sanitizeUrl } from './security';
import { MarkdownConfigSchema } from './themes';
import type { Diagnostic, ParsedDocument } from './types';

export interface ValidationReport {
  valid: boolean;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  diagnostics: Diagnostic[];
}

export class MarkdownValidator {
  validate(doc: ParsedDocument, rawMarkdown?: string): ValidationReport {
    const diagnostics: Diagnostic[] = [...doc.diagnostics];

    // 1. Heading hierarchy check (no skipped levels like H1 -> H3)
    let prevLevel = 0;
    for (const h of doc.toc) {
      if (prevLevel > 0 && h.level > prevLevel + 1) {
        diagnostics.push({
          level: 'warning',
          code: 'A11Y_HEADING_SKIP',
          message: `Heading "${h.text}" skips from H${prevLevel} to H${h.level}.`,
          line: h.line,
          category: 'accessibility',
        });
      }
      prevLevel = h.level;
    }

    // 2. Duplicate heading text check
    const seenHeadings = new Set<string>();
    for (const h of doc.toc) {
      const key = h.text.toLowerCase();
      if (seenHeadings.has(key)) {
        diagnostics.push({
          level: 'info',
          code: 'DUPLICATE_HEADING',
          message: `Duplicate heading "${h.text}" found — anchor ID was auto-suffixed.`,
          line: h.line,
          category: 'syntax',
        });
      }
      seenHeadings.add(key);
    }

    // 3. Broken footnote references, undefined equation references, and unsafe links across ALL nested blocks
    const definedFns = new Set(doc.footnotes.map((f) => f.id));
    const definedEqs = new Set(doc.equations.map((e) => e.label));
    const walkInlines = (nodes: typeof doc.blocks[number]['children'], line?: number) => {
      if (!nodes) return;
      for (const n of nodes) {
        if (n.type === 'footnoteRef' && n.target && !definedFns.has(n.target)) {
          diagnostics.push({
            level: 'warning',
            code: 'MISSING_FOOTNOTE_DEF',
            message: `Footnote reference [^${n.target}] has no matching definition.`,
            line,
            category: 'links',
          });
        }
        if (n.type === 'eqRef' && n.target && !definedEqs.has(n.target)) {
          diagnostics.push({
            level: 'warning',
            code: 'UNDEFINED_EQ_REF',
            message: `Equation reference \\eqref{${n.target}} has no matching \\label{${n.target}}.`,
            line,
            category: 'links',
          });
        }
        if (n.type === 'link' && n.href) {
          const safe = sanitizeUrl(n.href);
          if (isBlockedUrl(safe)) {
            diagnostics.push({
              level: 'info',
              code: 'UNSAFE_LINK_BLOCKED',
              message: `Blocked unsafe link target "${n.href}".`,
              line,
              category: 'security',
            });
          }
        }
        if (n.type === 'button' && n.href) {
          const safe = sanitizeUrl(n.href);
          if (isBlockedUrl(safe)) {
            diagnostics.push({
              level: 'info',
              code: 'UNSAFE_LINK_BLOCKED',
              message: `Blocked unsafe button link target "${n.href}".`,
              line,
              category: 'security',
            });
          }
        }
        if (n.children) walkInlines(n.children, line);
      }
    };
    const walkBlocks = (list?: typeof doc.blocks) => {
      if (!list) return;
      for (const b of list) {
        walkInlines(b.children, b.sourceLine);
        walkBlocks(b.blocks);
        if (b.items) b.items.forEach((it) => walkBlocks(it.children));
        if (b.tableData) {
          b.tableData.headers.forEach((c) => walkInlines(c.children, b.sourceLine));
          b.tableData.rows.forEach((r) => r.forEach((c) => walkInlines(c.children, b.sourceLine)));
          b.tableData.footer?.forEach((c) => walkInlines(c.children, b.sourceLine));
        }
        if (b.definitions) {
          b.definitions.forEach((d) => {
            walkInlines(d.term, b.sourceLine);
            d.descriptions.forEach((desc) => walkInlines(desc, b.sourceLine));
          });
        }
      }
    };
    walkBlocks(doc.blocks);

    // 4. Security scan on raw markdown only if parser did not already attach security diagnostics
    const hasSecurityDiagnostics = diagnostics.some((d) => d.category === 'security');
    if (rawMarkdown && !hasSecurityDiagnostics) {
      for (const finding of auditMarkdownSecurity(rawMarkdown)) {
        if (!diagnostics.some((d) => d.code === finding.rule)) {
          diagnostics.push({
            level: finding.severity,
            code: finding.rule,
            message: finding.message,
            category: 'security',
          });
        }
      }
    }

    // 5. Large document advisory
    if (doc.blocks.length > 400) {
      diagnostics.push({
        level: 'info',
        code: 'LARGE_DOCUMENT',
        message: `Document has ${doc.blocks.length} blocks. Windowed virtualization is active for smooth scrolling.`,
        category: 'performance',
      });
    }

    const errorCount = diagnostics.filter((d) => d.level === 'error').length;
    const warningCount = diagnostics.filter((d) => d.level === 'warning').length;
    const infoCount = diagnostics.filter((d) => d.level === 'info').length;

    return {
      valid: errorCount === 0,
      errorCount,
      warningCount,
      infoCount,
      diagnostics,
    };
  }

  validateConfig(config: unknown): { valid: boolean; errors: string[] } {
    const res = MarkdownConfigSchema.safeParse(config);
    if (res.success) return { valid: true, errors: [] };
    return {
      valid: false,
      errors: res.error.issues.map((i) => `${i.path.join('.') || 'config'}: ${i.message}`),
    };
  }
}
