// Spelling and grammar check for the admin's chat replies.
//
// Uses LanguageTool's free public API straight from the admin's browser (its
// free limit is counted per IP address, about 20 checks a minute). Emails, links
// and phone numbers are masked before the text leaves the page. LanguageTool
// does not know Georgian, so Georgian drafts are never sent.

const API = 'https://api.languagetool.org/v2/check';
export const MAX_CHECKED = 5000;

// names the checker would flag every time
const KNOWN = ['mtani', 'gudauri', 'bakuriani', 'svaneti', 'mestia', 'ushguli', 'tetnuldi', 'bakhmaro',
  'kobi', 'kudebi', 'sadzele', 'chrdili', 'pirveli', 'didveli', 'kokhta', 'mitarbi', 'tbilisi', 'kutaisi', 'lari', 'gel'];
const IGNORE_KEY = 'mtani-writing-ignore';

const PRIVATE = /(https?:\/\/\S+|www\.\S+|[^\s@]+@[^\s@]+\.[^\s@]+|\+?\d[\d\s().-]{6,}\d)/g;

/** True when there is something the checker can read (not mostly Georgian). */
export function canCheck(text) {
  if (text.trim().length < 3 || text.length > MAX_CHECKED) return false;
  const letters = text.match(/\p{L}/gu) ?? [];
  const georgian = text.match(/[\u10A0-\u10FF\u1C90-\u1CBF]/g) ?? [];
  return letters.length > 0 && georgian.length / letters.length < 0.3;
}

/** The draft as LanguageTool annotations: private parts become same-length filler, so offsets still line up. */
export function annotate(text) {
  const annotation = [];
  let at = 0;
  for (const m of text.matchAll(PRIVATE)) {
    if (m.index > at) annotation.push({ text: text.slice(at, m.index) });
    annotation.push({ markup: 'x'.repeat(m[0].length), interpretAs: 'this' });
    at = m.index + m[0].length;
  }
  if (at < text.length) annotation.push({ text: text.slice(at) });
  return { annotation };
}

export function ignoredWords() {
  try { return new Set([...KNOWN, ...JSON.parse(localStorage.getItem(IGNORE_KEY) ?? '[]')]); } catch { return new Set(KNOWN); }
}

export function ignoreWord(word) {
  try {
    const own = JSON.parse(localStorage.getItem(IGNORE_KEY) ?? '[]');
    localStorage.setItem(IGNORE_KEY, JSON.stringify([...new Set([...own, word.toLowerCase()])].slice(-300)));
  } catch { /* storage blocked: ignored until the page reloads */ }
}

/** Keeps only the useful findings, in order, never overlapping. */
export function toIssues(matches, text, ignored) {
  const issues = [];
  let end = 0;
  for (const m of [...(matches ?? [])].sort((a, b) => a.offset - b.offset)) {
    const word = text.slice(m.offset, m.offset + m.length);
    if (!word.trim() || m.offset < end || m.rule?.category?.id === 'TYPOGRAPHY') continue;
    if (ignored.has(word.toLowerCase())) continue;
    issues.push({
      start: m.offset,
      end: m.offset + m.length,
      word,
      kind: m.rule?.issueType === 'misspelling' ? 'spelling' : 'grammar',
      message: m.shortMessage || m.message || '',
      fixes: (m.replacements ?? []).map((r) => r.value).filter((v) => v !== word).slice(0, 2),
    });
    end = m.offset + m.length;
  }
  return issues;
}

/** After an edit: findings before it stay, later ones move along, touched ones go. */
export function shiftIssues(issues, before, after) {
  if (before === after) return issues;
  const max = Math.min(before.length, after.length);
  let head = 0;
  while (head < max && before[head] === after[head]) head += 1;
  let tail = 0;
  while (tail < max - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail += 1;
  const oldEnd = before.length - tail;
  const by = after.length - before.length;
  return issues.flatMap((i) => {
    if (i.end < head || (i.end === head && !/^[\p{L}\p{N}]/u.test(after.slice(head)))) return [i];
    if (i.start >= oldEnd && i.start > head) return [{ ...i, start: i.start + by, end: i.end + by }];
    return [];
  });
}

/** Asks LanguageTool. Throws { busy: true } when its free limit is reached. */
export async function checkWriting(text, signal) {
  const res = await fetch(API, {
    method: 'POST',
    body: new URLSearchParams({
      data: JSON.stringify(annotate(text)),
      language: 'auto',
      preferredVariants: 'en-US',
    }),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal,
  });
  if (!res.ok) throw Object.assign(new Error(`check failed: ${res.status}`), { busy: res.status === 429 });
  return toIssues((await res.json()).matches, text, ignoredWords());
}
