import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { released, version } from '@/.collected/version.json';
import { baseOptions } from '@/lib/layout';
import { source } from '@/lib/source';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <DocsLayout
      tree={source.getPageTree()}
      tabMode="top"
      {...baseOptions}
      sidebar={{ footer: <p className="pt-2 text-sm text-fd-muted-foreground">{released ? `明规 ${version} 的文档` : '开发中的版本，尚未发版'}</p> }}
    >
      {children}
    </DocsLayout>
  );
}
