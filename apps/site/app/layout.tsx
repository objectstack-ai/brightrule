import './global.css';
import type { Metadata } from 'next';
import { Banner } from 'fumadocs-ui/components/banner';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { site } from '@/lib/site';
import { words } from '@/lib/words';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s | ${site.name}` },
  description: site.description + site.edition,
  openGraph: { siteName: site.name, type: 'website', locale: 'zh_CN' },
};

// The site is Chinese only, and its addresses carry no language. An English one will be added under /en; these addresses stay.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hans" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider
          // The index is a file that the browser loads when somebody opens the search.
          search={{ options: { type: 'static', api: '/api/search' } }}
          i18n={{ locale: 'zh-Hans', translations: words }}
        >
          {site.notice && <Banner className="bg-brand-deep text-balance text-white">{site.notice}</Banner>}
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
