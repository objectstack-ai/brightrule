import type { Metadata } from 'next';
import Link from 'next/link';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { baseOptions } from '@/lib/layout';

export const metadata: Metadata = { title: '没有这一页' };

export default function NotFound() {
  return (
    <HomeLayout {...baseOptions} links={[{ text: '文档', url: '/docs' }]}>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-24">
        <h1 className="display text-4xl">没有这一页</h1>
        <p className="mt-6 text-fd-muted-foreground">
          地址可能写错了，或者这一页已经移走。可以从<Link href="/docs" className="font-medium text-brand underline-offset-4 hover:underline">文档首页</Link>找起。
        </p>
      </main>
    </HomeLayout>
  );
}
