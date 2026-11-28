import { createServer } from "node:http";
import https from "node:https";
import { HttpsProxyAgent } from "https-proxy-agent";
import { SocksProxyAgent } from "socks-proxy-agent";

const PORT = Number(process.env.PORT || 10000);
const TARGET = new URL("https://api.ipify.org?format=json");
const TIMEOUT_MS = 12000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;

// Fixed public candidates only. No caller-supplied proxy or destination is accepted.
const PROXIES = Object.freeze({
  "http-186": { host: "186.67.94.10", port: 999, type: "http", label: "HTTP 186.67.94.10:999" },
  "http-200": { host: "200.111.104.59", port: 3128, type: "http", label: "HTTP 200.111.104.59:3128" },
  "http-207": { host: "207.248.0.193", port: 999, type: "http", label: "HTTP 207.248.0.193:999" },
  "http-45": { host: "45.225.204.10", port: 999, type: "http", label: "HTTP 45.225.204.10:999" },
  "socks4-190": { host: "190.13.147.241", port: 5678, type: "socks4", label: "SOCKS4 190.13.147.241:5678" }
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

function probe(candidate) {
  return new Promise((resolve, reject) => {
    const proxyUri = candidate.type === "socks4"
      ? `socks4://${candidate.host}:${candidate.port}`
      : `http://${candidate.host}:${candidate.port}`;
    const agent = candidate.type === "socks4"
      ? new SocksProxyAgent(proxyUri)
      : new HttpsProxyAgent(proxyUri);

    const started = Date.now();
    const request = https.get(TARGET, {
      agent,
      timeout: TIMEOUT_MS,
      headers: {
        "accept": "application/json",
        "user-agent": "MultivistaProxyDiagnostic/1.1"
      }
    }, response => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", chunk => {
        body += chunk;
        if (body.length > 2048) request.destroy(new Error("response_too_large"));
      });
      response.on("end", () => {
        agent.destroy();
        let data = {};
        try { data = JSON.parse(body); } catch {}
        const latencyMs = Date.now() - started;
        if (response.statusCode !== 200 || typeof data.ip !== "string") {
          return resolve({
            ok: false, candidate: candidate.label, latency_ms: latencyMs,
            status: response.statusCode, error: "destination_response_invalid"
          });
        }
        resolve({
          ok: true, candidate: candidate.label, exit_ip: data.ip,
          latency_ms: latencyMs, destination_status: response.statusCode
        });
      });
    });

    request.on("timeout", () => request.destroy(new Error("timeout")));
    request.on("error", error => {
      agent.destroy();
      resolve({
        ok: false, candidate: candidate.label,
        latency_ms: Date.now() - started,
        error: error?.message === "timeout" ? "timeout" : "connection_failed",
        detail: String(error?.message || error).slice(0, 180)
      });
    });
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === "/") {
    return send(res, 200, {
      service: "multivista-proxy-egress-test",
      purpose: "Tests fixed HTTP CONNECT and SOCKS4 proxy candidates against one HTTPS IP-check endpoint",
      candidates: Object.keys(PROXIES),
      usage: "/check?id=http-186"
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
  if (!candidate) {
    return send(res, 400, { ok: false, error: "unknown_candidate", allowed: Object.keys(PROXIES) });
  }

  return send(res, 200, await probe(candidate));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Proxy diagnostic listening on ${PORT}`);
});
