const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const zlib = require("node:zlib");
const express = require("express");
const multer = require("multer");
const { createRateLimit } = require("../src/middleware/rateLimit");

const listen = async (app) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => server.once("listening", resolve).once("error", reject));
  return {
    server,
    url: `http://127.0.0.1:${server.address().port}`,
  };
};

const close = (server) => new Promise((resolve, reject) => server.close((error) => (
  error ? reject(error) : resolve()
)));

test("numeric proxy trust uses only the nearest forwarded hop for security attribution", async () => {
  const app = express();
  app.set("trust proxy", 1);
  app.get(
    "/limited",
    createRateLimit({ windowMs: 60_000, max: 2, message: "limited", code: "RATE_LIMITED" }),
    (req, res) => res.json({ ip: req.ip, ips: req.ips }),
  );
  const { server, url } = await listen(app);
  try {
    const request = (forwardedFor) => fetch(`${url}/limited`, {
      headers: { "x-forwarded-for": forwardedFor },
    });
    const first = await request("198.51.100.1, 203.0.113.77");
    const firstBody = await first.json();
    assert.equal(first.status, 200);
    assert.equal(firstBody.ip, "203.0.113.77");
    assert.deepEqual(firstBody.ips, ["203.0.113.77"]);
    assert.equal((await request("198.51.100.2, 203.0.113.77")).status, 200);
    const limited = await request("198.51.100.3, 203.0.113.77");
    assert.equal(limited.status, 429);
    assert.equal((await limited.json()).code, "RATE_LIMITED");
  } finally {
    await close(server);
  }
});

test("compressed bodies with trailing bytes fail safely and leave the parser usable", async () => {
  const app = express();
  app.use(express.json({ limit: "1kb" }));
  app.post("/body", (req, res) => res.json(req.body));
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ type: error.type }));
  const { server, url } = await listen(app);
  try {
    const malformed = Buffer.concat([
      zlib.gzipSync(Buffer.from('{"ok":true}')),
      Buffer.from("trailing"),
    ]);
    const rejected = await fetch(`${url}/body`, {
      method: "POST",
      headers: { "content-type": "application/json", "content-encoding": "gzip" },
      body: malformed,
    });
    assert.equal(rejected.status, 400);
    const healthy = await fetch(`${url}/body`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ok: true }),
    });
    assert.equal(healthy.status, 200);
    assert.deepEqual(await healthy.json(), { ok: true });
  } finally {
    await close(server);
  }
});

test("Multer enforces file limits, field names, and rejected-file cleanup", async () => {
  const directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), "sharprunner-multer-"));
  const upload = multer({
    dest: directory,
    limits: { files: 2, fileSize: 1024 },
    fileFilter: (_req, file, callback) => setImmediate(() => callback(
      file.mimetype === "text/plain" ? null : new multer.MulterError("BLOCKED_FILE_TYPE"),
      file.mimetype === "text/plain",
    )),
  }).array("files", 2);
  const app = express();
  app.post("/upload", (req, res) => upload(req, res, async (error) => {
    await Promise.all((req.files || []).map((file) => fs.promises.unlink(file.path).catch(() => undefined)));
    res.status(error ? 400 : 200).json({ code: error?.code || "OK" });
  }));
  const { server, url } = await listen(app);
  const send = async (entries) => {
    const form = new FormData();
    for (const entry of entries) form.append(entry.field, entry.blob, entry.name);
    return fetch(`${url}/upload`, { method: "POST", body: form });
  };
  try {
    assert.equal((await send([{ field: "files", name: "ok.txt", blob: new Blob(["ok"], { type: "text/plain" }) }])).status, 200);
    assert.equal((await send([{ field: "files", name: "bad.bin", blob: new Blob(["bad"], { type: "application/octet-stream" }) }])).status, 400);
    assert.equal((await send([{ field: "files[999999999]", name: "bad.txt", blob: new Blob(["bad"], { type: "text/plain" }) }])).status, 400);
    assert.equal((await send([1, 2, 3].map((value) => ({ field: "files", name: `${value}.txt`, blob: new Blob([String(value)], { type: "text/plain" }) })))).status, 400);
    assert.equal((await send([{ field: "files", name: "large.txt", blob: new Blob([Buffer.alloc(1025)], { type: "text/plain" }) }])).status, 400);
    assert.deepEqual(await fs.promises.readdir(directory), []);
  } finally {
    await close(server);
    await fs.promises.rm(directory, { recursive: true, force: true });
  }
});

test("Multer closes and removes partial disk files when a multipart upload is aborted", async () => {
  const directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), "sharprunner-multer-abort-"));
  const upload = multer({ dest: directory, fileFilter: (_req, _file, callback) => (
    setTimeout(() => callback(null, true), 25)
  ) }).array("files", 1);
  const app = express();
  app.post("/upload", (req, res) => upload(req, res, (error) => res.status(error ? 400 : 200).end()));
  const { server } = await listen(app);
  try {
    const boundary = "----SharpRunnerAbortBoundary";
    await new Promise((resolve) => {
      const request = http.request({
        host: "127.0.0.1",
        port: server.address().port,
        path: "/upload",
        method: "POST",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
      });
      request.on("error", resolve);
      request.write(`--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="partial.txt"\r\nContent-Type: text/plain\r\n\r\n`);
      request.write(Buffer.alloc(4096, 97));
      request.destroy();
      setTimeout(resolve, 100);
    });
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.deepEqual(await fs.promises.readdir(directory), []);
  } finally {
    await close(server);
    await fs.promises.rm(directory, { recursive: true, force: true });
  }
});
