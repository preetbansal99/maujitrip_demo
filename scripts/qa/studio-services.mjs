// node --test scripts/qa/studio-services.mjs
// Real React route output, shared navigation, form defaults and reviewed catalogue.
// No worker/identity, provider or remote network. Run browser QA separately for interactions.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement } from "react";
import { renderToReadableStream } from "react-dom/server";
import html from "next/dist/compiled/node-html-parser/index.js";

register("./planner-loader.mjs", import.meta.url, { data: { servicePages: true } });
const { catalogQuery, readCatalog, readPackage } = await import("@/lib/server/catalog");
const services = ["/hotels", "/flights", "/bus", "/activities"];
const base = "https://studio.test";
const year = new Date().getUTCFullYear() + 1;
const start = year + "-02-05", end = year + "-02-08";
const local = (path) => new URL("../../" + path, import.meta.url);
const links = (root) => root.querySelectorAll("a[href]").map(a => new URL(a.getAttribute("href"), base));
const text = root => root.structuredText.replace(/\s+/g, " ").trim();
const pathMatch = (path, params = {}) => link => link.pathname === path &&
  Object.entries(params).every(([name, value]) => link.searchParams.get(name) === value);

async function render(path, query = {}) {
  globalThis.studioPath = path;
  const route = path.replace(/^\/flights-routes\/[^/]+$/, "/flights-routes/[slug]")
                    .replace(/^\/holidays\/packages\/[^/]+$/, "/holidays/packages/[slug]");
  const page = (await import("@/app" + (route === "/" ? "" : route) + "/page")).default;
  const props = { searchParams: Promise.resolve(query), params: Promise.resolve({ slug: path.split("/").at(-1) }) };
  const stream = await renderToReadableStream(createElement(page, props));
  await stream.allReady;
  const doc = html.parse(await new Response(stream).text());
  assert.equal(doc.querySelectorAll("main").length, 1, path);
  assert.equal(doc.querySelectorAll("h1").length, 1, path);
  const main = doc.querySelector("main");
  assert.ok(doc.querySelector("header button[aria-controls=mobile-menu]"), path + " menu");
  for (const node of [doc.querySelector("dialog"), doc.querySelector("footer")]) {
    for (const to of [...services, "/planner"]) assert.ok(links(node).some(pathMatch(to)), path + " → " + to);
  }
  for (const img of doc.querySelectorAll("img")) {
    const src = img.getAttribute("src");
    assert.ok(src?.startsWith("/") && existsSync(local("public" + src)), path + " missing local image: " + src);
    assert.ok(img.hasAttribute("alt"), path + " missing image alternative: " + src);
  }
  for (const url of links(doc)) {
    assert.equal(url.origin, base, "non-local link: " + url);
    if (url.pathname.startsWith("/holidays/packages/")) {
      assert.ok(await readPackage(url.pathname.split("/").at(-1)), "unknown package: " + url);
    } else if (!url.pathname.startsWith("/flights-routes/") && !url.pathname.startsWith("/holidays/themes/")) {
      assert.ok(existsSync(local("app" + url.pathname + "/page.tsx")), "missing local page: " + url);
    }
  }
  assert.doesNotMatch(text(main), /\b(?:NaN|undefined|Invalid Date|book now|pay now)\b/i);
  return main;
}

function search(root, path, defaults = {}) {
  const form = root.querySelectorAll("form[action]").find(f => new URL(f.getAttribute("action"), base).pathname === path);
  assert.ok(form, "missing search form for " + path);
  assert.equal(form.getAttribute("method")?.toLowerCase() || "get", "get");
  assert.ok(form.querySelector("button[type=submit]"), "no submit control for " + path);
  for (const [name, expected] of Object.entries(defaults)) {
    const field = form.querySelector('[name="' + name + '"]');
    assert.ok(field, "missing " + name);
    const value = field.tagName === "SELECT" ? field.querySelector("option[selected]")?.getAttribute("value")
      : field.getAttribute("type") === "radio" ? form.querySelector('[name="' + name + '"][checked]')?.getAttribute("value")
      : field.getAttribute("value");
    // Before hydration an airport submits its human-readable label, after it the IATA code.
    const submitted = path === "/flights" && ["from","to"].includes(name)
      ? value?.match(/\(([A-Z]{3})\)$/)?.[1] ?? value : value;
    assert.equal(submitted, expected, path + " " + name);
  }
  return form;
}

test("Home keeps its holiday search, planner CTA and links into all four tools", async () => {
  const main = await render("/");
  search(main, "/holidays");
  assert.ok(links(main).some(pathMatch("/planner")));
  assert.match(text(main.querySelector("h1")), /worth the detour/i);
});

