import { createContext, useContext } from "react";
import { type Role, ROLES } from "./api";
import { useMe } from "./usePreferences";

/**
 * The role this account was last seen with on this device, kept so a later visit opens at once, already
 * laid out for what the person does, instead of waiting for the account to be read (`SetupGate`). It is
 * only ever a first guess: the account, once read, decides. Null for an account not seen set up here.
 */
const LastRoleContext = createContext<Role | null>(null);
export const LastRoleProvider = LastRoleContext.Provider;

const keyOf = (userId: string) => `eulen.role.${userId}`;

export function lastRole(userId: string): Role | null {
  try {
    const kept = window.localStorage.getItem(keyOf(userId));
    return ROLES.find((role) => role === kept) ?? null;
  } catch {
    // Storage refused: this visit waits for the account, as a first one does.
    return null;
  }
}

export function keepRole(userId: string, role: Role): void {
  try {
    window.localStorage.setItem(keyOf(userId), role);
  } catch {
    // Storage refused: the next visit waits for the account again.
  }
}

/** What the person does: as the account says, or as last seen until it is read. */
export function useRole(): Role | null {
  const me = useMe().data;
  const last = useContext(LastRoleContext);
  return me === undefined ? last : me.role;
}
