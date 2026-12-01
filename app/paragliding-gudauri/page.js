// Landing page, also served at /ka/paragliding-gudauri, /ru/paragliding-gudauri and /zh/paragliding-gudauri (middleware.js).
import LandingPage, { landingMetadata } from '@/components/landing/LandingPage';

export function generateMetadata() {
  return landingMetadata('paragliding-gudauri');
}

export default function Page() {
  return <LandingPage landing="paragliding-gudauri" />;
}
