import type { LanguageCode } from './types';

export interface LocaleStrings {
  code: LanguageCode;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  toc: string;
  copy: string;
  copied: string;
  download: string;
  search: string;
  searchPlaceholder: string;
  noResults: string;
  exportCsv: string;
  exportJson: string;
  exportSvg: string;
  expandAll: string;
  collapseAll: string;
  words: string;
  chars: string;
  minRead: string;
  references: string;
  footnotes: string;
  alerts: Record<string, string>;
  backToRef: string;
  runCode: string;
  editCode: string;
  wrapLines: string;
  lineNumbers: string;
  frontmatter: string;
  blockedContent: string;
}

export const LOCALES: Record<LanguageCode, LocaleStrings> = {
  en: {
    code: 'en', nativeName: 'English', dir: 'ltr',
    toc: 'Table of Contents', copy: 'Copy', copied: 'Copied', download: 'Download',
    search: 'Search', searchPlaceholder: 'Filter rows or search...', noResults: 'No matching entries found.',
    exportCsv: 'CSV', exportJson: 'JSON', exportSvg: 'SVG',
    expandAll: 'Expand', collapseAll: 'Collapse',
    words: 'words', chars: 'chars', minRead: 'min read',
    references: 'References', footnotes: 'Footnotes', backToRef: 'Back to reference',
    runCode: 'Run', editCode: 'Edit', wrapLines: 'Wrap', lineNumbers: 'Lines',
    frontmatter: 'Document Metadata', blockedContent: 'Embed blocked by security policy',
    alerts: {
      note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution',
      info: 'Info', success: 'Success', error: 'Error', danger: 'Danger',
      question: 'Question', example: 'Example', quote: 'Quote', bug: 'Bug', abstract: 'Abstract',
    },
  },
  uz: {
    code: 'uz', nativeName: "O'zbekcha", dir: 'ltr',
    toc: 'Mundarija', copy: 'Nusxalash', copied: 'Nusxalandi', download: 'Yuklab olish',
    search: 'Qidiruv', searchPlaceholder: 'Qatorlarni qidirish...', noResults: 'Mos natija topilmadi.',
    exportCsv: 'CSV', exportJson: 'JSON', exportSvg: 'SVG',
    expandAll: 'Ochish', collapseAll: 'Yopish',
    words: "so'z", chars: 'belgi', minRead: 'daq o‘qish',
    references: 'Manbalar', footnotes: 'Izohlar', backToRef: 'Havolaga qaytish',
    runCode: 'Ishga tushirish', editCode: 'Tahrirlash', wrapLines: "Qator bo'lish", lineNumbers: 'Raqamlar',
    frontmatter: 'Hujjat maʼlumotlari', blockedContent: 'Xavfsizlik siyosati tufayli bloklandi',
    alerts: {
      note: 'Eslatma', tip: 'Maslahat', important: 'Muhim', warning: 'Ogohlantirish', caution: 'Diqqat',
      info: "Ma'lumot", success: 'Muvaffaqiyat', error: 'Xato', danger: 'Xavf',
      question: 'Savol', example: 'Misol', quote: 'Iqtibos', bug: 'Nuqson', abstract: 'Qisqacha',
    },
  },
  ru: {
    code: 'ru', nativeName: 'Русский', dir: 'ltr',
    toc: 'Содержание', copy: 'Копировать', copied: 'Скопировано', download: 'Скачать',
    search: 'Поиск', searchPlaceholder: 'Фильтр строк...', noResults: 'Ничего не найдено.',
    exportCsv: 'CSV', exportJson: 'JSON', exportSvg: 'SVG',
    expandAll: 'Развернуть', collapseAll: 'Свернуть',
    words: 'слов', chars: 'симв.', minRead: 'мин чтения',
    references: 'Литература', footnotes: 'Примечания', backToRef: 'Назад к ссылке',
    runCode: 'Запуск', editCode: 'Изменить', wrapLines: 'Перенос', lineNumbers: 'Номера',
    frontmatter: 'Метаданные документа', blockedContent: 'Встраивание заблокировано политикой безопасности',
    alerts: {
      note: 'Примечание', tip: 'Совет', important: 'Важно', warning: 'Предупреждение', caution: 'Осторожно',
      info: 'Инфо', success: 'Готово', error: 'Ошибка', danger: 'Опасность',
      question: 'Вопрос', example: 'Пример', quote: 'Цитата', bug: 'Ошибка кода', abstract: 'Аннотация',
    },
  },
  tr: {
    code: 'tr', nativeName: 'Türkçe', dir: 'ltr',
    toc: 'İçindekiler', copy: 'Kopyala', copied: 'Kopyalandı', download: 'İndir',
    search: 'Ara', searchPlaceholder: 'Satırları filtrele...', noResults: 'Eşleşen sonuç yok.',
    exportCsv: 'CSV', exportJson: 'JSON', exportSvg: 'SVG',
    expandAll: 'Genişlet', collapseAll: 'Daralt',
    words: 'kelime', chars: 'karakter', minRead: 'dk okuma',
    references: 'Kaynakça', footnotes: 'Dipnotlar', backToRef: 'Kaynağa dön',
    runCode: 'Çalıştır', editCode: 'Düzenle', wrapLines: 'Satır kaydır', lineNumbers: 'Satırlar',
    frontmatter: 'Belge Üstverisi', blockedContent: 'Güvenlik ilkesi nedeniyle engellendi',
    alerts: {
      note: 'Not', tip: 'İpucu', important: 'Önemli', warning: 'Uyarı', caution: 'Dikkat',
      info: 'Bilgi', success: 'Başarılı', error: 'Hata', danger: 'Tehlike',
      question: 'Soru', example: 'Örnek', quote: 'Alıntı', bug: 'Hata Kaydı', abstract: 'Özet',
    },
  },
  ar: {
    code: 'ar', nativeName: 'العربية', dir: 'rtl',
    toc: 'فهرس المحتويات', copy: 'نسخ', copied: 'تم النسخ', download: 'تنزيل',
    search: 'بحث', searchPlaceholder: 'تصفية الصفوف...', noResults: 'لا توجد نتائج مطابقة.',
    exportCsv: 'CSV', exportJson: 'JSON', exportSvg: 'SVG',
    expandAll: 'توسيع', collapseAll: 'طي',
    words: 'كلمة', chars: 'حرف', minRead: 'دقيقة قراءة',
    references: 'المراجع', footnotes: 'الحواشي', backToRef: 'العودة إلى المرجع',
    runCode: 'تشغيل', editCode: 'تحرير', wrapLines: 'التفاف', lineNumbers: 'الأسطر',
    frontmatter: 'بيانات المستند', blockedContent: 'تم حظر التضمين بسبب سياسة الأمان',
    alerts: {
      note: 'ملاحظة', tip: 'تلميح', important: 'مهم', warning: 'تحذير', caution: 'تنبيه',
      info: 'معلومات', success: 'نجاح', error: 'خطأ', danger: 'خطر',
      question: 'سؤال', example: 'مثال', quote: 'اقتباس', bug: 'خلل', abstract: 'ملخص',
    },
  },
  zh: {
    code: 'zh', nativeName: '中文', dir: 'ltr',
    toc: '目录', copy: '复制', copied: '已复制', download: '下载',
    search: '搜索', searchPlaceholder: '筛选表格行...', noResults: '未找到匹配项。',
    exportCsv: 'CSV', exportJson: 'JSON', exportSvg: 'SVG',
    expandAll: '展开', collapseAll: '折叠',
    words: '词', chars: '字符', minRead: '分钟阅读',
    references: '参考文献', footnotes: '脚注', backToRef: '返回引用',
    runCode: '运行', editCode: '编辑', wrapLines: '换行', lineNumbers: '行号',
    frontmatter: '文档元数据', blockedContent: '出于安全策略已阻止嵌入内容',
    alerts: {
      note: '说明', tip: '提示', important: '重要', warning: '警告', caution: '注意',
      info: '信息', success: '成功', error: '错误', danger: '危险',
      question: '问题', example: '示例', quote: '引用', bug: '缺陷', abstract: '摘要',
    },
  },
  ja: {
    code: 'ja', nativeName: '日本語', dir: 'ltr',
    toc: '目次', copy: 'コピー', copied: 'コピー済み', download: 'ダウンロード',
    search: '検索', searchPlaceholder: '行を検索...', noResults: '一致する項目がありません。',
    exportCsv: 'CSV', exportJson: 'JSON', exportSvg: 'SVG',
    expandAll: '展開', collapseAll: '折りたたみ',
    words: '語', chars: '文字', minRead: '分で読めます',
    references: '参考文献', footnotes: '脚注', backToRef: '参照に戻る',
    runCode: '実行', editCode: '編集', wrapLines: '折り返し', lineNumbers: '行番号',
    frontmatter: 'ドキュメント情報', blockedContent: 'セキュリティポリシーによりブロックされました',
    alerts: {
      note: 'ノート', tip: 'ヒント', important: '重要', warning: '警告', caution: '注意',
      info: '情報', success: '成功', error: 'エラー', danger: '危険',
      question: '質問', example: '例', quote: '引用', bug: 'バグ', abstract: '概要',
    },
  },
  ko: {
    code: 'ko', nativeName: '한국어', dir: 'ltr',
    toc: '목차', copy: '복사', copied: '복사됨', download: '다운로드',
    search: '검색', searchPlaceholder: '행 필터링...', noResults: '일치하는 항목이 없습니다.',
    exportCsv: 'CSV', exportJson: 'JSON', exportSvg: 'SVG',
    expandAll: '펼치기', collapseAll: '접기',
    words: '단어', chars: '자', minRead: '분 읽기',
    references: '참고문헌', footnotes: '각주', backToRef: '참조로 돌아가기',
    runCode: '실행', editCode: '편집', wrapLines: '줄바꿈', lineNumbers: '줄 번호',
    frontmatter: '문서 메타데이터', blockedContent: '보안 정책에 의해 임베드가 차단되었습니다',
    alerts: {
      note: '참고', tip: '팁', important: '중요', warning: '경고', caution: '주의',
      info: '정보', success: '성공', error: '오류', danger: '위험',
      question: '질문', example: '예제', quote: '인용', bug: '버그', abstract: '요약',
    },
  },
};

