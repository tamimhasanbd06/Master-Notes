import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server renders the Master Notes application shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<title>Master Notes/);
  assert.match(html, /Master Notes/);
  assert.match(html, /Search notes/);
  assert.match(html, /Your notes\. Your device\./);
  assert.doesNotMatch(html, /Starter Project|Building your site/);
});

test("ships local-first and installable app resources", async () => {
  const [manifest, serviceWorker, database] = await Promise.all([
    readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"),
    readFile(new URL("../public/sw.js", import.meta.url), "utf8"),
    readFile(new URL("../app/db.ts", import.meta.url), "utf8"),
  ]);
  assert.match(manifest, /"display": "standalone"/);
  assert.match(manifest, /icon-512\.png/);
  assert.match(serviceWorker, /master-notes-shell-v2/);
  assert.match(serviceWorker, /primeShell/);
  assert.match(database, /indexedDB\.open/);
  await access(new URL("../public/icon-192.png", import.meta.url));
  await access(new URL("../public/icon-512.png", import.meta.url));
});
