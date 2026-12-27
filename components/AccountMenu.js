'use client';

// Profile dropdown (far right of the header). Signed out: Log in / Create account /
// language. Signed in: the user's links, and reveals the
// Admin link when that user's profile row has role = 'admin'.

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { currentProfile, signOut } from '@/lib/supabaseClient';
import { useT } from '@/lib/i18n';
import { useFavorites } from '@/lib/favorites';
import { Bang, useAccountBadges, useBangLabel } from '@/lib/badges';
import { ThemeToggle, tr } from './HeaderToggles';

// Language is only here (no flag in the header), for signed-in and signed-out
// visitors. The theme toggle in this block shows only on very narrow phones
// (CSS), where the header row has no room for its own.
function Prefs() {
  return (
    <div className="drop-prefs">
      <ThemeToggle />
    </div>
  );
}

const PersonIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
  </svg>
);

// Favorites link inside the dropdown; shown by CSS only on very narrow phones,
// where the heart in the header row does not fit.
function FavRow({ unseen, t, onClick }) {
  return (
    <Link href="/activities?saved=1" className="drop-fav" onClick={onClick}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 20s-7-4.6-7-9.4A4 4 0 0 1 12 8a4 4 0 0 1 7-2.6c0 4.8-7 9.4-7 9.4z" />
      </svg>
      <span>{t('nav.saved')}</span>
      {unseen && <Bang />}
    </Link>
  );
}

export default function AccountMenu() {
  const { t } = useT();
  const { unseen } = useFavorites();
  const [profile, setProfile] = useState(null);
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  // "!" on the links below and on the avatar; all false while signed out
  const badges = useAccountBadges(profile);
  const bangLabel = useBangLabel();

  useEffect(() => {
    let alive = true;
    // ?mockuser=admin renders the signed-in menu without a real session, so the
    // dropdown can be checked locally. Dev only — never true in production.
    if (process.env.NODE_ENV !== 'production'
        && typeof window !== 'undefined'
        && new URLSearchParams(window.location.search).has('mockuser')) {
      const role = new URLSearchParams(window.location.search).get('mockuser');
      setProfile({ id: 'mock', full_name: 'Test Admin', email: 'admin@example.invalid', role });
      return () => { alive = false; };
    }
    currentProfile()
      .then((p) => { if (alive) setProfile(p); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // Close on a click outside the menu. Checking containment rather than relying
  // on stopPropagation: React attaches its handlers at the root, so the native
  // event can still reach a document listener and close the menu on the very
  // click that opened it.
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('click', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('click', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!profile) {
    // the same dropdown on every screen size: log in, create account, language
    return (
      <div className="account-menu" ref={wrap}>
        <button
          className="icon-btn account-btn"
          type="button"
          aria-expanded={open}
          aria-haspopup="menu"
          title={t('nav.login')}
          aria-label={t('nav.login')}
          onClick={() => setOpen((v) => !v)}
        >
          <PersonIcon />
          <span className="hide-sm">{t('nav.login')}</span>
        </button>
        {open && (
          <div className="account-drop" role="menu">
            <Link href="/login" className="admin-link" onClick={() => setOpen(false)}>{t('nav.login')}</Link>
            <Link href="/signup" onClick={() => setOpen(false)}>{t('auth.createAccount')}</Link>
            <FavRow unseen={unseen} t={t} onClick={() => setOpen(false)} />
            <Prefs />
          </div>
        )}
      </div>
    );
  }

  const name = (profile.full_name || profile.email || t('header.account')).split(' ')[0];
  const isAdmin = profile.role === 'admin';
  const anyBang = (isAdmin && (badges.chat || badges.bookings || badges.reviews)) || badges.mine;

  return (
    <div className="account-menu" ref={wrap}>
      <button
        className="icon-btn account-btn"
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        title={name}
        aria-label={anyBang ? `${name}, ${bangLabel}` : name}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="bang-host">
          <PersonIcon />
          {anyBang && <Bang className="bang-corner" decorative />}
        </span>
        <span className="hide-sm">{name}</span>
      </button>

      {open && (
        <div className="account-drop" role="menu">
          <div className="account-who">
            <strong>{profile.full_name || name}</strong>
            <span>{profile.email}</span>
          </div>

          {(isAdmin || profile.role === 'staff') && (
            <Link href="/staff" className="admin-link" onClick={() => setOpen(false)}>
              {tr(t, 'account.teamCalendar', 'Booking calendar')}
            </Link>
          )}

          {isAdmin && (
            <Link href="/admin" className="admin-link" onClick={() => setOpen(false)}>
              {t('account.adminPanel')}
            </Link>
          )}

          {isAdmin && (
            <Link href="/admin/bookings" className="admin-link has-bang" onClick={() => setOpen(false)}>
              {tr(t, 'account.bookingRequests', 'Booking requests')}
              {badges.bookings && <Bang />}
            </Link>
          )}

          {isAdmin && (
            <Link href="/admin/reviews" className="admin-link has-bang" onClick={() => setOpen(false)}>
              {tr(t, 'account.reviews', 'Reviews')}
              {badges.reviews && <Bang />}
            </Link>
          )}

          {isAdmin && (
            <Link href="/chat" className="admin-link has-bang" onClick={() => setOpen(false)}>
              {t('account.chat')}
              {badges.chat && <Bang />}
            </Link>
          )}

          <FavRow unseen={unseen} t={t} onClick={() => setOpen(false)} />

          <Link href="/bookings" className="has-bang" onClick={() => setOpen(false)}>
            {t('account.myBookings')}
            {badges.mine && <Bang />}
          </Link>
          <Link href="/reset" onClick={() => setOpen(false)}>{t('account.changePassword')}</Link>

          <Prefs />

          <button type="button" className="signout" onClick={signOut}>
            {t('account.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}
