import { EventDetailPage } from "@/features/events/components/event-detail-page";

export default function Page(props: PageProps<"/events/[id]">) {
  return <EventDetailPage params={props.params} />;
}