for (const path of services) {
  test(path + " has native GET search and the shared menu/footer", async () => {
    search(await render(path), path);
  });
  test(path + " unmatched search offers a way back", async () => {
    const query = ["/bus", "/flights"].includes(path) ? {from: "no-such-city", to: "Delhi"} : {destination: "no-such-place"};
    const main = await render(path, query);
    assert.match(text(main), /\b(no |couldn.t find|could not find|not listed|not found|nothing |try another|0 results)/i);
    assert.ok(links(main).some(link => link.pathname === path && !link.search), "missing clear-search route");
    search(main, path);
  });
}

test("Hotel name, city, date and party preferences survive search and pagination", async () => {
  const prefs = {checkin:start, checkout:end, adults:"3", children:"1", rooms:"2"};
  const goa = await render("/hotels", {destination:"Goa", ...prefs});
  search(goa, "/hotels", prefs);
  assert.match(text(goa), /Taj Resort & Spa, Goa/i);
  const query = {destination:"Mumbai", limit:"1", ...prefs};
  const first = await render("/hotels", query);
  const next = links(first).find(pathMatch("/hotels", {...query, page:"2"}));
  assert.ok(next, "pagination lost hotel search preferences");
  const second = await render(next.pathname, Object.fromEntries(next.searchParams));
  assert.match(text(first), /JW Marriott Mumbai Juhu/);
  assert.match(text(second), /Trident Nariman Point/);
  assert.ok(links(second).some(link => pathMatch("/hotels", query)(link) && Number(link.searchParams.get("page") || 1) === 1));
});

test("Round trip preserves both legs, dates, party and cabin", async () => {
  const query = {from:"DEL", to:"BOM", trip:"round", departure:start, return:end, adults:"2", children:"1", infants:"1", cabin:"Business"};
  const main = await render("/flights", query);
  search(main, "/flights", query);
  assert.match(text(main), /outbound/i);
  assert.match(text(main), /return/i);
  assert.ok(links(main).some(pathMatch("/flights-routes/delhi-to-mumbai")));
  assert.ok(links(main).some(pathMatch("/flights-routes/mumbai-to-delhi")));
});

test("Missing return and legacy Bangalore–Goa do not invent a flight", async () => {
  const main = await render("/flights", {from:"DEL", to:"GOI", trip:"round"});
  assert.ok(links(main).some(pathMatch("/flights-routes/delhi-to-goa")));
  assert.match(text(main), /no (?:matching |listed )?(?:return |route|flight)|not (?:listed|published|in (?:the|this))|no match/i);
  const goa = await render("/flights-routes/bangalore-to-goa");
  assert.match(text(goa), /no (?:matching |listed )?(?:route|flight)|not (?:listed|published|in (?:the|this))|no match/i);
  search(await render("/flights-routes/bangalore-to-delhi"), "/flights", {from:"BLR",to:"DEL"});
});

test("Every published flight corridor opens with the right pre-filled airport pair", async () => {
  const {items, total} = await readCatalog("flights", catalogQuery({limit:"48"}));
  assert.equal(items.length, total);
  for (const row of items) {
    const main = await render("/flights-routes/" + row.slug);
    search(main, "/flights", {from:row.fromCode || row.origin, to:row.toCode || row.destination});
  }
});

test("Bus search preserves direction/date, supports origin-only, and reaches page two", async () => {
  const query = {from:"Chennai", to:"Hyderabad", departure:start};
  const main = await render("/bus", query);
  search(main, "/bus", query);
  assert.ok(links(main).some(pathMatch("/planner")));
  const hubs = await render("/bus", {from:"Delhi", departure:start});
  assert.match(text(hubs), /Manali/);
  const list = await render("/bus", {departure:start});
  const next = links(list).find(pathMatch("/bus", {page:"2", departure:start}));
  assert.ok(next, "missing next page or travel date");
  const second = await render(next.pathname, Object.fromEntries(next.searchParams));
  assert.match(text(second), /Mount Abu/);
});

test("Activities search resolves package inclusions, not separate tickets, and passes only safe preferences", async () => {
  const prefs = {departure:start, return:end, adults:"2", children:"1", flex:"3"};
  const main = await render("/activities", {destination:"Goa", ...prefs, extra:"drop-this"});
  assert.match(text(main), /cruise/i);
  const link = links(main).find(pathMatch("/holidays/packages/goa-family-getaway", prefs));
  assert.ok(link, "missing Goa package with preferences");
  assert.ok(!link.searchParams.has("extra"));
  assert.match(text(await render(link.pathname, Object.fromEntries(link.searchParams))), /Goa Family Getaway/i);
  assert.match(text(await render("/activities", {destination:"Kerala"})), /houseboat/i);
  assert.match(text(await render("/activities", {destination:"camel"})), /Rajasthan/i);
});
