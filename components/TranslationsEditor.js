'use client';

// The "Translations" section of the admin trip form: one tab per language
// (EN is the overview), each listing the trip's English text beside a box for
// the same text in Georgian, Russian or Chinese.
//
// The value is the whole tours.translations object (see
// lib/tripTranslationFields.js for its shape). A box left empty shows the
// English on the site. Every translated field remembers a fingerprint of the
// English it was written for, so a later edit of the English is flagged here
// ("English changed since this was translated") — in admin only.

import { useState } from 'react';
import {
  TRANSLATION_LANGS, TEXT_FIELDS, PAIR_LISTS, hashText, hasText,
} from '@/lib/tripTranslationFields';

const LIST_KEYS = ['itinerary', 'included', 'excluded', 'options', 'compare'];
const ALWAYS_SHOWN = new Set(['title', 'full_title']);

const rawPair = (x) => (Array.isArray(x) ? [x[0] ?? '', x[1] ?? ''] : [x?.title ?? '', x?.note ?? '']);
const alignPairs = (list, n) => Array.from({ length: n }, (_, i) => rawPair(list?.[i]));
const alignOptions = (list, n) => Array.from({ length: n }, (_, i) => ({
  name: list?.[i]?.name ?? '', duration: list?.[i]?.duration ?? '', note: list?.[i]?.note ?? '',
}));
const alignCompare = (list, rows, cols) => Array.from({ length: rows }, (_, i) => ({
  feature: list?.[i]?.feature ?? '',
  values: Array.from({ length: cols }, (_, j) => list?.[i]?.values?.[j] ?? ''),
}));

/**
 * english: {
 *   fields:  { title, subtitle, ... }            plain text as typed in the form
 *   itinerary / included / excluded: [[title, note], ...]   the rows that will be saved
 *   options: [{ name, duration, note }]          the options that will be saved
 *   compare: [{ feature, values: [] }]           the comparison rows that will be saved
 * }
 */
