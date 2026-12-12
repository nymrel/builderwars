import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL(".", import.meta.url));

async function read(name: string) {
  return readFile(path.join(root, name), "utf8");
}

const pages = ["about.html", "games.html", "verify.html", "guide.html", "duels.html"] as const;

test("the home document explains first play before the arena mounts", async () => {
  const html = await read("index.html");
  const intro = html.match(/<div id="app">\s*<main\b[^>]*>([\s\S]*?)<\/main>\s*<\/div>\s*<script type="module"/)?.[1];
  assert.ok(intro, "first-play content should be inside the app mount");
  assert.match(intro, /<h1>[^<]*BuilderWars/);
  assert.match(intro, /Play yourself/);
  assert.match(intro, /Watch bots play/);
  assert.match(intro, /<noscript>[\s\S]*?Enable JavaScript to play/);
  for (const href of ["/games", "/guide", "/duels", "/duel-agent.md"]) {
    assert.ok(intro.includes(`href="${href}"`), `missing first-play link to ${href}`);
  }
});

test("origin pages use the product and publisher names in visible copy", async () => {
  for (const page of pages) {
    const html = await read(page);
    assert.match(html, /BuilderWars/);
    assert.match(html, /Nymrel/);
    assert.match(html, /"legalName": "JalenBuilds LLC"/);
    assert.doesNotMatch(html.split("<body")[1], /JalenBuilds LLC/i);
    assert.match(html, /contact@jalenbuilds.com/);
    assert.doesNotMatch(html, /parentOrganization/);
    assert.match(html, /canonical" href="https:\/\/builderwars.com\//);
    assert.match(html, /class="origin"/);
    assert.match(html, /href="\/"/);
  }
});

test("origin CSS uses the studio warm paper palette", async () => {
  const css = await read("origin.css");
  assert.match(css, /--paper:\s*#faf8f2/i);
  assert.match(css, /--linen:\s*#f4f0e6/i);
  assert.match(css, /--cedar:\s*#2a332e/i);
  assert.match(css, /--terracotta:\s*#a8541f/i);
});

test("Vite web build and Vercel routes admit the origin page family", async () => {
  const vite = await read("vite.config.ts");
  const vercel = await read("vercel.json");
  for (const page of pages) {
    assert.match(vite, new RegExp(page.replace(".", "\\.")));
    const route = page.replace(".html", "");
    assert.match(vercel, new RegExp(`"/${route}"`));
    assert.match(vercel, new RegExp(`"/${page}"`));
  }
  assert.match(vite, /rollupOptions: \{ input: webPages \}/);
  assert.match(vite, /originCleanUrls/);
});

test("guide and verify keep the honest product boundary", async () => {
  const guide = await read("guide.html");
  const verify = await read("verify.html");
  assert.match(guide, /will not proxy a consumer ChatGPT or Claude login/i);
  assert.match(verify, /model_attested/);
  assert.match(verify, /does not prove/i);
});

test("Games page and llms agree on hosted Nim and offline-only Ten Fronts", async () => {
  const games = await read("games.html");
  const llms = await read("public/llms.txt");

  assert.match(
    games,
    /Play chess, English checkers, Connect Four, tic-tac-toe, Nim, and creator connect-in-a-row games/,
  );
  assert.match(games, /Five built-in games plus a bounded Forge/);
  assert.match(games, /"numberOfItems": 6/);
  assert.match(games, /"position": 5, "name": "Nim"/);
  assert.match(games, /<h2>Nim<\/h2>/);
  assert.match(games, /Ten Fronts ships in the open engine for offline matches/);
  assert.match(games, /It is not\s+available in the live browser arena/);
  assert.doesNotMatch(games, /Nim and Ten Fronts ship/i);
  assert.match(games, /canonical" href="https:\/\/builderwars.com\/games"/);
  assert.match(
    llms,
    /Arena\]\(https:\/\/builderwars\.com\/\): Chess, English checkers, Connect Four, tic-tac-toe and Nim\./,
  );
});

test("the public puzzle has a clean route and a discoverable move request", async () => {
  const route = "/hold-the-draw";
  const html = await read("hold-the-draw.html");
  const rewrites = JSON.parse(await read("vercel.json")).rewrites;
  for (const source of [route, route + "/"]) {
    assert.equal(rewrites.find((entry: {source: string}) => entry.source === source)?.destination, route + ".html");
  }
  const origin = "https://builderwars.com";
  assert.ok(html.includes(origin + route));
  assert.ok((await read("public/sitemap.xml")).includes(`<loc>${origin}${route}</loc>`));
  const request = "/challenges/hold-the-draw.move.json";
  assert.ok(html.includes(request));
  assert.ok((await read("public/llms.txt")).includes(origin + request));

  const fixture = JSON.parse(await read("public" + request));
  const match = JSON.parse(await read("public/competition/launch-ttt-v1/matches/launch-ttt-v1-02-0-0.json"));
  const {replay} = await import("./src/records");
  const {legalMoves} = await import("./src/games");
  const {state} = replay({...match.record, events: match.record.events.slice(0, 3)});
  assert.equal(fixture.schema, "builderwars.move.v1");
  assert.deepEqual(fixture.game, state.rules);
  assert.deepEqual(fixture.moves, state.moves);
  assert.deepEqual(fixture.position, state.cells);
  assert.equal(fixture.turn, state.turn);
  assert.deepEqual(fixture.legalMoves, legalMoves(state));
});
