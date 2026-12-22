import katex from 'katex';
import 'katex/contrib/mhchem';

export interface MathRenderResult {
  html: string;
  ok: boolean;
  error?: string;
  label?: string;
}

export function extractEquationLabel(tex: string): { cleanTex: string; label?: string } {
  const match = tex.match(/\\label\{([^}]+)\}/);
  if (!match) return { cleanTex: tex };
  return {
    cleanTex: tex.replace(/\\label\{[^}]+\}/g, '').trim(),
    label: match[1].trim(),
  };
}

const MATH_CACHE = new Map<string, MathRenderResult>();
const MAX_MATH_CACHE = 240;

export function renderMath(
  tex: string,
  displayMode: boolean,
  macros?: Record<string, string>,
): MathRenderResult {
  const macroKey = macros && Object.keys(macros).length > 0 ? JSON.stringify(macros) : '';
  const cacheKey = `${displayMode ? 'D' : 'I'}|${macroKey}|${tex}`;
  const cached = MATH_CACHE.get(cacheKey);
  if (cached) {
    MATH_CACHE.delete(cacheKey);
    MATH_CACHE.set(cacheKey, cached);
    return cached;
  }

  const { cleanTex, label } = extractEquationLabel(tex);
  let result: MathRenderResult;
  try {
    const html = katex.renderToString(cleanTex, {
      displayMode,
      throwOnError: true,
      trust: false, // Security: disallow \href{javascript:...} or arbitrary HTML trust
      strict: 'ignore',
      output: 'htmlAndMathml',
      macros: macros ? { ...macros } : undefined,
      maxSize: 50,
      maxExpand: 500,
    });
    result = { html, ok: true, label };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid LaTeX expression';
    // Fallback render without throwing so users see exact problematic token
    let fallbackHtml = '';
    try {
      fallbackHtml = katex.renderToString(cleanTex, {
        displayMode,
        throwOnError: false,
        trust: false,
        strict: 'ignore',
        macros: macros ? { ...macros } : undefined,
      });
    } catch {
      fallbackHtml = '';
    }
    result = {
      html: fallbackHtml,
      ok: false,
      error: message,
      label,
    };
  }

  if (MATH_CACHE.size >= MAX_MATH_CACHE) {
    const oldest = MATH_CACHE.keys().next().value;
    if (oldest) MATH_CACHE.delete(oldest);
  }
  MATH_CACHE.set(cacheKey, result);
  return result;
}

export const MATH_SUPPORTED_FEATURES = [
  'Inline math ($...$ and \\(...\\))',
  'Display math ($$...$$ and \\[...\\])',
  'Fractions, binomials, continued fractions',
  'Matrices (pmatrix, bmatrix, vmatrix, Bmatrix, Vmatrix)',
  'Determinants and augmented systems',
  'Integrals (definite, indefinite, multiple, contour)',
  'Derivatives and partial differential operators',
  'Limits, summations, and products',
  'Vectors, unit hats, tensors, and accents',
  'Greek symbols and blackboard bold sets',
  'Chemical equations via mhchem (\\ce{...})',
  'Physics bra-ket notation and quantum operators',
  'Aligned, gather, cases, and multline environments',
  'Automatic equation numbering & \\label / \\ref cross-refs',
  'Custom LaTeX macro expansion dictionary',
];