export default function TranslationsEditor({ english, value, onChange }) {
  const [tab, setTab] = useState('en');
  const all = value && typeof value === 'object' ? value : {};

  const engText = (key) => String(english.fields?.[key] ?? '').trim();
  const engList = (key) => english[key] ?? [];
  const engHash = (key) => hashText(LIST_KEYS.includes(key) ? engList(key) : engText(key));

  // fields the English has something in; a field already translated stays
  // listed even if its English was cleared since, so it can still be fixed
  const showField = (lang, key) => ALWAYS_SHOWN.has(key) || engText(key) !== '' || hasText(all[lang]?.[key]);

  // 'empty' | 'ok' | 'old' for one field (or list) of one language
  function status(lang, key) {
    const tr = all[lang] ?? {};
    if (!hasText(tr[key])) return 'empty';
    const h = tr._h?.[key];
    return h && h !== engHash(key) ? 'old' : 'ok';
  }

  // the things a translator has to cover, for the "3 / 12" counts
  function slots() {
    const keys = TEXT_FIELDS.map(([key]) => key).filter((key) => key !== 'full_title' && engText(key) !== '');
    for (const [key] of PAIR_LISTS) if (engList(key).length) keys.push(key);
    if (engList('options').length) keys.push('options');
    if (engList('compare').length && engList('options').length) keys.push('compare');
    return keys;
  }
  const count = (lang) => {
    const keys = slots();
    return {
      total: keys.length,
      done: keys.filter((k) => hasText(all[lang]?.[k])).length,
      old: keys.filter((k) => status(lang, k) === 'old').length,
    };
  };

  // write one field of one language (and fingerprint the English it is for)
  function put(lang, key, v) {
    const cur = all[lang] ?? {};
    const next = { ...cur, [key]: v };
    const h = { ...(cur._h ?? {}) };
    if (hasText(v)) h[key] = engHash(key);
    else { delete next[key]; delete h[key]; }
    if (Object.keys(h).length) next._h = h; else delete next._h;
    onChange({ ...all, [lang]: next });
  }

  function markCurrent(lang, key) {
    const cur = all[lang] ?? {};
    onChange({ ...all, [lang]: { ...cur, _h: { ...(cur._h ?? {}), [key]: engHash(key) } } });
  }

  const setPair = (lang, key, i, part, v) => {
    const next = alignPairs(all[lang]?.[key], engList(key).length);
    next[i] = part === 0 ? [v, next[i][1]] : [next[i][0], v];
    put(lang, key, next);
  };
  const setOption = (lang, i, part, v) => {
    const next = alignOptions(all[lang]?.options, engList('options').length);
    next[i] = { ...next[i], [part]: v };
    put(lang, 'options', next);
  };
  const setCompare = (lang, i, part, v) => {
    const next = alignCompare(all[lang]?.compare, engList('compare').length, engList('options').length);
    if (part === 'feature') next[i] = { ...next[i], feature: v };
    else next[i] = { ...next[i], values: next[i].values.map((c, j) => (j === part ? v : c)) };
    put(lang, 'compare', next);
  };

  // copy the English into one field / list
  const copyField = (lang, key) => put(lang, key, engText(key));
  const copyList = (lang, key) => put(lang, key, engList(key).map(rawPair));
  const copyOptions = (lang) => put(lang, 'options', alignOptions(engList('options'), engList('options').length));
  const copyCompare = (lang) => put(lang, 'compare', alignCompare(engList('compare'), engList('compare').length, engList('options').length));

  // fill every empty box from the English, so the translator can edit in place
  function fillEmpty(lang) {
    const cur = all[lang] ?? {};
    const next = { ...cur };
    const h = { ...(cur._h ?? {}) };
    const touch = (key, v) => { next[key] = v; h[key] = engHash(key); };
    for (const [key] of TEXT_FIELDS) {
      if (key === 'full_title' || engText(key) === '' || hasText(cur[key])) continue;
      touch(key, engText(key));
    }
    for (const [key] of PAIR_LISTS) {
      const eng = engList(key);
      if (!eng.length) continue;
      const have = alignPairs(cur[key], eng.length);
      const merged = eng.map((row, i) => rawPair(row).map((cell, j) => (have[i][j].trim() ? have[i][j] : cell)));
      if (JSON.stringify(merged) !== JSON.stringify(have) || !hasText(cur[key])) touch(key, merged);
    }
    const engOptions = engList('options');
    if (engOptions.length) {
      const have = alignOptions(cur.options, engOptions.length);
      const merged = engOptions.map((o, i) => Object.fromEntries(['name', 'duration', 'note'].map((p) => [p, have[i][p].trim() ? have[i][p] : (o[p] ?? '')])));
      if (JSON.stringify(merged) !== JSON.stringify(have) || !hasText(cur.options)) touch('options', merged);
      const rows = engList('compare');
      if (rows.length) {
        const haveC = alignCompare(cur.compare, rows.length, engOptions.length);
        const mergedC = rows.map((r, i) => ({
          feature: haveC[i].feature.trim() ? haveC[i].feature : (r.feature ?? ''),
          values: haveC[i].values.map((c, j) => (c.trim() ? c : (r.values?.[j] ?? ''))),
        }));
        if (JSON.stringify(mergedC) !== JSON.stringify(haveC) || !hasText(cur.compare)) touch('compare', mergedC);
      }
    }
    next._h = h;
    onChange({ ...all, [lang]: next });
  }

  function clearLang(lang, name) {
    if (!window.confirm(`Remove the whole ${name} translation of this trip? The site will show the English text in ${name} until it is written again.`)) return;
    const next = { ...all };
    delete next[lang];
    onChange(next);
  }

  const renderField = (lang, [key, label, multi]) => {
    const st = status(lang, key);
    const eng = engText(key);
    const Tag = multi ? 'textarea' : 'input';
    return (
      <div className={`field${multi ? ' wide' : ''}`} key={key}>
        <span className="field-label">
          {label}
          {st === 'old' && <em className="tr-old">English changed since this was translated</em>}
        </span>
        <span className="tr-en">{eng || (key === 'full_title' ? engText('title') : '—')}</span>
        <Tag
          lang={lang}
          aria-label={`${label} (${lang})`}
          value={all[lang]?.[key] ?? ''}
          rows={multi ? 5 : undefined}
          onChange={(e) => put(lang, key, e.target.value)}
        />
        <span className="tr-tools">
          <button type="button" className="chip small" onClick={() => copyField(lang, key)}>Copy from English</button>
          {st === 'old' && (
            <button type="button" className="chip small" onClick={() => markCurrent(lang, key)}>Still correct</button>
          )}
        </span>
      </div>
    );
  };

  // a block's heading, with the stale / misaligned warnings
  const listHead = (lang, key, title, onCopy) => {
    const st = status(lang, key);
    const stored = all[lang]?.[key];
    const wanted = engList(key).length;
    const misaligned = Array.isArray(stored) && hasText(stored) && stored.length !== wanted;
    return (
      <div className="tr-list-head">
        <h4>
          {title}
          {st === 'old' && <em className="tr-old">English changed since this was translated</em>}
        </h4>
        <span className="tr-tools">
          <button type="button" className="chip small" onClick={onCopy}>Copy from English</button>
          {st === 'old' && (
            <button type="button" className="chip small" onClick={() => markCurrent(lang, key)}>Still correct</button>
          )}
        </span>
        {misaligned && (
          <p className="form-note">
            This translation has {stored.length} row{stored.length === 1 ? '' : 's'} but the English now has {wanted},
            so the site shows the English here until you save a change in this block (rows are matched by number).
          </p>
        )}
      </div>
    );
  };

  function renderPanel(lang, name) {
    const fields = TEXT_FIELDS.filter(([key]) => showField(lang, key));
    const options = engList('options');
    const rows = engList('compare');
    return (
      <div className="tr-panel">
        <div className="admin-actions">
          <button type="button" className="chip" onClick={() => fillEmpty(lang)}>Fill empty boxes with the English</button>
          {hasText(all[lang]) && (
            <button type="button" className="chip danger" onClick={() => clearLang(lang, name)}>Remove the {name} translation</button>
          )}
        </div>
        {name === 'Georgian' && (
          <p className="field-hint">Write Georgian formally, addressing the reader as თქვენ.</p>
        )}

        <div className="admin-grid">{fields.map((f) => renderField(lang, f))}</div>

        {PAIR_LISTS.map(([key, title]) => {
          const eng = engList(key);
          if (!eng.length && !hasText(all[lang]?.[key])) return null;
          const cells = alignPairs(all[lang]?.[key], eng.length);
          return (
            <div className="tr-list" key={key}>
              {listHead(lang, key, title, () => copyList(lang, key))}
              {eng.map((row, i) => {
                const [t, d] = rawPair(row);
                return (
                  // eslint-disable-next-line react/no-array-index-key
                  <div className="tr-row" key={i}>
                    <span className="tr-en"><strong>{t}</strong>{d ? ` — ${d}` : ''}</span>
                    <div className="pair-fields">
                      <input lang={lang} aria-label={`${title} ${i + 1} title (${lang})`} value={cells[i][0]} onChange={(e) => setPair(lang, key, i, 0, e.target.value)} />
                      <input lang={lang} aria-label={`${title} ${i + 1} detail (${lang})`} value={cells[i][1]} onChange={(e) => setPair(lang, key, i, 1, e.target.value)} />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}

        {options.length > 0 && (
          <div className="tr-list">
            {listHead(lang, 'options', 'Options', () => copyOptions(lang))}
            {options.map((o, i) => {
              const cells = alignOptions(all[lang]?.options, options.length);
              return (
                // eslint-disable-next-line react/no-array-index-key
                <div className="tr-row" key={i}>
                  <span className="tr-en"><strong>{o.name}</strong>{o.duration ? ` · ${o.duration}` : ''}{o.note ? ` — ${o.note}` : ''}</span>
                  <div className="tr-opt">
                    {[['name', 'Name'], ['duration', 'Duration'], ['note', 'One line on what you get']].map(([part, label]) => (
                      <input
                        key={part}
                        lang={lang}
                        placeholder={label}
                        aria-label={`Option ${i + 1} ${label} (${lang})`}
                        value={cells[i][part]}
                        onChange={(e) => setOption(lang, i, part, e.target.value)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {options.length > 0 && rows.length > 0 && (
          <div className="tr-list">
            {listHead(lang, 'compare', 'Comparison table', () => copyCompare(lang))}
            <p className="field-hint">Leave a cell empty to keep the English one — that is what you want for ticks (yes) and dashes.</p>
            {rows.map((r, i) => {
              const cells = alignCompare(all[lang]?.compare, rows.length, options.length)[i];
              return (
                // eslint-disable-next-line react/no-array-index-key
                <div className="tr-row" key={i}>
                  <span className="tr-en"><strong>{r.feature}</strong> — {(r.values ?? []).join(' | ')}</span>
                  <div className="tr-opt">
                    <input lang={lang} placeholder="Row label" aria-label={`Comparison row ${i + 1} label (${lang})`} value={cells.feature} onChange={(e) => setCompare(lang, i, 'feature', e.target.value)} />
                    {options.map((o, j) => (
                      <input
                        // eslint-disable-next-line react/no-array-index-key
                        key={j}
                        lang={lang}
                        placeholder={o.name}
                        aria-label={`Comparison row ${i + 1}, ${o.name} (${lang})`}
                        value={cells.values[j]}
                        onChange={(e) => setCompare(lang, i, j, e.target.value)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const current = TRANSLATION_LANGS.find((l) => l.code === tab);

  return (
    <div className="pair-list tr-editor">
      <div className="pair-head">
        <h3>Translations</h3>
        <span className="field-hint">
          The trip in Georgian, Russian and Chinese. Write the English above first; anything left empty here shows in English.
          Saved with the rest of the trip.
        </span>
      </div>

      <div className="admin-filter" role="tablist" aria-label="Translation language">
        <button type="button" role="tab" aria-selected={tab === 'en'} className={`chip${tab === 'en' ? ' active' : ''}`} onClick={() => setTab('en')}>EN</button>
        {TRANSLATION_LANGS.map((l) => {
          const c = count(l.code);
          return (
            <button
              key={l.code}
              type="button"
              role="tab"
              aria-selected={tab === l.code}
              className={`chip${tab === l.code ? ' active' : ''}`}
              onClick={() => setTab(l.code)}
              title={l.name}
            >
              <span lang={l.code}>{l.tab}</span>
              <span className="admin-filter-n">{c.done}/{c.total}{c.old ? ` · ${c.old} outdated` : ''}</span>
            </button>
          );
        })}
      </div>

      {tab === 'en' && (
        <div className="tr-overview">
          <p className="form-note">
            English is edited in the sections above. Pick a language to translate it; the numbers show how many parts
            of the trip already have a translation. When you change the English later, the translated part is marked
            &ldquo;English changed&rdquo; so you know to look at it again.
          </p>
          <ul className="tr-summary">
            {TRANSLATION_LANGS.map((l) => {
              const c = count(l.code);
              return (
                <li key={l.code}>
                  <strong>{l.name}</strong>: {c.done} of {c.total} parts translated
                  {c.old > 0 && <em className="tr-old">{c.old} to review</em>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {current && renderPanel(current.code, current.name)}
    </div>
  );
}
