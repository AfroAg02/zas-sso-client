import { redirect as nextRedirect } from "next/navigation";
import { getAppUrl, getregisterCallbackUri, getSsoUrl } from "../init-config";
import { generateStateBase64Url } from "./crypto";
import { RETURN_TO_PARAM, sanitizeReturnTo } from "./return-to";

/**
 * Construye la URL de login SSO incluyendo un "state" aleatorio y el redirect de callback.
 *
 * Si se pasa `returnTo` (ruta relativa, p. ej. "/pedidos/123?tab=2"), se incrusta
 * en el propio redirect_uri (`/api/sso/callback?returnTo=...`). El login SSO postea
 * los tokens a ese redirect_uri tal cual, y el callback devuelve al usuario a esa ruta.
 */
export const getLoginUrl = (returnTo?: string | null) => {
  const state = generateStateBase64Url();
  const url = new URL(`${getSsoUrl()}`);
  url.searchParams.set("state", state);
  const callback = new URL(`${getAppUrl()}/api/sso/callback`);
  const safeReturnTo = sanitizeReturnTo(returnTo);
  if (safeReturnTo) callback.searchParams.set(RETURN_TO_PARAM, safeReturnTo);
  const redirectUri = callback.toString();
  const registerCallbackUri = getregisterCallbackUri();
  if (registerCallbackUri && registerCallbackUri !== "/") {
    url.searchParams.set(
      "register_callback_uri",
      `${getAppUrl()}${registerCallbackUri}`,
    );
  }
  url.searchParams.set("redirect_uri", redirectUri);
  return url.toString();
};

export type RedirectToLoginOptions = {
  /** Si true, tras el login se vuelve a la ruta actual (solo cliente) */
  preservePath?: boolean;
  /** Ruta explícita a la que volver tras el login (sirve también en server). Tiene prioridad sobre preservePath. */
  returnTo?: string;
  /** Usa replace() en vez de push/navigation normal (solo cliente) */
  replace?: boolean;
  /** @deprecated Ya no se usa: la ruta viaja dentro del redirect_uri como `returnTo`. */
  fromParamName?: string;
};

/**
 * Redirige al login tanto en entorno server (middleware / server component / route handler)
 * como en cliente (componentes con "use client").
 *
 * En server usa next/navigation.redirect (lanza excepción controlada para cortar render).
 * En cliente usa window.location.assign o replace según la opción.
 */
export function redirectToLogin(opts: RedirectToLoginOptions = {}) {
  const { preservePath = false, replace = false, returnTo } = opts;

  // La ruta actual solo se conoce en cliente (window)
  const currentPath =
    preservePath && typeof window !== "undefined"
      ? window.location.pathname + window.location.search
      : undefined;

  const loginUrl = getLoginUrl(returnTo ?? currentPath);

  if (typeof window === "undefined") {
    // Entorno server
    return nextRedirect(loginUrl);
  }

  if (replace) {
    window.location.replace(loginUrl);
  } else {
    window.location.assign(loginUrl);
  }
}
