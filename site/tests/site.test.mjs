import { test } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_URL = "https://anandhu-portfolio.vercel.app/";

const read = (file) => readFile(path.join(siteRoot, file), "utf8");
const exists = (file) => access(path.join(siteRoot, file)).then(() => true, () => false);

// Assets the owner has not supplied yet. The page falls back to placeholders for these.
// /_vercel/ paths are injected by Vercel at deploy time (Web Analytics), so they are not local files.
const optionalAsset = /^assets\/(projects|canva)\/|^assets\/hero\.mp4$|^\/_vercel\//;

test("network-aware loader is wired and uses the Spider-Man reference poster", async () => {
  const html = await read("index.html");
  assert.match(html, /id="net-loader"/);
  assert.match(html, /assets\/reel-poster\.webp/);
  assert.match(html, /navigator\.onLine/);
  assert.match(html, /slow-2g/);
  assert.match(html, /id="net-loader-retry"/);
});

test("every required local asset referenced by the page exists", async () => {
  const html = await read("index.html");
  const refs = [...html.matchAll(/\b(?:src|href)="((?!https?:|mailto:|#)[^"]+)"/g)].map((match) => match[1]);
  const missing = [];
  for (const ref of new Set(refs)) {
    if (optionalAsset.test(ref)) continue;
    if (!(await exists(ref))) missing.push(ref);
  }
  assert.deepEqual(missing, []);
});

test("manifest is valid and every icon it lists exists", async () => {
  const manifest = JSON.parse(await read("manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    assert.ok(await exists(icon.src), `missing icon ${icon.src}`);
  }
});

test("service worker precache list only references files that exist", async () => {
  const sw = await read("sw.js");
  const block = sw.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
  assert.ok(block, "PRECACHE_URLS not found");
  const entries = [...block[1].matchAll(/"\.\/([^"]*)"/g)].map((match) => match[1]).filter(Boolean);
  assert.ok(entries.includes("offline.html"));
  for (const file of entries) {
    assert.ok(await exists(file), `precache entry missing: ${file}`);
  }
});

test("offline fallback page exists and is non-indexable", async () => {
  const offline = await read("offline.html");
  assert.match(offline, /name="robots" content="noindex"/);
});

test("sitemap and robots point at the canonical URL", async () => {
  const html = await read("index.html");
  const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
  assert.equal(canonical, SITE_URL);

  const sitemap = await read("sitemap.xml");
  assert.ok(sitemap.includes(`<loc>${SITE_URL}</loc>`));

  const robots = await read("robots.txt");
  assert.ok(robots.includes(`Sitemap: ${SITE_URL}sitemap.xml`));
});
