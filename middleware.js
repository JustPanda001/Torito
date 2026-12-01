import { NextResponse } from 'next/server';
import { LANG_HEADER, splitLocalePath } from '@/lib/locale';

// Language URLs (see lib/locale.js): /ru/ski-lessons-gudauri is served by the
// plain /ski-lessons-gudauri route, with the language passed on in a request
// header. Only the home page and the landing pages have language copies; any
// other /ka, /ru or /zh path falls through to a normal 404.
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