export const LANGUAGE_LIST: LocaleStrings[] = Object.values(LOCALES);

export function getLocale(code: LanguageCode): LocaleStrings {
  return LOCALES[code] ?? LOCALES.en;
}

const RTL_CHAR_REGEX = /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;
const STRONG_LTR_REGEX = /[A-Za-z\u00C0-\u024F\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/;

export function detectTextDirection(text: string): 'ltr' | 'rtl' {
  for (const ch of text) {
    if (RTL_CHAR_REGEX.test(ch)) return 'rtl';
    if (STRONG_LTR_REGEX.test(ch)) return 'ltr';
  }
  return 'ltr';
}

export function normalizeUnicode(text: string): string {
  return typeof text.normalize === 'function' ? text.normalize('NFC') : text;
}

/**
 * Normalizes common ASCII/backtick apostrophes used in Uzbek Latin orthography (o', g')
 * into standard typographic modifier turned comma (ʻ) when requested.
 */
export function normalizeUzbekApostrophes(text: string): string {
  return text.replace(/([OoGg])['`’]/g, '$1ʻ');
}

export function formatLocalizedNumber(value: number, lang: LanguageCode): string {
  try {
    return new Intl.NumberFormat(lang).format(value);
  } catch {
    return String(value);
  }
}

export function formatLocalizedDate(timestamp: number, lang: LanguageCode): string {
  try {
    return new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'short', day: 'numeric' }).format(
      new Date(timestamp),
    );
  } catch {
    return new Date(timestamp).toLocaleDateString();
  }
}

export function countWordsMultilingual(text: string): number {
  const cleaned = text.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`~[\]()]/g, ' ');
  const cjk = (cleaned.match(/[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/g) || []).length;
  const nonCjk = cleaned.replace(/[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/g, ' ').trim();
  const spaceWords = nonCjk ? nonCjk.split(/\s+/).filter(Boolean).length : 0;
  return spaceWords + Math.round(cjk * 0.55);
}
