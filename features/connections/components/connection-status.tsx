import { connection } from "next/server";

import type { OAuthProvider } from "@/config/integrations";
import { ROUTES } from "@/config/routes";

import { redirectUri } from "../oauth";
import { getConnection, type ConnectionProvider } from "../service";
import { ConnectionPanel } from "./connection-panel";

interface ConnectionStatusProps {
  provider: ConnectionProvider;
  oauthProvider?: OAuthProvider;
}

export async function ConnectionStatus({ provider, oauthProvider }: ConnectionStatusProps) {
  await connection();
  const status = getConnection(provider);
  return (
    <ConnectionPanel
      provider={provider}
      account={status?.account ?? null}
      expiresAt={status?.expiresAt ?? null}
      connectHref={oauthProvider ? ROUTES.oauthStart(oauthProvider) : undefined}
      redirectUri={oauthProvider ? redirectUri(oauthProvider) : undefined}
    />
  );
}

export function connectionPanels() {
  return {
    google: <ConnectionStatus provider="google" oauthProvider="google" />,
    linkedin: <ConnectionStatus provider="linkedin" oauthProvider="linkedin" />,
    meta: <ConnectionStatus provider="meta" />,
    threads: <ConnectionStatus provider="threads" />,
    cloudflare: <ConnectionStatus provider="cloudflare" />,
  };
}
