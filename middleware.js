import { NextResponse } from 'next/server';
import { LANG_HEADER, splitLocalePath } from '@/lib/locale';

// Language URLs (see lib/locale.js): /ru is served by the plain home route and
// /ru/activities/<slug> by the plain trip route, with the language passed on
// in a request header. Only the home page and the trip pages have language
// copies; any other /ka, /ru or /zh path falls through to a normal 404.
// (The old landing URLs such as /ski-lessons-gudauri, with or without a
// language prefix, are permanent redirects to the trip pages: next.config.mjs.)
//
// The header is always cleared first, so a visitor cannot pick it themselves.
export function middleware(request) {
  const headers = new Headers(request.headers);
  headers.delete(LANG_HEADER);

  const hit = splitLocalePath(request.nextUrl.pathname);
  if (hit && hit.lang !== 'en') {
    headers.set(LANG_HEADER, hit.lang);
    const url = request.nextUrl.clone();
    url.pathname = hit.path;
    return NextResponse.rewrite(url, { request: { headers } });
  }
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // pages only: no API routes, build files, images or other static files
  matcher: ['/((?!api/|_next/|assets/|.*\\.[a-zA-Z0-9]+$).*)'],
};
