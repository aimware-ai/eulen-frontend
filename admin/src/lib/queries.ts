import { QueryClient, queryOptions } from "@tanstack/react-query";
import { z } from "../../../src/lib/api/zod";
import { AdminError, change, get, readSession } from "./api";
import {
  accountSchema,
  accountSummarySchema,
  announcementSchema,
  institutionChangeSchema,
  institutionDetailSchema,
  institutionSchema,
  issuedKeysSchema,
  type PaidTier,
  pictureChangeSchema,
  pictureSchema,
  planChangeSchema,
  provisionedSchema,
  quoteSchema,
  standingChangeSchema,
  standingSchema,
  withdrawalSchema,
} from "./schemas";

/** Reads try twice more when no answer came; anything the API said is final. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failures, error) =>
          failures < 2 && error instanceof AdminError && error.kind === "no_answer",
        // Two people run Eulen: what one did shows to the other when they come back to the page.
        staleTime: 10_000,
      },
    },
  });
}

const id = encodeURIComponent;

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: readSession,
  staleTime: Number.POSITIVE_INFINITY,
});

/** Shows the door. What was read under the session goes with it, and nothing stays on this device. */
export function leaveSession(queryClient: QueryClient): void {
  queryClient.setQueryData(sessionQuery.queryKey, null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
}

/* ---------- Accounts ---------- */

export const findAccounts = (email: string) =>
  get(`/accounts?${new URLSearchParams({ email }).toString()}`, z.array(accountSummarySchema));

export const accountQuery = (userId: string) =>
  queryOptions({
    queryKey: ["account", userId, "overview"],
    queryFn: () => get(`/accounts/${id(userId)}`, accountSchema),
  });

export const standingQuery = (userId: string) =>
  queryOptions({
    queryKey: ["account", userId, "standing"],
    queryFn: () => get(`/accounts/${id(userId)}/standing`, standingSchema),
  });

export const pictureQuery = (userId: string) =>
  queryOptions({
    queryKey: ["account", userId, "picture"],
    queryFn: () => get(`/accounts/${id(userId)}/picture`, pictureSchema),
  });

export const givePlan = (
  userId: string,
  grant: { tier: PaidTier; expires_at: string | null; evidence: string },
) => change("POST", `/accounts/${id(userId)}/plan/grant`, grant, planChangeSchema);

export const endGrant = (userId: string, evidence: string) =>
  change("POST", `/accounts/${id(userId)}/plan/grant/revoke`, { evidence }, planChangeSchema);

export const stopRenewal = (userId: string, evidence: string) =>
  change("POST", `/accounts/${id(userId)}/plan/renewal/stop`, { evidence }, planChangeSchema);

export const shutOut = (
  userId: string,
  act: "suspend" | "close",
  body: { evidence: string; reason: { en: string; ar: string } },
) => change("POST", `/accounts/${id(userId)}/standing/${act}`, body, standingChangeSchema);

export const reopen = (userId: string, evidence: string) =>
  change("POST", `/accounts/${id(userId)}/standing/reopen`, { evidence }, standingChangeSchema);

export const changePicture = (
  userId: string,
  act: "remove" | "suspend" | "restore",
  evidence: string,
) => change("POST", `/accounts/${id(userId)}/picture/${act}`, { evidence }, pictureChangeSchema);

/* ---------- Institutions ---------- */

export const institutionsQuery = queryOptions({
  queryKey: ["institutions"],
  queryFn: () => get("/institutions", z.array(institutionSchema)),
});

export const institutionQuery = (institutionId: string) =>
  queryOptions({
    queryKey: ["institution", institutionId],
    queryFn: () => get(`/institutions/${id(institutionId)}`, institutionDetailSchema),
  });

export const quoteQuery = (seats: number, tier: PaidTier) =>
  queryOptions({
    queryKey: ["quote", tier, seats],
    queryFn: () =>
      get(
        `/institutions/quote?${new URLSearchParams({ seats: String(seats), tier }).toString()}`,
        quoteSchema,
      ),
    staleTime: Number.POSITIVE_INFINITY,
  });

export const openInstitution = (body: {
  institution_id: string;
  name: string;
  tier: PaidTier;
  seats: number;
  discount: number | null;
  paid_through: string;
  stripe_customer_id: string | null;
  evidence: string;
}) => change("POST", "/institutions", body, provisionedSchema);

export const addSeats = (
  institutionId: string,
  body: { seats: number; discount: number | null; evidence: string },
) => change("PUT", `/institutions/${id(institutionId)}/seats`, body, issuedKeysSchema);

/** New keys for every unused seat, or only for those one entry of its record added (`event_id`). */
export const replaceKeys = (
  institutionId: string,
  body: { event_id: string | null; evidence: string },
) => change("POST", `/institutions/${id(institutionId)}/keys`, body, issuedKeysSchema);

export const renewInstitution = (
  institutionId: string,
  body: { paid_through: string; evidence: string },
) => change("POST", `/institutions/${id(institutionId)}/renew`, body, institutionChangeSchema);

export const lapseInstitution = (institutionId: string, evidence: string) =>
  change("POST", `/institutions/${id(institutionId)}/lapse`, { evidence }, institutionChangeSchema);

export const nameAdmin = (institutionId: string, body: { email: string; evidence: string }) =>
  change("PUT", `/institutions/${id(institutionId)}/admin`, body, institutionChangeSchema);

/* ---------- Announcements ---------- */

export const announcementsQuery = queryOptions({
  queryKey: ["announcements"],
  queryFn: () => get("/announcements", z.array(announcementSchema)),
});

export const publish = (body: {
  title_en: string;
  title_ar: string;
  body_en: string | null;
  body_ar: string | null;
  evidence: string;
}) => change("POST", "/announcements", body, announcementSchema);

export const withdraw = (announcementId: string, evidence: string) =>
  change("POST", `/announcements/${id(announcementId)}/withdraw`, { evidence }, withdrawalSchema);
