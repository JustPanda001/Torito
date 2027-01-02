'use client';

// The team's booking calendar: month, week and day, with the time, people and
// price of every booking, money totals, and what still needs sorting out.
//
// Who gets in: profiles.role 'admin' (sees all, marks bookings paid) or 'staff'
// (sees all, changes nothing). The gate here only hides the page; the database
// functions staff_bookings() and set_booking_paid() (STAFF-CALENDAR.sql) are
// what really decide. English only, like the admin pages.

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import MtaniLogo from '@/components/MtaniLogo';
import SiteHeader from '@/components/SiteHeader';
import { supabase, currentProfile, friendlyError } from '@/lib/supabaseClient';
import { bookingRef } from '@/lib/bookingRef';
import { addDays, fmtDate, iso, money, monthStart, tbilisiNow } from '@/lib/season';
import { PLACES, byDay, dayOf, findWarnings, needsMessage, placeOf, readBooking, reminderText, totals, weekLanes, whatsappDigits } from '@/lib/staffCalendar';
import './staff.css';

const VIEWS = [['month', 'Month'], ['week', 'Week'], ['day', 'Day']];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// always in the name drop-down; anyone else joins it once they have a booking
const TEAM = ['Sandro', 'Saba', 'Gio'];
const REFRESH_MS = 60_000;

