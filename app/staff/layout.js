import { NO_INDEX } from '@/lib/seo';

export const metadata = { title: 'Calendar', ...NO_INDEX };

export default function Layout({ children }) {
  return children;
}
