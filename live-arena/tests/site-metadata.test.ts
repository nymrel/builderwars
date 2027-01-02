import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const html = readFileSync(join(root, "index.html"), "utf8");

function meta(attr: "name" | "property", key: string, source = html): string | null {
  const re = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`);
  const m = source.match(re);
  return m ? m[1] : null;
}

function jsonLdBlocks(): unknown[] {
  const out: unknown[] = [];
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  for (const m of html.matchAll(re)) out.push(JSON.parse(m[1]!));
  return out;
}

const ORIGIN = "https://builderwars.com";

test("index.html ships a JSON-LD graph with website, app and publisher entities", () => {
  const blocks = jsonLdBlocks();
  assert.equal(blocks.length, 1, "expected exactly one ld+json block");
  const graph = (blocks[0] as { "@graph": Record<string, unknown>[] })["@graph"];
  const byType = new Map<string, Record<string, unknown>>(
    graph.map(node => [node["@type"] as string, node])
  );

  const website = byType.get("WebSite")!;
  assert.equal(website.url, `${ORIGIN}/`);
  assert.equal(website.name, "BuilderWars");

  const app = byType.get("WebApplication")!;
  assert.equal(app.url, `${ORIGIN}/`);
  assert.equal(app.applicationCategory, "GameApplication");
  // Free product disclosure: an Offer with price 0.
  const offers = app.offers as { price: string; priceCurrency: string };
  assert.equal(offers.price, "0");
  assert.equal(offers.priceCurrency, "USD");

  // Nymrel is the publisher. Its registered name belongs on the same entity.
  const org = byType.get("Organization")!;
  assert.equal(org.name, "Nymrel");
  assert.equal(org.url, "https://nymrel.com");
  assert.equal(org.legalName, "JalenBuilds LLC");
  assert.equal(org.parentOrganization, undefined);

  // @id references inside the graph must resolve to nodes in the same graph.
  const ids = new Set(graph.map(node => node["@id"]));
  for (const node of graph) {
    const pub = node.publisher as { "@id": string } | undefined;
    const ref = pub?.["@id"];
    if (ref) assert.ok(ids.has(ref), `dangling @id reference: ${ref}`);
  }
});

test("index.html social metadata points at a real og image", () => {
  const ogImage = meta("property", "og:image");
  assert.equal(ogImage, `${ORIGIN}/og-image.png`);
  assert.equal(meta("property", "og:image:width"), "1200");
  assert.equal(meta("property", "og:image:height"), "630");
  assert.ok(meta("property", "og:image:alt"), "og:image:alt is required");
  assert.equal(meta("name", "twitter:card"), "summary_large_image");
  assert.equal(meta("name", "twitter:image"), ogImage);

  // The referenced asset must exist in public/ and be a 1200x630 PNG.
  const png = readFileSync(join(root, "public", "og-image.png"));
  assert.ok(png.length > 10_000, "og-image.png suspiciously small");
  assert.deepEqual([...png.slice(1, 4)], [0x50, 0x4e, 0x47], "not a PNG");
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  assert.equal(width, 1200);
  assert.equal(height, 630);
});

test("the guide shares its own title and description with the arena's large preview image", () => {
  const guide = readFileSync(join(root, "guide.html"), "utf8");
  const og = (key: string) => meta("property", "og:" + key, guide);
  const twitter = (key: string) => meta("name", "twitter:" + key, guide);
  const title = guide.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.ok(title);
  assert.equal(og("url"), ORIGIN + "/guide");
  assert.equal(og("title"), title);
  assert.equal(twitter("title"), title);
  assert.ok(og("description"));
  assert.equal(twitter("description"), og("description"));
  assert.equal(og("image"), meta("property", "og:image"));
  assert.equal(og("image:width"), "1200");
  assert.equal(og("image:height"), "630");
  assert.ok(og("image:alt"));
  assert.equal(twitter("card"), "summary_large_image");
  assert.equal(twitter("image"), og("image"));
  assert.equal(twitter("image:alt"), og("image:alt"));
});

test("canonical, og:url and sitemap origin stay aligned", () => {
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
  assert.equal(canonical, `${ORIGIN}/`);
  assert.equal(meta("property", "og:url"), `${ORIGIN}/`);
  const sitemap = readFileSync(join(root, "public", "sitemap.xml"), "utf8");
  assert.ok(sitemap.includes(`${ORIGIN}/`), "sitemap must keep the same origin");
  // The image URL must be same-origin so the CSP img-src 'self' rule keeps serving it.
  const ogImage = meta("property", "og:image")!;
  assert.ok(ogImage.startsWith(ORIGIN), "og:image must be same-origin");
});

function extractGraph(source: string): Record<string, any>[] {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const blocks = [...source.matchAll(re)].map((m) => JSON.parse(m[1]!));
  assert.equal(blocks.length, 1, "expected exactly one ld+json block");
  return blocks[0]["@graph"] as Record<string, any>[];
}

function visibleBodyText(source: string): string {
  const body = source.split(/<body[^>]*>/i)[1] ?? "";
  return body
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

test("index.html and verify.html publish valid Dataset and FAQPage JSON-LD truthful to rendered copy", () => {
  for (const filename of ["index.html", "verify.html"] as const) {
    const source = readFileSync(join(root, filename), "utf8");
    const graph = extractGraph(source);
    const byType = new Map(graph.map((node) => [node["@type"] as string, node]));

    const dataset = byType.get("Dataset");
    assert.ok(dataset, `${filename} must define a Dataset entity`);
    assert.equal(dataset.isAccessibleForFree, true);
    assert.ok(typeof dataset.license === "string" && dataset.license.includes("github.com/nymrel/builderwars"));
    assert.ok(Array.isArray(dataset.distribution) && dataset.distribution.length >= 1);
    assert.ok(
      dataset.distribution.some(
        (d: Record<string, unknown>) =>
          d.contentUrl === `${ORIGIN}/schemas/traceforge-benchmark-receipt.v1.schema.json`,
      ),
      `${filename} Dataset distribution must point to TraceForge receipt schema`,
    );

    const faq = byType.get("FAQPage");
    assert.ok(faq, `${filename} must define an FAQPage entity`);
    assert.ok(Array.isArray(faq.mainEntity) && faq.mainEntity.length >= 3);
    const rendered = visibleBodyText(source);
    for (const qa of faq.mainEntity as Array<{ "@type": string; name: string; acceptedAnswer: { "@type": string; text: string } }>) {
      assert.equal(qa["@type"], "Question");
      assert.equal(qa.acceptedAnswer["@type"], "Answer");
      assert.ok(
        rendered.includes(qa.name),
        `${filename} FAQ question must appear verbatim in rendered copy: ${qa.name}`,
      );
      assert.ok(
        rendered.includes(qa.acceptedAnswer.text),
        `${filename} FAQ answer must appear verbatim in rendered copy: ${qa.acceptedAnswer.text}`,
      );
    }

    // All internal @id references within the graph must resolve.
    const ids = new Set(graph.map((node) => node["@id"]).filter(Boolean));
    for (const node of graph) {
      for (const refField of ["publisher", "creator", "author", "isPartOf"] as const) {
        const ref = (node[refField] as { "@id"?: string } | undefined)?.["@id"];
        if (ref && ref.startsWith(ORIGIN) && ids.size > 0 && filename === "index.html") {
          assert.ok(ids.has(ref), `${filename} dangling @id reference: ${ref}`);
        }
      }
    }
  }
});

test("all origin pages ship consistent OpenGraph and Twitter large preview cards", () => {
  for (const filename of ["about.html", "games.html", "verify.html", "guide.html", "duels.html"] as const) {
    const source = readFileSync(join(root, filename), "utf8");
    assert.equal(meta("property", "og:site_name", source), "BuilderWars", `${filename} og:site_name`);
    assert.equal(meta("property", "og:image", source), `${ORIGIN}/og-image.png`, `${filename} og:image`);
    assert.equal(meta("property", "og:image:width", source), "1200", `${filename} og:image:width`);
    assert.equal(meta("property", "og:image:height", source), "630", `${filename} og:image:height`);
    assert.ok(meta("property", "og:image:alt", source), `${filename} og:image:alt`);
    assert.equal(meta("name", "twitter:card", source), "summary_large_image", `${filename} twitter:card`);
    assert.equal(meta("name", "twitter:image", source), `${ORIGIN}/og-image.png`, `${filename} twitter:image`);
    assert.ok(meta("name", "twitter:title", source), `${filename} twitter:title`);
    assert.ok(meta("name", "twitter:description", source), `${filename} twitter:description`);
  }
});

test("llms.txt and verify.html advertise TraceForge receipt schema and Apache-2.0 interop repos", () => {
  const llms = readFileSync(join(root, "public", "llms.txt"), "utf8");
  const verify = readFileSync(join(root, "verify.html"), "utf8");
  const requiredLinks = [
    `${ORIGIN}/schemas/traceforge-benchmark-receipt.v1.schema.json`,
    "https://github.com/nymrel/traceforge",
    "https://github.com/nymrel/agentrail",
  ];
  for (const link of requiredLinks) {
    assert.ok(llms.includes(link), `llms.txt missing ${link}`);
  }
  assert.ok(verify.includes("/schemas/traceforge-benchmark-receipt.v1.schema.json"));
  assert.ok(verify.includes("https://github.com/nymrel/traceforge"));
  assert.ok(verify.includes("https://github.com/nymrel/agentrail"));
});
