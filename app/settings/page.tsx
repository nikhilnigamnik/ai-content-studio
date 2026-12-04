import { ConnectionNotice } from "@/features/connections/components/connection-notice";
import { connectionPanels } from "@/features/connections/components/connection-status";
import { SettingsPage } from "@/features/settings/components/settings-page";

export default function Page() {
  return <SettingsPage connectionPanels={connectionPanels()} notice={<ConnectionNotice />} />;
}
