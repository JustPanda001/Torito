// Landing page, also served at /ka/ski-touring-svaneti, /ru/ski-touring-svaneti and /zh/ski-touring-svaneti (middleware.js).
import LandingPage, { landingMetadata } from '@/components/landing/LandingPage';

export function generateMetadata() {
  return landingMetadata('ski-touring-svaneti');
}

export default function Page() {
  return <LandingPage landing="ski-touring-svaneti" />;
}
