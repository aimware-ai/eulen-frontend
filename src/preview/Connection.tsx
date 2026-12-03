import { type FormEvent, type ReactNode, useState } from "react";
import { Button } from "../components/button";
import { Input } from "../components/input";
import type { MessageId } from "../lib/i18n/messages";
import { ApiProvider, type ApiClient, createApiClient, createQueryClient } from "../lib/api";
import { useT } from "./Specimen";

interface Connected {
  client: ApiClient;
  queryClient: ReturnType<typeof createQueryClient>;
}

/** A form field's text, trimmed. */
function text(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Whether `value` is an absolute http(s) address. */
function isServerAddress(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Runs a real feature against a real `eulen-backend`: until the app has sign-in, an access token for
 * the account is pasted here. It is held in this component's memory only, never stored or logged, and
 * is gone when the page closes; the playground is not part of a production build. Once connected,
 * `children` render inside an `ApiProvider` for that server and account.
 */
export function Connection({ connect, children }: { connect: MessageId; children: ReactNode }) {
  const t = useT();
  const [connection, setConnection] = useState<Connected | null>(null);
  const [errors, setErrors] = useState<{ address?: string; token?: string }>({});

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const address = text(form.get("address"));
    const token = text(form.get("token"));
    const found = {
      ...(isServerAddress(address) ? {} : { address: t("connection.addressMissing") }),
      ...(token === "" ? { token: t("connection.tokenMissing") } : {}),
    };
    setErrors(found);
    if (found.address !== undefined || found.token !== undefined) return;
    setConnection({
      client: createApiClient({
        baseUrl: address,
        tokens: {
          getAccessToken: () => Promise.resolve(token),
          // A pasted token cannot be refreshed: when it expires, the requests are signed out.
          refreshAccessToken: () => Promise.resolve(null),
        },
        language: () => document.documentElement.lang,
      }),
      queryClient: createQueryClient(),
    });
  };

  if (connection !== null) {
    return (
      <div className="pg-connection">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            // Forgetting the cache frees what it held, the pictures' blob: addresses among them.
            connection.queryClient.clear();
            setConnection(null);
          }}
        >
          {t("connection.disconnect")}
        </Button>
        <ApiProvider client={connection.client} queryClient={connection.queryClient}>
          {children}
        </ApiProvider>
      </div>
    );
  }

  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <Input
        label={t("connection.address")}
        name="address"
        type="url"
        dir="ltr"
        autoComplete="off"
        required
        onValueChange={() => setErrors(({ token }) => (token === undefined ? {} : { token }))}
        {...(errors.address === undefined ? {} : { error: errors.address })}
      />
      <Input
        label={t("connection.token")}
        name="token"
        type="password"
        dir="ltr"
        autoComplete="off"
        required
        onValueChange={() => setErrors(({ address }) => (address === undefined ? {} : { address }))}
        {...(errors.token === undefined ? {} : { error: errors.token })}
      />
      <Button type="submit" variant="primary">
        {t(connect)}
      </Button>
    </form>
  );
}
