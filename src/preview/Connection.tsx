import { Link } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "../components/button";
import { ApiProvider, type ApiClient, createApiClient, createQueryClient } from "../lib/api";
import { useAuth, useSession } from "../lib/auth";
import type { MessageId } from "./messages";
import { useT } from "./Specimen";

interface Connected {
  client: ApiClient;
  queryClient: ReturnType<typeof createQueryClient>;
}

/**
 * Runs a real feature against `eulen-backend` with the account signed in to Eulen in this browser:
 * the app's own sign-in session (`src/lib/auth`) supplies and refreshes the token, and the API address
 * is the build's own (`VITE_API_URL`), so the playground handles no credential of its own
 * (FRONTEND_TECH_STACK.md §8.2, "Where tokens live"). Signed out, it offers sign-in, which returns here.
 * Once connected, `children` render inside an `ApiProvider` for that account; signing out, here or in
 * another tab, disconnects it.
 */
export function Connection({ connect, children }: { connect: MessageId; children: ReactNode }) {
  const t = useT();
  const auth = useAuth();
  const session = useSession();
  const [connection, setConnection] = useState<Connected | null>(null);
  const current = useRef<Connected | null>(null);
  const signedIn = session.status === "signed_in";

  // A session that ends, here or in another tab, ends the connection with it. Forgetting the cache
  // frees what it held, the pictures' blob: addresses among them.
  useEffect(
    () =>
      auth.onSignOut(() => {
        current.current?.queryClient.clear();
        current.current = null;
        setConnection(null);
      }),
    [auth],
  );

  const disconnect = () => {
    current.current?.queryClient.clear();
    current.current = null;
    setConnection(null);
  };

  if (connection !== null && signedIn) {
    return (
      <div className="pg-connection">
        <Button variant="outline" size="sm" onClick={disconnect}>
          {t("connection.disconnect")}
        </Button>
        <ApiProvider client={connection.client} queryClient={connection.queryClient}>
          {children}
        </ApiProvider>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="pg-form">
        <p>{t("connection.signedOut")}</p>
        <ButtonLink
          variant="primary"
          render={<Link to="/sign-in" search={{ next: "/preview" }} />}
          href="/sign-in?next=%2Fpreview"
        >
          {t("connection.signIn")}
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="pg-form">
      <Button
        variant="primary"
        onClick={() => {
          current.current = {
            client: createApiClient({
              baseUrl: import.meta.env.VITE_API_URL,
              tokens: auth.tokens,
              language: () => document.documentElement.lang,
            }),
            queryClient: createQueryClient(),
          };
          setConnection(current.current);
        }}
      >
        {t(connect)}
      </Button>
    </div>
  );
}
