import { ImageDetailPage } from "@/features/images/components/image-detail-page";

export default function Page(props: PageProps<"/images/[id]">) {
  return <ImageDetailPage params={props.params} />;
}
