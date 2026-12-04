import { CalendarPage } from "@/features/publishing/components/calendar-page";

export default function Page(props: PageProps<"/publish/calendar">) {
  return <CalendarPage searchParams={props.searchParams as Promise<{ month?: string }>} />;
}
