import Link from 'next/link';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { notice } from '@/.collected/home.json';
import { sizeOf } from '@/lib/image';
import { baseOptions } from '@/lib/layout';
import { site } from '@/lib/site';

const more = 'font-medium text-hot underline-offset-4 hover:underline';
const card = 'rounded-xl border bg-fd-card p-6';
const quiet = 'text-fd-muted-foreground';

/** 一节。标题的次序：页面标题是 h1，每节是 h2，卡片是 h3。 */
function Section({ id, title, intro, children }: { id: string; title: string; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t py-14 md:py-20">
      <h2 className="display text-3xl md:text-4xl">{title}</h2>
      <p className={`mt-4 mb-10 max-w-3xl ${quiet}`}>{intro}</p>
      {children}
    </section>
  );
}

/** 一张截图。整个桌面界面在手机上看不清，所以手机上换成明规自己的手机界面（`phone`）。 */
function Screen({ name, alt, phone = false, first = false }: { name: string; alt: string; phone?: boolean; first?: boolean }) {
  const small = `/home/${name}-phone.webp`;
  const src = `/home/${name}.webp`;
  return (
    <picture>
      {phone && <source media="(max-width: 767px)" srcSet={small} {...sizeOf(small)} />}
      <img className="screen" src={src} alt={alt} {...sizeOf(src)} loading={first ? 'eager' : 'lazy'} />
    </picture>
  );
}

const rules = [
  ['集团制度', '集团和所有下属单位的员工都能看。'],
  ['公司制度', '只有本公司和它的下级单位能看。'],
  ['平级单位', '互相看不到。搜索不到，用链接也打不开。'],
  ['AI', '按提问人的权限读制度，员工看不到的，AI 也读不到。在应用里提问要用 ObjectOS 企业版。'],
];

const ways = [
  ['大类', '治理、经营管理、党工纪三类。'],
  ['分类', '财务、人力资源、安全环保等十二类。'],
  ['层级', '一级、二级、三级，一级效力最高。'],
  ['生效日期', '按日期范围筛选，或者按先后排序。'],
];

const works = [
  ['制度库', '筛选、搜索，读正文、附件和原件。'],
  ['按单位分开查看', '平级单位的制度互相看不到。'],
  ['制度台账', '录入、发布、修订和废止制度。'],
  ['外部法规', '录入国家、省、市的规定，供员工查阅。'],
  ['制度意见', '登记、讨论，给出处理结果。'],
  ['问制度', '向 AI 提问，答复注明出处。要用 ObjectOS 企业版。'],
];

const missing = [
  ['审批发布', '现在改了状态就立即生效，请先在线下走完审批。'],
  ['会签', '几个部门一起审核同一份制度。'],
  ['阅读确认', '员工确认已经读过某份制度。'],
  ['企业微信和钉钉入口', '现在用浏览器打开。'],
  ['AI 诊断', '制度页上有这个按钮，现在只提示「功能建设中」。'],
];

