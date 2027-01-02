'use client';

import { Banner } from 'fumadocs-ui/components/banner';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { notice } from '@/.collected/home.json';

// Fumadocs 自带的界面文字是英文，这里换成中文。
const words = {
  'Search(search trigger)': '搜索',
  'Open Search(search trigger)(aria-label)': '打开搜索',
  'Search(search dialog)': '搜索',
  'Close Search(search dialog)(aria-label)': '关闭搜索',
  'No results found(search dialog)': '没有找到',
  'Search failed(search dialog)': '搜索失败',
  'Toggle Menu(mobile menu)(aria-label)': '打开或关闭菜单',
  'Toggle Theme(theme switcher)(aria-label)': '切换浅色和深色',
  'Light(theme switcher)(aria-label)': '浅色',
  'Dark(theme switcher)(aria-label)': '深色',
  'System(theme switcher)(aria-label)': '跟随系统',
  'On this page(table of contents)': '本页内容',
  'No Headings(table of contents)': '本页没有小标题',
  'Next Page(pagination)': '下一页',
  'Previous Page(pagination)': '上一页',
  'Open Sidebar(sidebar)(aria-label)': '打开目录',
  'Close Sidebar(sidebar)(aria-label)': '关闭目录',
  'Close Sidebar(aria-label)': '关闭目录',
  'Collapse Sidebar(sidebar)(aria-label)': '收起目录',
  'Show Sidebar(sidebar)': '显示目录',
  'Hide Sidebar(sidebar)': '隐藏目录',
  'Copy Text(code block)(aria-label)': '复制',
  'Copied Text(code block)(aria-label)': '已复制',
  'Copy Anchor Link(heading anchor)(aria-label)': '复制这一节的链接',
  'Copied Anchor Link(heading anchor)(aria-label)': '已复制链接',
  'Layout Tab(layout tab trigger)': '文档分类',
  'Skip to Content(skip link)': '跳到正文',
};

export function Document({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hans" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider
          // 搜索用的索引是一个静态文件，打开搜索时才下载。
          search={{ options: { type: 'static', api: '/api/search' } }}
          i18n={{ locale: 'zh-Hans', translations: words }}
        >
          {/* 每一页都有，关不掉。README 顶部的预览版提示去掉之后才消失。 */}
          {notice && <Banner className="bg-[#0c3b35] text-white">当前为预览版。可以试用，请先不要用它管理实际的制度。</Banner>}
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
