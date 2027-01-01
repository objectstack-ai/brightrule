import type { Metadata } from 'next';
import Link from 'next/link';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { Mark } from '@/components/logo';
import { baseOptions } from '@/lib/layout';
import { site } from '@/lib/site';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default function Page() {
  return (
    <HomeLayout {...baseOptions} links={[{ text: '文档', url: '/docs' }]}>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 text-[17px] leading-relaxed">
        <header className="grid items-center gap-12 py-16 md:grid-cols-[1fr_auto] md:py-28">
          <div>
            <h1 className="display text-[2.6rem] md:text-7xl">
              <span className="block">制度上的事，</span>
              <span className="block"><span className="lit">直接问。</span></span>
            </h1>
            <p className="mt-8 max-w-2xl text-lg text-fd-muted-foreground md:text-xl">明规是开源的集团制度管理应用。{site.description}</p>
            <p className="mt-6 max-w-2xl border-l-2 border-brand pl-4 text-fd-muted-foreground">{site.edition}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/docs/try" className="rounded-md border border-transparent bg-brand px-5 py-3 font-semibold text-fd-background hover:opacity-90">用示例集团试用</Link>
              <Link href="/docs" className="rounded-md border px-5 py-3 font-semibold hover:bg-fd-accent">阅读文档</Link>
              <a href={site.github} className="rounded-md border px-5 py-3 font-semibold hover:bg-fd-accent">源代码</a>
            </div>
          </div>
          <Mark tile className="size-64 max-md:hidden lg:size-80" />
        </header>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-sm text-fd-muted-foreground">
          <span>© 2026 ObjectStack AI LLC</span>
          <a href="https://www.gnu.org/licenses/agpl-3.0.html" className="hover:text-fd-foreground">AGPL-3.0 许可证</a>
          <Link href="/docs" className="hover:text-fd-foreground">文档</Link>
          <a href={site.github} className="hover:text-fd-foreground">源代码</a>
          <a href={`${site.github}/issues`} className="hover:text-fd-foreground">报告问题</a>
          <a href="https://objectstack.ai" className="hover:text-fd-foreground md:ml-auto">基于 ObjectStack 构建</a>
        </div>
      </footer>
    </HomeLayout>
  );
}
