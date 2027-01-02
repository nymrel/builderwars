import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

type HeaderRule = { source: string; headers: Array<{ key: string; value: string }> };

test("content-hashed Vite assets are browser-cacheable for one year", async () => {
  const config = JSON.parse(
    await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
  ) as { headers: HeaderRule[] };
  const assets = config.headers.find((rule) => rule.source === "/assets/(.*)");
  assert.ok(assets, "vercel.json must define an /assets cache rule");
  const cache = assets.headers.find(
    (header) => header.key.toLowerCase() === "cache-control",
  );
  assert.equal(cache?.value, "public, max-age=31536000, immutable");
});

test("public discovery, schema, and competition read endpoints define safe CDN edge caching", async () => {
  const config = JSON.parse(
    await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
  ) as { headers: HeaderRule[] };

  const edgeCachedSources = [
    "/:file*.md",
    "/schemas/(.*)",
    "/llms.txt",
    "/robots.txt",
    "/sitemap.xml",
    "/builderwars-agent-workflow.json",
    "/evals/(.*)\\.json",
    "/challenges/(.*)",
    "/competition/(.*)",
  ];

  for (const source of edgeCachedSources) {
    const rule = config.headers.find((entry) => entry.source === source);
    assert.ok(rule, `vercel.json must define headers for ${source}`);
    const cache = rule.headers.find(
      (header) => header.key.toLowerCase() === "cache-control",
    )?.value;
    assert.ok(cache, `${source} must define Cache-Control`);
    assert.match(cache, /\bpublic\b/, `${source} must be publicly cacheable`);
    assert.match(cache, /\bs-maxage=\d+\b/, `${source} must set CDN s-maxage`);
    assert.match(cache, /\bstale-while-revalidate=\d+\b/, `${source} must set stale-while-revalidate`);
    assert.doesNotMatch(cache, /\bprivate\b|\bno-store\b/i, `${source} must not block CDN caching`);
  }

  const schemaRule = config.headers.find((entry) => entry.source === "/schemas/(.*)");
  const schemaContentType = schemaRule?.headers.find(
    (header) => header.key.toLowerCase() === "content-type",
  )?.value;
  assert.equal(schemaContentType, "application/schema+json; charset=utf-8");

  // Root catch-all security rule must NOT force immutable caching on HTML documents.
  const catchAll = config.headers.find((entry) => entry.source === "/(.*)");
  assert.ok(catchAll);
  assert.equal(
    catchAll.headers.some((header) => header.key.toLowerCase() === "cache-control"),
    false,
    "root catch-all must not apply static Cache-Control to HTML documents",
  );
});
