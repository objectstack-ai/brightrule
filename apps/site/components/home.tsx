import Link from 'next/link';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { notice } from '@/.collected/home.json';
import { baseOptions } from '@/lib/layout';
import { site } from '@/lib/site';

const more = 'font-medium text-hot underline-offset-4 hover:underline';

/** 首页。文字直接写在这里；预览版的提示来自 README 顶部的引用。 */
export function Home() {
  return (
    <HomeLayout {...baseOptions} links={[{ text: '文档', url: '/docs' }]}>
      <main className="mx-auto w-full max-w-6xl px-5 text-[17px] leading-relaxed">
        <header className="pt-16 pb-20 md:pt-28 md:pb-32">
          <h1 className="display max-w-4xl text-[2.6rem] md:text-7xl">
            <span className="block">制度上的事，</span>
            <span className="block">
              <mark className="marked">直接问。</mark>
            </span>
          </h1>
          <p className="mt-7 max-w-2xl text-lg text-fd-muted-foreground md:text-xl">
            明规是开源的集团制度管理应用。员工用自己的话提问，AI 只依据本人有权查看的已发布制度作答，并注明出处。部署在你自己的服务器上。
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/docs/try" className="rounded-md bg-fd-foreground px-5 py-3 font-semibold text-fd-background hover:opacity-90">
              在你的电脑上试用
            </Link>
            <Link href="/docs" className="rounded-md border px-5 py-3 font-semibold hover:bg-fd-accent">
              阅读文档
            </Link>
          </div>
          <p className="mt-4 text-base text-fd-muted-foreground">在应用里提问要用 ObjectOS 企业版。社区版没有自带的聊天，可以看制度库、维护制度。</p>
          {notice && (
            <p className="mt-10 max-w-2xl border-l-2 border-hot pl-4 text-fd-muted-foreground">
              {notice} <Link className={more} href="/docs/what">哪些能用，哪些还没有做</Link>
            </p>
          )}
        </header>
      </main>
      <footer className="mt-auto border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-sm text-fd-muted-foreground">
          <span>明规 BrightRule，AGPL-3.0，© 2026 ObjectStack AI LLC</span>
          <Link href="/docs">文档</Link>
          <a href={site.github}>源代码</a>
          <a href={`${site.github}/issues`}>提问题和建议</a>
          <a href="https://objectstack.ai" className="md:ml-auto">基于 ObjectStack 构建</a>
        </div>
      </footer>
    </HomeLayout>
  );
}
