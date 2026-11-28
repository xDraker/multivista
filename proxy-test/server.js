import { createServer } from "node:http";
import { ProxyAgent, fetch, Headers } from "undici";

const PORT = Number(process.env.PORT || 10000);
const TARGET = "https://api.ipify.org?format=json";
const TIMEOUT_MS = 12000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;

const PROXIES = Object.freeze({
  "databay-129": { host: "129.151.121.143", port: 443, scheme: "https", label: "Databay 129.151.121.143:443" },
  "databay-200": { host: "200.75.11.94", port: 443, scheme: "https", label: "Databay 200.75.11.94:443" },
  "databay-152-8081": { host: "152.230.28.131", port: 8081, scheme: "https", label: "Databay 152.230.28.131:8081" },
  "databay-152-443": { host: "152.230.215.123", port: 443, scheme: "https", label: "Databay 152.230.215.123:443" }
});

const hits = new Map();
function allowedRequest(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) return false;
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

function send(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === "/") {
    return send(res, 200, {
      service: "multivista-proxy-egress-test",
      purpose: "Tests only outbound HTTPS connectivity through fixed proxy candidates",
      candidates: Object.keys(PROXIES),
      usage: "/check?id=databay-129"
    });
  }
  if (url.pathname !== "/check" || req.method !== "GET") {
    return send(res, 404, { ok: false, error: "not_found" });
  }

  const forwarded = req.headers["x-forwarded-for"];
  const clientIp = (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0]) || req.socket.remoteAddress || "unknown";
  if (!allowedRequest(clientIp.trim())) {
    return send(res, 429, { ok: false, error: "rate_limited", retry_after_seconds: 60 });
  }

  const id = url.searchParams.get("id") || "";
  const candidate = PROXIES[id];
  if (!candidate) return send(res, 400, { ok: false, error: "unknown_candidate", allowed: Object.keys(PROXIES) });

  const proxyUri = `${candidate.scheme}://${candidate.host}:${candidate.port}`;
  const dispatcher = new ProxyAgent({
    uri: proxyUri,
    proxyTls: { rejectUnauthorized: false }
  });
  const started = Date.now();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(TARGET, {
        dispatcher,
        signal: controller.signal,
        headers: new Headers({ "accept": "application/json", "user-agent": "MultivistaProxyDiagnostic/1.0" })
      });
      const elapsedMs = Date.now() - started;
      const text = await response.text();
      let data = {};
      try { data = JSON.parse(text); } catch {}
      if (!response.ok || typeof data.ip !== "string") {
        return send(res, 200, {
          ok: false, candidate: candidate.label, status: response.status,
          latency_ms: elapsedMs, error: "destination_response_invalid"
        });
      }
      return send(res, 200, {
        ok: true, candidate: candidate.label, exit_ip: data.ip,
        latency_ms: elapsedMs, destination_status: response.status
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    return send(res, 200, {
      ok: false, candidate: candidate.label,
      latency_ms: Date.now() - started,
      error: error?.name === "AbortError" ? "timeout" : "connection_failed",
      detail: String(error?.message || error).slice(0, 180)
    });
  } finally {
    await dispatcher.close().catch(() => {});
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Proxy diagnostic listening on ${PORT}`);
});