function List({ title, items }: { title: string; items: string[][] }) {
  return (
    <div className={card}>
      <h3 className="text-xl font-semibold">{title}</h3>
      <dl className="mt-3">
        {items.map(([name, what]) => (
          <div key={name} className="border-t py-3 first:border-t-0">
            <dt className="font-semibold">{name}</dt>
            <dd className={quiet}>{what}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** 首页。文字直接写在这里；预览版的提示来自 README 顶部的引用。 */
export function Home() {
  return (
    <HomeLayout {...baseOptions} links={[{ text: '文档', url: '/docs' }]}>
      <main className="mx-auto w-full max-w-6xl px-5 text-[17px] leading-relaxed">
        <header className="pt-12 pb-14 md:pt-20 md:pb-20">
          <h1 className="display max-w-4xl text-[2.6rem] md:text-7xl">
            <span className="block">制度上的事，</span>
            <span className="block">
              <mark className="marked">直接问。</mark>
            </span>
          </h1>
          <div className="mt-7 grid gap-x-12 gap-y-6 md:grid-cols-[3fr_2fr]">
            <div>
              <p className={`text-lg md:text-xl ${quiet}`}>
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
            </div>
            <div className={`space-y-4 border-l-2 border-hot pl-4 text-base ${quiet}`}>
              <p>在应用里提问要用 ObjectOS 企业版。社区版没有自带的聊天，可以看制度库、维护制度。</p>
              {notice && (
                <p>
                  {notice} <a className={more} href="#status">哪些能用，哪些还没有做</a>
                </p>
              )}
            </div>
          </div>
          <figure className="mt-12">
            <Screen name="policy" phone first alt="在明规里打开示例集团的《差旅费报销管理办法》，正在看制度正文，条文按章和条排列。" />
            <figcaption className={`mt-3 text-base ${quiet}`}>
              员工打开一份制度，直接读到正文。本页的截图都来自运行中的明规，制度和单位是虚构的「示例集团」。
            </figcaption>
          </figure>
        </header>

        <Section
          id="visibility"
          title="谁能看到什么"
          intro="同一件事，集团和各家公司的规定常常不一样。员工看到本公司和上级单位的制度，看不到平级公司的，不会拿错。"
        >
          <div className="grid items-start gap-10 md:grid-cols-[2fr_3fr]">
            <div>
              <dl>
                {rules.map(([name, what]) => (
                  <div key={name} className="border-t py-4 first:border-t-0 first:pt-0">
                    <dt className="font-semibold">{name}</dt>
                    <dd className={quiet}>{what}</dd>
                  </div>
                ))}
              </dl>
              <p className={`border-t pt-4 text-base ${quiet}`}>这些规则不用逐份设置：导入制度后，系统管理员运行一次脚本，就为每家单位建好；以后哪家单位第一次录入制度，再运行一次。</p>
              <Link href="/docs/staff/library" className={`mt-4 inline-block ${more}`}>员工怎样查制度</Link>
            </div>
            <div>
              <p className="mb-4 font-semibold">两位员工都搜「差旅费」</p>
              <div className="grid gap-8 sm:grid-cols-2 sm:gap-5">
                <figure>
                  <Screen name="unit-a" alt="示例甲公司的员工搜「差旅费」，结果有 6 份，来自示例集团和示例甲公司，其中有示例甲公司自己的《差旅费报销管理办法》。" />
                  <figcaption className={`mt-3 text-base ${quiet}`}>示例甲公司的周敏：看到集团的和甲公司的。</figcaption>
                </figure>
                <figure>
                  <Screen name="unit-c" alt="示例丙公司的员工搜「差旅费」，结果有 5 份，来自示例集团和示例丙公司，没有示例甲公司的制度。" />
                  <figcaption className={`mt-3 text-base ${quiet}`}>示例丙公司的陈立：看到集团的和丙公司的，没有甲公司的。</figcaption>
                </figure>
              </div>
            </div>
          </div>
        </Section>

        <Section
          id="library"
          title="制度库"
          intro="已发布的制度都在一张表里。用下面四项缩小范围，也可以搜索制度名称、文号，或者正文里的词。"
        >
          <dl className="mb-8 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            {ways.map(([name, what]) => (
              <div key={name}>
                <dt className="font-semibold">{name}</dt>
                <dd className={quiet}>{what}</dd>
              </div>
            ))}
          </dl>
          <figure>
            <Screen name="library" phone alt="制度库里只看财务管理类，列出示例集团和示例甲公司的 9 份制度。" />
            <figcaption className={`mt-3 text-base ${quiet}`}>只看「财务管理类」。同名的制度，看「所属单位」就能分清。</figcaption>
          </figure>
          <p className={`mt-8 max-w-3xl ${quiet}`}>
            <strong className="font-semibold text-fd-foreground">外部法规也在这里。</strong>很多制度写着「按国家规定执行」。把国家、省、市的规定录进来，员工就能在制度库里一起查到。
          </p>
        </Section>

        <Section
          id="maintain"
          title="制度办怎么维护"
          intro="给制度办的同事分配「制度管理员」权限，他们的菜单里就多出「制度维护」，下面有三项。员工看不到这些。"
        >
          <div className="space-y-14">
            <div className="grid items-start gap-x-10 gap-y-6 md:grid-cols-[2fr_3fr]">
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold">制度台账</h3>
                  <p className={`mt-2 ${quiet}`}>
                    全部制度都在这里，包括草稿和已废止的。新建制度，上传原件和附件，再发布、修订或废止。发布后，所属单位和它的下级单位就能看到；废止后，员工不再看到。
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold">外部法规</h3>
                  <p className={`mt-2 ${quiet}`}>单独列出国家、省、市的规定，方便定期核对。它们不属于哪一家单位，发布后各单位的员工都能看到。</p>
                </div>
                <Link href="/docs/admin/policies" className={`inline-block ${more}`}>录入、修订和废止制度</Link>
              </div>
              <Screen name="register" phone alt="制度台账，共 100 份制度，按制度编号排列，其中有一份草稿《远程办公管理办法》。" />
            </div>
            <div className="grid items-start gap-x-10 gap-y-6 md:grid-cols-[2fr_3fr]">
              <div>
                <h3 className="text-xl font-semibold">制度意见</h3>
                <p className={`mt-2 ${quiet}`}>
                  哪份制度的哪一条有问题，登记在这里。指定处理人，讨论之后采纳、忽略，或者标为重复。员工现在不能自己提交，由制度管理员代为登记。
                </p>
                <Link href="/docs/admin/suggestions" className={`mt-4 inline-block ${more}`}>处理制度意见</Link>
              </div>
              <Screen name="opinions" phone alt="制度意见列表，有两条关于《差旅费报销管理办法》的意见，分别针对第八条和第十一条。" />
            </div>
          </div>
        </Section>

        <Section id="status" title="功能和进度" intro="明规现在是预览版。现在能用什么，还缺什么，都列在这里。">
          <div className="grid items-start gap-6 md:grid-cols-2">
            <List title="现在能用的" items={works} />
            <List title="还没有做的" items={missing} />
          </div>
          <Link href="/docs/what" className={`mt-6 inline-block ${more}`}>明规能做什么</Link>
        </Section>

        <Section
          id="open-source"
          title="开源"
          intro="明规的全部源代码都公开，按标准的 AGPL-3.0 许可证授权，不附加例外条款。"
        >
          <div className="grid gap-6 md:grid-cols-3">
            <div className={card}>
              <h3 className="font-semibold">看源代码</h3>
              <p className={`mt-2 mb-3 ${quiet}`}>代码、问题和改动记录都在 GitHub 上。</p>
              <a href={site.github} className={more}>objectstack-ai/brightrule</a>
            </div>
            <div className={card}>
              <h3 className="font-semibold">先在电脑上试</h3>
              <p className={`mt-2 mb-3 ${quiet}`}>四条命令启动，自带示例集团的 100 份虚构制度。</p>
              <Link href="/docs/try" className={more}>用示例集团试用</Link>
            </div>
            <div className={card}>
              <h3 className="font-semibold">许可证</h3>
              <p className={`mt-2 mb-3 ${quiet}`}>可以使用、修改和再分发。要遵守的条件，以许可证原文为准。</p>
              <a href={`${site.github}/blob/main/LICENSE`} className={more}>AGPL-3.0 原文</a>
            </div>
          </div>
        </Section>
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