const weekStart = (d) => addDays(d, -((d.getDay() + 6) % 7));
const longDay = (d) => fmtDate(d, 'en', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = (d) => fmtDate(d, 'en', { day: 'numeric', month: 'short' });
const MAX_ROWS = 3;
const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`;

/** The six (or five) full weeks a month's page shows. */
function monthGrid(anchor) {
  const first = weekStart(monthStart(anchor));
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const days = [];
  for (let d = first; d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  return days;
}

export default function StaffCalendarPage() {
  const [profile, setProfile] = useState(undefined);   // undefined = still checking
  const [mock, setMock] = useState(false);
  const [rows, setRows] = useState(null);               // null = still loading
  const [error, setError] = useState(null);
  const [view, setView] = useState('month');
  const [day, setDay] = useState(() => tbilisiNow().today);
  const [who, setWho] = useState('');                   // '' = everyone, 'place:Gudauri' = one resort
  const [saving, setSaving] = useState(null);

  useEffect(() => {
    // ?mockuser=admin or ?mockuser=staff shows made-up bookings without a
    // session, to check the page locally. Never true in production.
    const role = new URLSearchParams(window.location.search).get('mockuser');
    if (process.env.NODE_ENV !== 'production' && role) {
      setMock(true);
      setProfile({ id: 'mock', full_name: 'Test', role });
      return;
    }
    currentProfile().then(setProfile).catch(() => setProfile(null));
  }, []);

  const allowed = profile?.role === 'admin' || profile?.role === 'staff';
  const isAdmin = profile?.role === 'admin';
  const grid = useMemo(() => monthGrid(day), [day]);
  // the month on screen, plus the next 60 days so "Needs attention" never
  // misses something just past the end of the month; a month far away is
  // loaded alone (staff_bookings takes at most 100 days)
  const now = tbilisiNow().today;
  const ahead = addDays(now, 60);
  const near = grid[0] <= ahead && addDays(now, -40) <= grid[0];
  const from = iso(near && now < grid[0] ? now : grid[0]);
  const to = iso(near && ahead > grid[grid.length - 1] ? ahead : grid[grid.length - 1]);

  const load = useCallback(async () => {
    if (process.env.NODE_ENV !== 'production' && mock) {
      const { mockBookings } = await import('./mock');
      setRows((prev) => prev ?? mockBookings());
      return;
    }
    const { data, error: failed } = await supabase.rpc('staff_bookings', { p_from: from, p_to: to });
    if (failed) { setError(friendlyError(failed)); setRows((prev) => prev ?? []); return; }
    setError(null);
    setRows(data ?? []);
  }, [from, to, mock]);

  // now, every minute, and whenever the phone comes back to this page
  useEffect(() => {
    if (!allowed) return undefined;
    load();
    const id = setInterval(load, REFRESH_MS);
    const back = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', back); };
  }, [allowed, load]);

  const all = useMemo(() => (rows ?? []).map(readBooking), [rows]);
  const shown = useMemo(() => {
    if (!who) return all;
    if (who.startsWith('place:')) return all.filter((b) => placeOf(b) === who.slice(6));
    return all.filter((b) => b.instructor_name === who);
  }, [all, who]);
  const names = useMemo(() => {
    const others = new Set([...all.map((b) => b.instructor_name), who.startsWith('place:') ? '' : who].filter((n) => n && !TEAM.includes(n)));
    return [...TEAM, ...[...others].sort()];
  }, [all, who]);
  const days = useMemo(() => byDay(shown), [shown]);
  const lanes = useMemo(() => {
    const out = {};
    for (let i = 0; i < grid.length; i += 7) Object.assign(out, weekLanes(shown, grid.slice(i, i + 7).map(iso)));
    return out;
  }, [shown, grid]);
  const today = iso(tbilisiNow().today);
  // warnings look at every booking, also while one person's are shown
  const warnings = useMemo(() => findWarnings(all, today), [all, today]);
  const warned = useMemo(() => new Set(warnings.flatMap((w) => w.ids.map((id) => `${w.day}:${id}`))), [warnings]);

  if (profile === undefined) return <Denied message="Checking your account…" />;
  if (!profile) return <Denied message="Sign in to see the calendar." signIn />;
  if (!allowed) return <Denied message="This account is not on the team list. Ask Sandro to add you." />;

  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
  const dayIso = iso(day);
  const periods = [
    [dayIso === today ? 'Today' : shortDay(day), totals(shown, dayIso, dayIso)],
    ['Week', totals(shown, iso(week[0]), iso(week[6]))],
    [fmtDate(day, 'en', { month: 'long' }), totals(shown, iso(monthStart(day)), iso(new Date(day.getFullYear(), day.getMonth() + 1, 0)))],
  ];

  function move(step) {
    if (view === 'day') setDay((d) => addDays(d, step));
    else if (view === 'week') setDay((d) => addDays(d, step * 7));
    else {
      // land on today when paging back to this month, on the 1st otherwise
      const next = new Date(day.getFullYear(), day.getMonth() + step, 1);
      setDay(iso(monthStart(now)) === iso(next) ? now : next);
    }
  }

  const heading = view === 'day' ? longDay(day)
    : view === 'week' ? `${shortDay(week[0])} – ${shortDay(week[6])}`
      : fmtDate(day, 'en', { month: 'long', year: 'numeric' });

  async function setPaid(b, paid) {
    setSaving(b.id);
    setError(null);
    let paidAt = paid ? new Date().toISOString() : null;
    if (!mock) {
      const { data, error: failed } = await supabase.rpc('set_booking_paid', { p_booking: b.id, p_paid: paid });
      if (failed) {
        setError(`Could not save the payment: ${friendlyError(failed)}`);
        setSaving(null);
        return;
      }
      paidAt = data ?? null;
    }
    setRows((list) => list.map((r) => (r.id === b.id ? { ...r, paid_at: paidAt } : r)));
    setSaving(null);
  }

  // mark: 'no_show' or 'reminded'
  async function setMark(b, mark, on) {
    setSaving(b.id);
    setError(null);
    let at = on ? new Date().toISOString() : null;
    if (!mock) {
      const { data, error: failed } = await supabase.rpc('set_booking_mark', { p_booking: b.id, p_mark: mark, p_on: on });
      if (failed) {
        setError(`Could not save: ${friendlyError(failed)}`);
        setSaving(null);
        return;
      }
      at = data ?? null;
    }
    const field = mark === 'no_show' ? 'no_show_at' : 'reminder_sent_at';
    setRows((list) => list.map((r) => (r.id === b.id ? { ...r, [field]: at } : r)));
    setSaving(null);
  }

  const agenda = (d) => (
    <Agenda
      day={d}
      list={days[iso(d)] ?? []}
      loading={rows === null}
      warned={warned}
      isAdmin={isAdmin}
      saving={saving}
      onPaid={setPaid}
      onMark={setMark}
      today={today}
    />
  );

  return (
    <div className="subpage-shell">
      <SiteHeader solid />
      <main className="sc">
        <header className="sc-bar">
          <h1>{heading}</h1>
          <div className="sc-nav">
            <button type="button" className="sc-btn" onClick={() => move(-1)} aria-label={`Previous ${view}`}>‹</button>
            <button type="button" className="sc-btn" onClick={() => setDay(tbilisiNow().today)}>Today</button>
            <button type="button" className="sc-btn" onClick={() => move(1)} aria-label={`Next ${view}`}>›</button>
          </div>
          <div className="sc-views" role="group" aria-label="View">
            {VIEWS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={view === value} className={view === value ? 'on' : ''} onClick={() => setView(value)}>
                {label}
              </button>
            ))}
          </div>
          <select className="sc-who" aria-label="Whose bookings" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Everyone</option>
            <optgroup label="Place">
              {PLACES.map((p) => <option key={p} value={`place:${p}`}>{p}</option>)}
            </optgroup>
            <optgroup label="Instructor">
              {names.map((name) => <option key={name} value={name}>{name}</option>)}
            </optgroup>
          </select>
        </header>

        {error && <p className="rev-error" role="alert">{error}</p>}

        <section className="sc-totals" aria-label="Totals">
          {periods.map(([label, sum], i) => (
            <div key={i} className="sc-total">
              <span className="sc-total-label">{label}</span>
              <strong>{money(sum.expected)}</strong>
              <span>{sum.bookings} {sum.bookings === 1 ? 'booking' : 'bookings'} · {people(sum.people)}</span>
              <span className="sc-paid-line">{money(sum.received)} paid{sum.waiting > 0 ? ` · ${sum.waiting} to answer` : ''}</span>
            </div>
          ))}
        </section>

        {warnings.length > 0 && (
          <section className="sc-warnings" aria-label="Needs attention">
            <h2>Needs attention ({warnings.length})</h2>
            <ul>
              {warnings.map((w) => (
                <li key={`${w.type}:${w.day}:${w.ids.join()}`}>
                  <button type="button" onClick={() => { setWho(''); setDay(dayOf(w.day)); setView('day'); }}>
                    <strong>{shortDay(dayOf(w.day))}</strong> {w.text}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {view === 'month' && (
          <>
            <div className="sc-month">
              {WEEKDAYS.map((name) => <span key={name} className="sc-dow">{name}</span>)}
              {grid.map((d) => {
                const key = iso(d);
                const list = days[key] ?? [];
                const cls = ['sc-cell', d.getMonth() !== day.getMonth() && 'out', key === today && 'today', key === dayIso && 'on'].filter(Boolean).join(' ');
                return (
                  <button
                    key={key}
                    type="button"
                    className={cls}
                    aria-pressed={key === dayIso}
                    aria-label={`${longDay(d)}, ${list.length} ${list.length === 1 ? 'booking' : 'bookings'}`}
                    onClick={() => setDay(d)}
                  >
                    <span className="sc-num">{d.getDate()}</span>
                    {lanes[key].slice(0, MAX_ROWS).map((cell, i) => (cell?.span ? (
                      // a bar over several days is drawn once, from its first day
                      <span
                        key={cell.b.id}
                        className={chipClass(cell.b, cell.b.days.some((x) => warned.has(`${x}:${cell.b.id}`)))}
                        style={cell.span > 1 ? { width: `calc(${cell.span * 100}% + ${(cell.span - 1) * 13}px)` } : undefined}
                      >
                        <b>{mark(cell.b)}{cell.b.startText}</b> <span>{cell.b.people}p{cell.b.total != null ? ` · ${money(cell.b.total)}` : ''}{cell.b.days.length > 1 ? ` · ${cell.b.days.length} days` : ''}</span>
                      </span>
                    ) : <span key={`gap${i}`} className="sc-chip gap" aria-hidden="true">&nbsp;</span>))}
                    {lanes[key].slice(MAX_ROWS).some(Boolean) && <span className="sc-more">+{lanes[key].slice(MAX_ROWS).filter(Boolean).length} more</span>}
                    {list.length > 0 && <span className={`sc-count${list.some((b) => warned.has(`${key}:${b.id}`)) ? ' warn' : list.every((b) => b.paid_at) ? ' paid' : ''}`}>{list.length}</span>}
                  </button>
                );
              })}
            </div>
            <h2 className="sc-day-title">{longDay(day)}</h2>
            {agenda(day)}
          </>
        )}

        {view === 'week' && (
          <div className="sc-week">
            {week.map((d) => {
              const key = iso(d);
              const list = days[key] ?? [];
              return (
                <section key={key} className={`sc-col${key === today ? ' today' : ''}`}>
                  <button type="button" className="sc-col-head" onClick={() => { setDay(d); setView('day'); }}>
                    <span>{WEEKDAYS[(d.getDay() + 6) % 7]}</span> <b>{shortDay(d)}</b>
                  </button>
                  {list.length === 0 && <p className="sc-free">Free</p>}
                  {list.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className={`${chipClass(b, warned.has(`${key}:${b.id}`))} big`}
                      onClick={() => { setDay(d); setView('day'); }}
                    >
                      <b>{mark(b)}{b.timeText}</b>
                      <span>{b.tour_title}</span>
                      <span>{people(b.people)}{b.total != null && b.days[0] === key ? ` · ${money(b.total)}` : ''}</span>
                      {b.days.length > 1 && <span>Day {b.days.indexOf(key) + 1} of {b.days.length}{b.days[0] === key ? ', one price' : `, price on ${shortDay(dayOf(b.days[0]))}`}</span>}
                      <span>{b.instructor_name ?? (b.kind === 'lesson' ? 'Nobody yet' : '')}</span>
                    </button>
                  ))}
                </section>
              );
            })}
          </div>
        )}

        {view === 'day' && agenda(day)}
      </main>
    </div>
  );
}

// ✕ did not come, ✓ paid
const mark = (b) => (b.no_show_at ? '✕ ' : b.paid_at ? '✓ ' : '');

function chipClass(b, warn) {
  return ['sc-chip', b.mine && 'mine', b.status === 'new' && 'waiting', b.paid_at && 'paid', b.no_show_at && 'missed', warn && 'warn'].filter(Boolean).join(' ');
}

function Agenda({ day, list, loading, warned, isAdmin, saving, onPaid, onMark, today }) {
  const key = iso(day);
  if (loading) return <p className="sc-empty">Loading bookings…</p>;
  if (!list.length) return <p className="sc-empty">No bookings on this day.</p>;
  return (
    <ul className="sc-list">
      {list.map((b) => (
        <BookingCard
          key={b.id}
          b={b}
          dayNo={b.days.indexOf(key) + 1}
          warn={warned.has(`${key}:${b.id}`)}
          isAdmin={isAdmin}
          saving={saving === b.id}
          onPaid={onPaid}
          onMark={onMark}
          today={today}
        />
      ))}
    </ul>
  );
}

function BookingCard({ b, dayNo, warn, isAdmin, saving, onPaid, onMark, today }) {
  const a = b.answers ?? {};
  const wa = whatsappDigits(b.phone);
  const facts = [
    b.discipline && (b.discipline === 'ski' ? 'Ski' : 'Snowboard'),
    a['Your level'] ?? b.skill_level,
    a['Lesson type'] ?? b.lesson_type,
    a['Meeting spot'],
  ].filter(Boolean);
  const started = b.days[0] <= today;
  const confirmed = b.status === 'confirmed';
  const note = a['Anything we should know'];
  return (
    <li className={`sc-card${b.mine ? ' mine' : ''}${b.paid_at ? ' paid' : ''}${b.no_show_at ? ' missed' : ''}${warn ? ' warn' : ''}`}>
      <div className="sc-when">
        <strong>{b.timeText}</strong>
        {b.days.length > 1 && <span>Day {dayNo} of {b.days.length}</span>}
      </div>
      <div className="sc-what">
        <h3>{b.tour_title || b.tour_slug}</h3>
        <p className="sc-key">
          <span>{people(b.people)}</span>
          <span>{b.total != null ? money(b.total) : 'No price'}{b.days.length > 1 && b.total != null ? ` in total for ${b.days.length} days` : ''}</span>
          <span className={b.kind === 'lesson' && !b.instructor_name ? 'sc-bad' : ''}>
            {b.instructor_name ? `${b.instructor_name}${b.mine ? ' (you)' : ''}` : b.kind === 'lesson' ? 'No instructor yet' : ''}
          </span>
        </p>
        {facts.length > 0 && <p className="sc-facts">{facts.join(' · ')}</p>}
        {note && <p className="sc-note">“{note}”</p>}
        <p className="sc-facts">{b.name || 'No name'}{b.phone ? ` · ${b.phone}` : ''} · {bookingRef(b.id)}</p>
        <div className="sc-actions">
          {b.phone && <a className="sc-btn" href={`tel:${String(b.phone).replace(/[^\d+]/g, '')}`}>Call</a>}
          {wa && <a className="sc-btn" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          {b.status === 'new' && (isAdmin
            ? <Link className="sc-btn alert" href="/admin/bookings">Answer request</Link>
            : <span className="sc-tag waiting">Not confirmed yet</span>)}
          {b.status === 'confirmed' && isAdmin && (
            <button type="button" className={`sc-btn${b.paid_at ? ' paid' : ''}`} aria-pressed={Boolean(b.paid_at)} disabled={saving} onClick={() => onPaid(b, !b.paid_at)}>
              {b.paid_at ? '✓ Paid' : 'Mark as paid'}
            </button>
          )}
          {confirmed && isAdmin && wa && needsMessage(b, today) && (
            <a className="sc-btn" href={`https://wa.me/${wa}?text=${encodeURIComponent(reminderText(b))}`} target="_blank" rel="noopener noreferrer">Write 3-day message</a>
          )}
          {confirmed && isAdmin && (!started || b.reminder_sent_at || b.days[0] === today) && (
            <button type="button" className={`sc-btn${b.reminder_sent_at ? ' sent' : ''}`} aria-pressed={Boolean(b.reminder_sent_at)} disabled={saving} onClick={() => onMark(b, 'reminded', !b.reminder_sent_at)}>
              {b.reminder_sent_at ? '✓ Got 3-day message' : 'Mark 3-day message sent'}
            </button>
          )}
          {confirmed && isAdmin && (started || b.no_show_at) && (
            <button type="button" className={`sc-btn${b.no_show_at ? ' missed' : ''}`} aria-pressed={Boolean(b.no_show_at)} disabled={saving} onClick={() => onMark(b, 'no_show', !b.no_show_at)}>
              {b.no_show_at ? '✕ Didn’t come' : 'Didn’t come'}
            </button>
          )}
          {!isAdmin && b.reminder_sent_at && <span className="sc-tag">✓ Got 3-day message</span>}
          {!isAdmin && b.no_show_at && <span className="sc-tag missed">✕ Didn’t come</span>}
          {b.status === 'confirmed' && !isAdmin && !b.no_show_at && <span className={`sc-tag${b.paid_at ? ' paid' : ''}`}>{b.paid_at ? '✓ Paid' : 'Not paid yet'}</span>}
        </div>
      </div>
    </li>
  );
}

// same gate screen as app/admin/page.js
function Denied({ message, signIn = false }) {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link className="auth-logo" href="/"><MtaniLogo className="auth-logo-mark" /></Link>
        <h1>Team calendar</h1>
        <p className="form-note">{message}</p>
        <p className="auth-foot">
          {signIn && <><Link className="auth-link" href="/login?next=/staff">Sign in</Link> · </>}
          <Link className="auth-link" href="/">Back to site</Link>
        </p>
      </div>
    </main>
  );
}
