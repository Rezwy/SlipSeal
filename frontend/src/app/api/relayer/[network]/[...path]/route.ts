import type { NextRequest } from "next/server";

const ALLOWED_ROUTES = new Set([
  "v2/keyurl",
  "v2/input-proof",
  "v2/public-decrypt",
  "v2/user-decrypt",
  "v2/delegated-user-decrypt",
  "v3/user-decrypt",
]);

const JOB_ID = /^[a-zA-Z0-9_-]+$/;
const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);
const REQUEST_ALLOW = new Set(["content-type", "accept", "content-length"]);
const RESPONSE_DROP = new Set([...HOP_BY_HOP, "content-encoding", "content-length"]);

const UPSTREAM_BY_NETWORK: Record<string, { url: string; apiKey?: string }> = {
  "97": {
    url: process.env.ZAMA_RELAYER_URL_BSC_TESTNET || "https://relayer.testnet.zama.org",
    apiKey: process.env.ZAMA_RELAYER_API_KEY,
  },
};

function routeAllowed(path: string[]): boolean {
  const [version, route, jobId, ...rest] = path;
  if (rest.length > 0 || !ALLOWED_ROUTES.has(`${version}/${route}`)) return false;
  return jobId === undefined || JOB_ID.test(jobId);
}

function forwardHeaders(incoming: Headers, apiKey: string | undefined): Headers {
  const out = new Headers();
  for (const [key, value] of incoming) {
    const name = key.toLowerCase();
    if (REQUEST_ALLOW.has(name) || name.startsWith("x-zama-sdk-")) {
      out.set(key, value);
    }
  }
  if (apiKey) out.set("x-api-key", apiKey);
  return out;
}

function originAllowed(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || req.headers.get("host");
  return URL.canParse(origin) && new URL(origin).host === host;
}

function reject(status: number, error: string) {
  return Response.json({ error }, { status });
}

async function proxy(req: NextRequest, network: string, path: string[]) {
  const upstream = UPSTREAM_BY_NETWORK[network];
  if (!upstream) return reject(404, "Unknown network");
  if (!originAllowed(req)) return reject(403, "Origin not allowed");
  if (!routeAllowed(path)) return reject(404, "Unknown relayer route");

  const route = path.join("/");
  const url = new URL(route, upstream.url.replace(/\/$/, "") + "/");
  url.search = req.nextUrl.search;

  let resp: Response;
  try {
    resp = await fetch(url, {
      method: req.method,
      headers: forwardHeaders(req.headers, upstream.apiKey),
      body: req.method === "GET" || req.method === "HEAD" ? undefined : req.body,
      signal: AbortSignal.timeout(30_000),
      // @ts-expect-error -- Node fetch supports duplex for streaming bodies
      duplex: "half",
    });
  } catch (err) {
    console.error("[relayer-proxy]", network, route, err);
    return reject(503, "Relayer unreachable");
  }

  const headers = new Headers();
  for (const [key, value] of resp.headers) {
    if (!RESPONSE_DROP.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  }

  return new Response(resp.body, { status: resp.status, headers });
}

type Context = { params: Promise<{ network: string; path: string[] }> };

export async function GET(req: NextRequest, { params }: Context) {
  const { network, path } = await params;
  return proxy(req, network, path);
}

export async function POST(req: NextRequest, { params }: Context) {
  const { network, path } = await params;
  return proxy(req, network, path);
}
