// Landing page, also served at /ka/freeride-gudauri, /ru/freeride-gudauri and /zh/freeride-gudauri (middleware.js).
import LandingPage, { landingMetadata } from '@/components/landing/LandingPage';

export function generateMetadata() {
  return landingMetadata('freeride-gudauri');
}

export default function Page() {
  return <LandingPage landing="freeride-gudauri" />;
}
