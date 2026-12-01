// Landing page, also served at /ka/ski-lessons-gudauri, /ru/ski-lessons-gudauri and /zh/ski-lessons-gudauri (middleware.js).
import LandingPage, { landingMetadata } from '@/components/landing/LandingPage';

export function generateMetadata() {
  return landingMetadata('ski-lessons-gudauri');
}

export default function Page() {
  return <LandingPage landing="ski-lessons-gudauri" />;
}
