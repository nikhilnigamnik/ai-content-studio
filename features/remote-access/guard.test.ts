import { describe, expect, it } from "vitest";

import { classifyRemoteRequest, loginRedirectPath, remoteUrl } from "./guard";
import { safeNextPath } from "./schema";

const get = (pathname: string) => classifyRemoteRequest({ pathname, method: "GET", isServerAction: false });
const post = (pathname: string) => classifyRemoteRequest({ pathname, method: "POST", isServerAction: false });

describe("classifyRemoteRequest", () => {
  it("keeps media links and webhooks public", () => {
    expect(get("/api/public/media/abc.mp4")).toBe("public");
    expect(post("/api/webhooks/whatsapp")).toBe("public");
  });

  it("lets anyone read the login page and its static files, and nothing else", () => {
    expect(get("/login")).toBe("open");
    expect(get("/_next/static/chunks/app.js")).toBe("open");
    expect(get("/")).toBe("needs-session");
    expect(get("/settings")).toBe("needs-session");
    expect(get("/loginx")).toBe("needs-session");
    expect(get("/api/renders/abc")).toBe("needs-session");
  });

  it("only accepts password attempts as a POST to the login route", () => {
    expect(post("/api/remote/login")).toBe("login-attempt");
    expect(get("/api/remote/login")).toBe("needs-session");
    expect(post("/login")).toBe("needs-session");
    expect(post("/_next/static/chunks/app.js")).toBe("needs-session");
  });

  it("never runs a Server Action without a session, whatever page it is posted to", () => {
    for (const pathname of ["/login", "/api/remote/login", "/api/webhooks/whatsapp", "/_next/static/x.js"]) {
      expect(classifyRemoteRequest({ pathname, method: "POST", isServerAction: true })).toBe("needs-session");
    }
  });
});

describe("login redirects", () => {
  it("points redirects at the public address", () => {
    expect(remoteUrl("word-word.trycloudflare.com", "/login?next=%2F").href).toBe("https://word-word.trycloudflare.com/login?next=%2F");
    expect(remoteUrl("127.0.0.1:3000", "/", false).href).toBe("http://127.0.0.1:3000/");
  });

  it("sends people back to the page they asked for", () => {
    expect(loginRedirectPath("/", "")).toBe("/login");
    expect(loginRedirectPath("/edits/1", "?v=2")).toBe("/login?next=%2Fedits%2F1%3Fv%3D2");
    expect(loginRedirectPath("/ads", "", "wrong")).toBe("/login?next=%2Fads&error=wrong");
  });

  it("only follows same-site paths after signing in", () => {
    expect(safeNextPath("/edits/1?v=2")).toBe("/edits/1?v=2");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("/login?next=/")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
  });
});
