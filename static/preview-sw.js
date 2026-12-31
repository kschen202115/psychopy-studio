const PREVIEW_PREFIX = new URL("preview/", self.registration.scope).pathname;

function mimeFor(key) {
  const ext = key.split(".").pop()?.toLowerCase();
  return {
    html: "text/html; charset=utf-8",
    htm: "text/html; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    mjs: "text/javascript; charset=utf-8",
    css: "text/css; charset=utf-8",
    json: "application/json; charset=utf-8",
    psyexp: "application/xml; charset=utf-8",
    xml: "application/xml; charset=utf-8",
    txt: "text/plain; charset=utf-8",
    csv: "text/csv; charset=utf-8",
    tsv: "text/tab-separated-values; charset=utf-8",
    zip: "application/zip",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    wav: "audio/wav",
    mp3: "audio/mpeg",
    mp4: "video/mp4",
    webm: "video/webm",
  }[ext] || "application/octet-stream";
}

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("message", event => {
  if (event.data?.type === "pilot-client") event.ports[0].postMessage(event.source.id);
});

async function pilotResponse(pathname) {
  const [id, ...parts] = pathname.slice(PREVIEW_PREFIX.length).split("/");
  const missing = () => new Response("Preview file not found", { status: 404 });
  const client = await self.clients.get(id.split("~")[0]);
  if (!client) return missing();
  let path;
  try {
    path = decodeURIComponent(parts.join("/"));
  } catch {
    return missing();
  }
  const { port1, port2 } = new MessageChannel();
  const file = await new Promise(resolve => {
    const timer = setTimeout(resolve, 5000);
    port1.onmessage = event => {
      clearTimeout(timer);
      resolve(event.data);
    };
    client.postMessage({ type: "pilot-file", id, path }, [port2]);
  });
  port1.close();
  if (!file) return missing();
  return new Response(file, {
    headers: { "Content-Type": mimeFor(path), "Cache-Control": "no-store" },
  });
}

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && url.pathname.startsWith(PREVIEW_PREFIX)) {
    event.respondWith(pilotResponse(url.pathname));
  }
});
