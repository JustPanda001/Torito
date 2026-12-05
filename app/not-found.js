import NotFoundView from '@/components/NotFoundView';

// its own tab and search title, not the home page's
export const metadata = {
  title: { absolute: 'Page not found · MTANI' },
  robots: { index: false },
};

export default function NotFound() {
  return <NotFoundView kind="page" />;
}
