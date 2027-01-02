import { metadataOf, Page } from '@/components/docs';
import { source } from '@/lib/source';

export default Page;
export const dynamicParams = false;
export const generateStaticParams = () => source.generateParams();
export const generateMetadata = metadataOf;
