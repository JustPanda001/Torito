'use client';

// The admin's reply box: a growing textarea that underlines mistakes and offers
// fixes, like a mail app does. A textarea cannot style its own words, so a
// see-through copy of the text lies on top and carries only the underlines.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { canCheck, checkWriting, ignoreWord, shiftIssues } from '@/lib/writingCheck';

const PAUSE_MS = 900;        // wait for a pause in typing
const GAP_MS = 3200;         // stay under the free limit of 20 checks a minute
const BUSY_MS = 60000;
const MAX_HEIGHT = 160;

export default function ReplyBox({ value, onChange, disabled, placeholder, children }) {
  const [issues, setIssues] = useState([]);
  const [caret, setCaret] = useState(0);
  const area = useRef(null);
  const mirror = useRef(null);
  const last = useRef('');
  const nextAt = useRef(0);
  const readable = canCheck(value);

  // findings follow the text while it is edited (typing, a fix, or a sent reply)
  if (last.current !== value) {
    const moved = shiftIssues(issues, last.current, value);
    last.current = value;
    if (moved.length !== issues.length || moved.some((m, i) => m !== issues[i])) setIssues(moved);
  }

  useEffect(() => {
    if (!readable || disabled) { setIssues((now) => (now.length ? [] : now)); return undefined; }
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      nextAt.current = Date.now() + GAP_MS;
      try {
        const found = await checkWriting(value, stop.signal);
        if (!stop.signal.aborted) setIssues(found);
      } catch (err) {
        // the checker is only a helper: writing and sending go on without it
        if (err?.busy) nextAt.current = Date.now() + BUSY_MS;
      }
    }, Math.max(PAUSE_MS, nextAt.current - Date.now()));
    return () => { clearTimeout(timer); stop.abort(); };
  }, [value, readable, disabled]);

  // grow with the text, shrink after sending, keep the underlines on the words
  useLayoutEffect(() => {
    const el = area.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + el.offsetHeight - el.clientHeight, MAX_HEIGHT)}px`;
    mirror.current.style.width = `${el.clientWidth}px`;
    mirror.current.scrollTop = el.scrollTop;
  }, [value, issues]);

  const current = issues.find((i) => caret >= i.start && caret <= i.end) ?? issues[0] ?? null;
  const fixable = issues.filter((i) => i.fixes.length > 0);

  function replace(list) {
    let text = value;
    for (const i of [...list].sort((a, b) => b.start - a.start)) {
      text = text.slice(0, i.start) + i.fix + text.slice(i.end);
    }
    onChange(text);
    area.current?.focus();
  }

  function ignore(issue) {
    ignoreWord(issue.word);
    setIssues((now) => now.filter((i) => i.word.toLowerCase() !== issue.word.toLowerCase()));
    area.current?.focus();
  }

  const marked = [];
  let at = 0;
  for (const i of issues) {
    marked.push(value.slice(at, i.start), <mark key={i.start} className={`${i.kind}${i === current ? ' on' : ''}`}>{value.slice(i.start, i.end)}</mark>);
    at = i.end;
  }
  marked.push(value.slice(at));

  return (
    <>
      {current && (
        <div className="write-tip" role="group" aria-label="Writing suggestion">
          <span className="write-tip-text"><b>{current.word}</b> {current.message}</span>
          {current.fixes.map((fix) => (
            <button type="button" className="write-fix" key={fix} onClick={() => replace([{ ...current, fix }])}>{fix}</button>
          ))}
          <button type="button" className="write-skip" onClick={() => ignore(current)}>Ignore</button>
          {fixable.length > 1 && (
            <button type="button" className="write-skip" onClick={() => replace(fixable.map((i) => ({ ...i, fix: i.fixes[0] })))}>
              Fix all ({fixable.length})
            </button>
          )}
        </div>
      )}
      <div className="chat-form-row">
        <div className="write-box">
          <textarea
            ref={area}
            rows={1}
            value={value}
            disabled={disabled}
            placeholder={placeholder}
            aria-label="Reply"
            autoComplete="off"
            // our own underlines replace the browser's, except for Georgian, which only the browser may know
            spellCheck={!readable}
            onChange={(e) => { setCaret(e.target.selectionStart); onChange(e.target.value); }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
            onScroll={(e) => { mirror.current.scrollTop = e.currentTarget.scrollTop; }}
            onKeyDown={(e) => {
              // Enter sends, Shift+Enter breaks the line; on phones Enter is a new line
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
              if (window.matchMedia('(pointer: coarse)').matches) return;
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }}
          />
          <div className="write-marks" ref={mirror} aria-hidden="true">{marked}{'\n'}</div>
        </div>
        {children}
      </div>
    </>
  );
}
