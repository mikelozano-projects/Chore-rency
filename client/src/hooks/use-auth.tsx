import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { PublicUser } from "@shared/schema";
import { queryClient } from "@/lib/queryClient";

const sessionKey = [api.auth.session.path];

export async function authRequest<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, body === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || "Could not connect to Chore-rency. Try again.");
  }
  return res.status === 204 ? undefined as T : res.json();
}

async function setSession(user: PublicUser | null) {
  await queryClient.cancelQueries();
  queryClient.removeQueries({ predicate: query => query.queryKey[0] !== api.auth.session.path &&
    query.queryKey[0] !== api.auth.users.path });
  queryClient.setQueryData(sessionKey, user);
}

export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => fetch(api.auth.session.path, { signal }).then(async res => {
      if (!res.ok) throw new Error("Could not check your session.");
      return res.json() as Promise<PublicUser | null>;
    }),
    staleTime: 0,
  });
}

export function useUsers() {
  return useQuery({
    queryKey: [api.auth.users.path],
    queryFn: () => authRequest<PublicUser[]>(api.auth.users.path),
  });
}

export function useLogin() {
  return useMutation({
    mutationFn: (input: { username: string; password?: string }) =>
      authRequest<PublicUser>(api.auth.login.path, input),
    onSuccess: setSession,
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: () => authRequest<void>(api.auth.logout.path, {}),
    onSuccess: () => setSession(null),
  });
}

export function usePasskeyUnlock() {
  return useMutation({
    mutationFn: async (username: string) => {
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const optionsJSON = await authRequest<Parameters<typeof startAuthentication>[0]["optionsJSON"]>(
        api.auth.passkeys.unlockOptions, { username },
      );
      const credential = await startAuthentication({ optionsJSON });
      return authRequest<PublicUser>(api.auth.passkeys.unlockVerify, credential);
    },
    onSuccess: setSession,
  });
}

export function usePasskeyRegistration() {
  return useMutation({
    mutationFn: async () => {
      const { startRegistration } = await import("@simplewebauthn/browser");
      const optionsJSON = await authRequest<Parameters<typeof startRegistration>[0]["optionsJSON"]>(
        api.auth.passkeys.registerOptions, {},
      );
      const credential = await startRegistration({ optionsJSON });
      return authRequest<{ registered: boolean }>(api.auth.passkeys.registerVerify, credential);
    },
  });
}

export function supportsPasskeys() {
  return window.isSecureContext && typeof window.PublicKeyCredential !== "undefined";
}
