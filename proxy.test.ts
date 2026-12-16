import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

const VALID_TOKEN = "valid-session";
vi.mock("@/features/remote-access/session", () => ({
  hasValidSession: async (token: string | undefined) => token === VALID_TOKEN,
}));

const { isLocalRequest, proxy } = await import("./proxy");

describe("isLocalRequest", () => {
  it("accepts loopback hosts", () => {
    expect(isLocalRequest("127.0.0.1:3000", false)).toBe(true);
    expect(isLocalRequest("localhost:3000", false)).toBe(true);
    expect(isLocalRequest("[::1]:3000", false)).toBe(true);
  });

  it("rejects public hosts and anything that came through the tunnel", () => {
    expect(isLocalRequest("studio.example.com", false)).toBe(false);
    expect(isLocalRequest("127.0.0.1:3000", true)).toBe(false);
    expect(isLocalRequest(null, false)).toBe(false);
  });
});

let clientCounter = 0;
function tunnelRequest(path: string, init: { method?: string; cookie?: string; headers?: Record<string, string>; client?: string } = {}) {
  const headers = new Headers({ host: "word-word.trycloudflare.com", "cf-connecting-ip": init.client ?? `203.0.113.${++clientCounter}`, ...init.headers });
  if (init.cookie) headers.set("cookie", `studio_session=${init.cookie}`);
  return new NextRequest(`http://127.0.0.1:3000${path}`, { method: init.method ?? "GET", headers });
}

describe("proxy through the tunnel", () => {
  it("lets local requests through untouched", async () => {
    const response = await proxy(new NextRequest("http://127.0.0.1:3000/settings", { headers: { host: "127.0.0.1:3000" } }));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends a visitor without a session to the login page", async () => {
    const response = await proxy(tunnelRequest("/edits/1?v=2"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://word-word.trycloudflare.com/login?next=%2Fedits%2F1%3Fv%3D2");
  });

  it("refuses writes and Server Actions without a session", async () => {
    expect((await proxy(tunnelRequest("/settings", { method: "POST" }))).status).toBe(401);
    const action = tunnelRequest("/login", { method: "POST", headers: { "next-action": "abc123" } });
    expect((await proxy(action)).status).toBe(401);
    const actionGet = tunnelRequest("/login", { headers: { "next-action": "abc123" } });
    expect((await proxy(actionGet)).status).toBe(401);
  });

  it("serves the dashboard to a valid session", async () => {
    const response = await proxy(tunnelRequest("/settings", { cookie: VALID_TOKEN }));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(tunnelRequest("/settings", { cookie: "forged" }))).status).toBe(307);
  });

  it("limits password attempts per address", async () => {
    const attempt = () => proxy(tunnelRequest("/api/remote/login", { method: "POST", client: "198.51.100.7" }));
    for (let index = 0; index < 10; index += 1) expect((await attempt()).status).not.toBe(429);
    expect((await attempt()).status).toBe(429);
  });
});
