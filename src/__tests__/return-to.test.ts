import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../services/server-actions", () => ({
  authenticateWithTokens: vi.fn(async () => ({ data: { id: "u1", name: "Ana" } })),
}));
vi.mock("../lib/cookies", () => ({
  setSessionCookies: vi.fn(),
  clearSessionCookies: vi.fn(),
}));

import { initSSO } from "../init-config";
import { sanitizeReturnTo } from "../lib/return-to";
import { getLoginUrl } from "../lib/url";
import { POST } from "../services/handlers";

describe("sanitizeReturnTo", () => {
  it("acepta rutas relativas con query", () => {
    expect(sanitizeReturnTo("/pedidos/123?tab=2")).toBe("/pedidos/123?tab=2");
  });

  it.each([
    ["vacío", ""],
    ["null", null],
    ["raíz", "/"],
    ["URL absoluta", "https://evil.com/x"],
    ["protocol-relative", "//evil.com"],
    ["backslash", "/\\evil.com"],
    ["sin slash inicial", "pedidos"],
    ["caracteres de control", "/a\r\nb"],
    ["callback del SSO (bucle)", "/api/sso/callback"],
  ])("rechaza %s", (_n, value) => {
    expect(sanitizeReturnTo(value as string | null)).toBeNull();
  });
});

describe("getLoginUrl", () => {
  beforeEach(() => {
    initSSO({
      appUrl: "https://app.example.com",
      ssoUrl: "https://login.example.com/login",
    });
  });

  it("sin returnTo usa el callback plano", () => {
    const u = new URL(getLoginUrl());
    expect(u.searchParams.get("redirect_uri")).toBe(
      "https://app.example.com/api/sso/callback",
    );
  });

  it("incrusta returnTo dentro del redirect_uri", () => {
    const u = new URL(getLoginUrl("/pedidos/123?tab=2"));
    const redirect = new URL(u.searchParams.get("redirect_uri")!);
    expect(redirect.pathname).toBe("/api/sso/callback");
    expect(redirect.searchParams.get("returnTo")).toBe("/pedidos/123?tab=2");
  });

  it("ignora un returnTo malicioso", () => {
    const u = new URL(getLoginUrl("//evil.com"));
    expect(u.searchParams.get("redirect_uri")).toBe(
      "https://app.example.com/api/sso/callback",
    );
  });
});

describe("callback POST", () => {
  beforeEach(() => {
    initSSO({ appUrl: "https://app.example.com", redirectUri: "/" });
  });

  const post = (query: string) => {
    const body = new URLSearchParams({ accessToken: "a", refreshToken: "r", state: "s" });
    return POST(
      new Request(`https://app.example.com/api/sso/callback${query}`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      }),
    );
  };

  it("vuelve a la ruta original", async () => {
    const res = await post("?returnTo=%2Fpedidos%2F123%3Ftab%3D2");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(
      "https://app.example.com/pedidos/123?tab=2",
    );
  });

  it("sin returnTo va al redirectUri configurado", async () => {
    const res = await post("");
    expect(res.headers.get("location")).toBe("https://app.example.com/");
  });

  it("returnTo malicioso cae al redirectUri", async () => {
    const res = await post("?returnTo=%2F%2Fevil.com");
    expect(res.headers.get("location")).toBe("https://app.example.com/");
  });
});
