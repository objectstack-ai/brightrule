/**
 * The derived numbers of a policy body (制度正文) or attachment (制度附件) —
 * character count, token estimate, article index — computed one way, here, so
 * the seed and the import script (tools/redact → import, brightrule#11 / #13)
 * agree.
 *
 * The import script is Python; it mirrors these definitions rather than
 * importing them. Keep the two in step:
 *
 * - **Characters** are Unicode code points (`Array.from(s).length` here,
 *   `len(s)` in Python), counted over `body_md` exactly as stored,
 *   Markdown syntax and line breaks included.
 * - **Tokens** are an ESTIMATE, not a tokenizer's count: characters divided by
 *   {@link CHARS_PER_TOKEN}, rounded up. Mostly-Chinese policy text runs at
 *   roughly 1.5 characters per token on current model tokenizers; the number
 *   is for sizing (will a body fit a prompt?), never for billing.
 * - **Article offsets** are `[start, end)` in code points into
 *   `body_md`: `start` at the article's `**第X条**` marker, `end` where
 *   the next article (or the text) begins, trailing blank lines excluded.
 */

/** Characters per token assumed for mostly-Chinese text (an estimate). */
export const CHARS_PER_TOKEN = 1.5;

/** Length of `text` in Unicode code points. */
export function countChars(text: string): number {
  return Array.from(text).length;
}

/** Estimated token count of `text`: ⌈characters / CHARS_PER_TOKEN⌉; 0 for no text. */
export function estimateTokens(text: string): number {
  return Math.ceil(countChars(text) / CHARS_PER_TOKEN);
}

/** One `article_index` entry: the article number, its chapter (null when the text has none), its span. */
export interface ArticleIndexEntry {
  article: string;
  chapter: string | null;
  redacted: [number, number];
}

/** One article of a synthetic body: its number (第五条), heading, text and, in a long policy, its chapter. */
export interface BodyArticle {
  no: string;
  title: string;
  text: string;
  chapter?: string;
}

/**
 * Assemble a body as Markdown — a `#` heading with the policy name, a `##`
 * heading where a chapter starts, then each article as `**第X条** 标题` and its
 * text — and index each article's span in what was assembled.
 */
export function assembleBody(heading: string, articles: BodyArticle[]): {
  markdown: string;
  articleIndex: ArticleIndexEntry[];
} {
  let markdown = `# ${heading}\n\n`;
  const articleIndex: ArticleIndexEntry[] = [];
  let chapter: string | undefined;
  for (const a of articles) {
    if (a.chapter && a.chapter !== chapter) markdown += `## ${a.chapter}\n\n`;
    chapter = a.chapter;
    const start = countChars(markdown);
    markdown += `**${a.no}** ${a.title}\n\n${a.text}`;
    articleIndex.push({ article: a.no, chapter: a.chapter ?? null, redacted: [start, countChars(markdown)] });
    markdown += '\n\n';
  }
  return { markdown: markdown.replace(/\n+$/, '\n'), articleIndex };
}

const ZH_DIGIT = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 1 → 一, 10 → 十, 12 → 十二, 20 → 二十, 35 → 三十五 (up to 99). */
export function zhNumber(n: number): string {
  if (n < 10) return ZH_DIGIT[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `${tens === 1 ? '' : ZH_DIGIT[tens]}十${ones ? ZH_DIGIT[ones] : ''}`;
}

/**
 * Read a synthetic policy written as text: `## ` opens a chapter, `@id 标题`
 * opens an article (the id is optional), any other line is a paragraph of the
 * article, and table rows stay together. Articles are numbered in order.
 */
export function parseArticles(text: string): Array<BodyArticle & { id?: string }> {
  const out: Array<BodyArticle & { id?: string }> = [];
  let chapter: string | undefined;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      chapter = line.slice(3);
      continue;
    }
    const head = line.match(/^@([a-z0-9-]*)\s+(.+)$/);
    if (head) {
      out.push({ no: `第${zhNumber(out.length + 1)}条`, title: head[2], text: '', ...(head[1] ? { id: head[1] } : {}), ...(chapter ? { chapter } : {}) });
      continue;
    }
    const article = out.at(-1);
    if (!article) throw new Error(`text before the first article: ${line}`);
    const previousIsRow = article.text.slice(article.text.lastIndexOf('\n') + 1).startsWith('|');
    article.text += `${article.text ? (line.startsWith('|') && previousIsRow ? '\n' : '\n\n') : ''}${line}`;
  }
  return out;
}

/** The derived numbers stored beside a body's or attachment's text (all zero, has_text false, for none). */
export function textStats(text: string | undefined): { has_text: boolean; text_chars: number; text_tokens: number } {
  if (!text) return { has_text: false, text_chars: 0, text_tokens: 0 };
  return { has_text: true, text_chars: countChars(text), text_tokens: estimateTokens(text) };
}
