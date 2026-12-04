import { vi } from "vitest";

export interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: RequestInit["body"];
}

interface Route {
  method: string;
  pattern: RegExp;
  respond: (request: RecordedRequest) => Response;
}

// Replays documented API responses in order of registration; an unexpected request fails the test
export function fakeFetch() {
  const routes: Route[] = [];
  const requests: RecordedRequest[] = [];

  const handler = vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    const request: RecordedRequest = {
      url,
      method: (init.method ?? "GET").toUpperCase(),
      headers: Object.fromEntries(new Headers(init.headers).entries()),
      body: init.body,
    };
    requests.push(request);
    const route = routes.find((item) => item.method === request.method && item.pattern.test(url));
    if (!route) throw new Error(`Unexpected request ${request.method} ${url}`);
    return route.respond(request);
  });
  vi.stubGlobal("fetch", handler);

  return {
    requests,
    on(method: string, pattern: RegExp, respond: (request: RecordedRequest) => Response) {
      routes.unshift({ method, pattern, respond });
      return this;
    },
    json(method: string, pattern: RegExp, body: unknown, init: ResponseInit = {}) {
      return this.on(method, pattern, () => Response.json(body, init));
    },
    find(method: string, pattern: RegExp): RecordedRequest[] {
      return requests.filter((request) => request.method === method && pattern.test(request.url));
    },
  };
}

export function formBody(request: RecordedRequest): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(String(request.body)).entries());
}

export function jsonBody<T = Record<string, unknown>>(request: RecordedRequest): T {
  return JSON.parse(String(request.body)) as T;
}
