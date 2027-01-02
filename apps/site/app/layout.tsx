import '@fontsource-variable/archivo/wdth.css';
import './global.css';
import type { Metadata } from 'next';
import { Document } from '@/components/document';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { siteName: site.name, type: 'website', locale: 'zh_CN', images: [{ url: '/og.png', width: 1200, height: 630, alt: '明规：制度上的事，直接问。' }] },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <Document>{children}</Document>;
}
