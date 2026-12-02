import http from "node:http";

const port = Number(process.env.MOCK_OTLP_PORT || 4318);
const maxStoredBytes = 16 * 1024 * 1024;
const maxStoredRequests = 512;
const requests = [];
let storedBytes = 0;

const server = http.createServer(async (request, response) => {
  if (request.method === "POST" && request.url === "/v1/traces") {
    const payload = await readBody(request);
    if (!payload) {
      response.writeHead(413).end();
      return;
    }
    while (requests.length >= maxStoredRequests || storedBytes + payload.length > maxStoredBytes) {
      storedBytes -= requests.shift().bytes;
    }
    requests.push({
      body: payload.toString("utf8"),
      contentType: request.headers["content-type"] || "",
      bytes: payload.length,
    });
    storedBytes += payload.length;
    response.writeHead(200, { "content-type": "application/json" });
    response.end("{}\n");
    return;
  }
  if (request.method === "GET" && request.url === "/debug/traces") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ requests: requests.map(({ body, contentType }) => ({ body, contentType })) }));
    return;
  }
  if (request.method === "DELETE" && request.url === "/debug/traces") {
    requests.length = 0;
    storedBytes = 0;
    response.writeHead(204).end();
    return;
  }
  response.writeHead(404).end();
});

server.listen(port, "127.0.0.1", () => {
  console.log(`mock OTLP/JSON collector listening on ${port}`);
});

async function readBody(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes <= maxStoredBytes) chunks.push(chunk);
  }
  return bytes <= maxStoredBytes ? Buffer.concat(chunks, bytes) : undefined;
}
