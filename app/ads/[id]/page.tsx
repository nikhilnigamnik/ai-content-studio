import { CampaignPage } from "@/features/ads/components/campaign-page";

export default function Page(props: PageProps<"/ads/[id]">) {
  return <CampaignPage params={props.params} />;
}
