import { CampaignDetailPage } from "@/features/whatsapp/components/campaign-detail-page";

export default function Page(props: PageProps<"/whatsapp/[id]">) {
  return <CampaignDetailPage params={props.params} />;
}
