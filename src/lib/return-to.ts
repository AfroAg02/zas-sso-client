/** Nombre del query param (dentro del redirect_uri) que lleva la ruta original. */
export const RETURN_TO_PARAM = "returnTo";

/** Rutas a las que nunca se vuelve tras el login (evita bucles con el callback). */
const BLOCKED_PREFIXES = ["/api/sso/"];

/**
 * Normaliza la ruta a la que volver tras el login.
 *
 * Solo acepta rutas relativas del mismo origin ("/pedidos/123?tab=2").
 * Rechaza URLs absolutas, protocol-relative ("//evil.com"), backslashes
 * ("/\\evil.com") y caracteres de control, para que no sirva como open redirect.
 * Devuelve null si la ruta no es válida o no aporta nada ("/").
 */
export function sanitizeReturnTo(value?: string | null): string | null {
  if (!value) return null;
  const path = value.trim();
  if (!path.startsWith("/")) return null;
  if (path.startsWith("//") || path.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(path)) return null;
  if (path === "/") return null;
  if (BLOCKED_PREFIXES.some((p) => path.startsWith(p))) return null;
  return path;
}
