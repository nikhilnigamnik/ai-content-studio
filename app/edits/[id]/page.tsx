import { EditDetailPage } from "@/features/edit-plan/components/edit-detail-page";

export default function Page({ params }: PageProps<"/edits/[id]">) {
  return <EditDetailPage params={params} />;
}
