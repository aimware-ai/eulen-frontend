import { createContext, type ReactNode, use } from "react";
import { useStore } from "zustand";
import type { Auth, SessionState } from "./auth";

const AuthContext = createContext<Auth | null>(null);

/** Makes the sign-in layer available to the screens below it. */
export function AuthProvider({ auth, children }: { auth: Auth; children: ReactNode }) {
  return <AuthContext value={auth}>{children}</AuthContext>;
}

/** The sign-in layer the nearest `AuthProvider` holds. */
export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (auth === null) throw new Error("useAuth needs an <AuthProvider> above it.");
  return auth;
}

/** The signed-in state, re-rendering when it changes. */
export function useSession(): SessionState {
  return useStore(useAuth().session);
}
