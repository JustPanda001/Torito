// Landing page, also served at /ka/ski-lessons-bakuriani, /ru/ski-lessons-bakuriani and /zh/ski-lessons-bakuriani (middleware.js).
import LandingPage, { landingMetadata } from '@/components/landing/LandingPage';

export function generateMetadata() {
  return landingMetadata('ski-lessons-bakuriani');
}

export default function Page() {
  return <LandingPage landing="ski-lessons-bakuriani" />;
}
