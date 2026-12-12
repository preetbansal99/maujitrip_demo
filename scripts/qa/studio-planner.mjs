// node --test scripts/qa/studio-planner.mjs
// Exercise the real Studio render and notebook restore. No credentials or live
// providers. Browser focus, responsive layout and interactions are separate QA.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { register } from "node:module";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import html from "next/dist/compiled/node-html-parser/index.js";

register("./planner-loader.mjs", import.meta.url);
const { PlannerConversation } = await import("@/app/planner/PlannerConversation");
const { TripReply } = await import("@/app/planner/TripReply");
const { ACTIVE_KEY, CHAT_KEY, freshSession, replyText } = await import("@/app/planner/chat-store");
const { chatTurn } = await import("@/lib/ai/chat-turn");
const realFetch = globalThis.fetch;
let requests = 0;
globalThis.fetch = () => { requests++; throw Error("Unexpected network request"); };
after(() => {
  globalThis.fetch = realFetch;
  assert.equal(requests, 0, "No data may leave during render or notebook restore");
});

const render = (component, props) => html.parse(renderToStaticMarkup(createElement(component, props)));
function one(root, selector) {
  const matches = root.querySelectorAll(selector);
  assert.equal(matches.length, 1, selector);
  return matches[0];
}

// The existing loader simulates a hydrated browser when window exists.
function screen(chat = freshSession(), search = "") {
  const data = new Map([[CHAT_KEY, JSON.stringify([chat])], [ACTIVE_KEY, chat.id]]);
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const localStorage = { getItem: key => data.get(key) ?? null };
  Object.defineProperty(globalThis, "localStorage", { value: localStorage, configurable: true });
  globalThis.window = { localStorage, location: { search } };
  try {
    return render(PlannerConversation);
  } finally {
    delete globalThis.window;
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
}

function conversation(...turns) {
  const chat = freshSession();
  for (const content of turns) {
    const before = chat.plannerState;
    const turn = chatTurn(content, before);
    chat.messages.push(
      { role: "user", id: crypto.randomUUID(), before, content },
      { role: "assistant", id: crypto.randomUUID(), content: turn.reply, plan: turn.plan, feasibility: turn.feasibility }
    );
    chat.plannerState = turn.plannerState;
    chat.chips = turn.chips;
  }
  return chat;
}

function composer(doc) {
  one(doc, "h1");
  const main = one(doc, "main");
  const field = one(main, 'textarea[aria-label="Describe your trip"]');
  const send = one(main, 'button[aria-label="Send"]');
  const note = one(main, "#planner-data-use");
  for (const node of [field, send]) {
    assert.ok(node.getAttribute("aria-describedby")?.split(" ").includes(note.id));
  }
  assert.match(note.structuredText, /Groq/i);
  assert.doesNotMatch(note.structuredText, /APInex|OpenRouter/i);
  const ideas = one(main, 'dialog[aria-describedby="trip-ideas-data-use"]');
  assert.match(one(ideas, "#trip-ideas-data-use").structuredText, /recent messages.*Groq/i);
  assert.match(note.structuredText, /recent (?:chat|messages|conversation|turns)/i);
  assert.doesNotMatch(note.structuredText, /only your destination/i);
  assert.doesNotMatch(main.structuredText, /ask the free model|choose a model|enable ai|select a model/i);
  assert.equal(main.querySelectorAll('select, input[type=password], dialog[open]').length, 0);
  return { main, field, send };
}

test("Studio guest entry has one composer and local photography, never an AI opt-in or a transcript", () => {
  const doc = screen();
  const { main, send } = composer(doc);
  one(main, ".planner-scene");
  one(main, 'button[aria-label="Add trip details"][aria-haspopup=dialog]');
  one(main, '[aria-label="Choose a destination"]');
  one(main, 'button[aria-label="Open chats"][aria-haspopup=dialog]');
  one(doc, 'dialog[aria-label="Recent chats"]');
  assert.ok(send.hasAttribute("disabled"));
  assert.equal(main.querySelector('[role=log]'), null);
  for (const image of main.querySelectorAll("img")) {
    const src = image.getAttribute("src");
    assert.ok(src?.startsWith("/") && existsSync(new URL("../../public" + src, import.meta.url)), src);
    assert.ok(image.hasAttribute("alt"), src);
  }
});

test("A service destination arrives editable and unsent; unknown or conflicting values stay blank", () => {
  for (const [raw, text] of [["Hyderabad", "Plan a trip to Hyderabad"], ["Goa", "Plan a trip to Goa"],
    ["Leh+Ladakh", "Plan a trip to Leh Ladakh"], ["Goa&destination=Bali", ""], ["hello+Goa", ""]]) {
    const { main, field, send } = composer(screen(freshSession(), "?destination=" + raw));
    assert.equal(field.text, text);
    assert.equal(send.hasAttribute("disabled"), !text);
    assert.equal(field.hasAttribute("readonly") || field.hasAttribute("disabled"), false);
    assert.equal(main.querySelector('[role=log]'), null);
  }
});

function itinerary(chat, days) {
  const { main } = composer(screen(chat));
  assert.equal(main.querySelector(".planner-scene"), null);
  const log = one(main, '[role=log][aria-label="Trip conversation"]');
  one(main, 'button[aria-label="Jump to latest"]');
  assert.equal(log.querySelector('button[aria-label="Regenerate"]'), null, "Do not replay legacy turns to Groq");
  const reply = log.querySelectorAll("article").at(-1);
  one(reply, 'button[aria-label="Copy reply"]');
  one(reply, 'button[aria-label="Read reply aloud"]');
  const list = one(log, 'ol[aria-label="Day-by-day itinerary"]');
  const rows = list.querySelectorAll("li");
  assert.equal(rows.length, days);
  const text = replyText(chat.messages.at(-1));
  rows.forEach((row, index) => {
    const day = "Day " + (index + 1) + ":";
    assert.ok(row.structuredText.includes(day), day + " missing from outline");
    assert.ok(text.includes(day), day + " missing from copy or read aloud");
  });
  return reply.structuredText;
}

const bali = ["i wanna to bali buddy", "can we do 15 days", "3 Adults (Friends)"];
test("Bali: restored open itinerary displays all 15 days in order without a price or stale actions", () => {
  const chat = conversation(...bali, "no limit");
  const text = itinerary(chat, 15);
  assert.match(text, /no budget cap/i);
  assert.match(text, /3 travellers/i);
  assert.doesNotMatch(text, /₹|save trip|plan it|5D\/4N|what is your total budget/i);
});

test("Bali: a real cap shows the calculated estimate and Save only with the priced itinerary", () => {
  const chat = conversation(...bali, "₹5,00,000");
  const text = itinerary(chat, 15);
  const { estimatedTotalInr } = chat.messages.at(-1).plan;
  assert.ok(text.includes(estimatedTotalInr.toLocaleString("en-IN")));
  assert.match(text, /save trip/i);
  assert.doesNotMatch(text, /no budget cap applied|5D\/4N/i);
});

test("Regenerate and Retry remain available on Groq turns only, never old saved prompts", () => {
  for (const source of ["studio-live", "studio-apinex-v1", "studio-groq-v1"]) {
    const chat = freshSession();
    chat.messages.push({ id: crypto.randomUUID(), role: "user", content: "Bali", before: chat.plannerState, source });
    const current = source === "studio-groq-v1";
    const stopped = composer(screen(chat)).main;
    assert.equal(stopped.structuredText.includes("Retry message"), current);
    chat.messages.push({ id: crypto.randomUUID(), role: "assistant", content: "Start in Ubud.", source });
    const { main } = composer(screen(chat));
    const reply = one(main, 'article[data-role="assistant"]');
    assert.match(reply.structuredText, /Start in Ubud/);
    assert.match(reply.structuredText, /AI-generated trip advice/);
    assert.equal(main.structuredText.includes("Retry message"), false);
    const regenerate = reply.querySelector('button[aria-label="Regenerate"]');
    assert.equal(!!regenerate, current);
    if (current) assert.equal(regenerate.getAttribute("aria-describedby"), "planner-data-use");
  }
});

test("A simulated provider tip is plain text exactly once; only reviewed local sources become links", () => {
  const text = "Try [this route](/flights) and <b>light layers</b>.";
  const msg = { role: "assistant", content: text, liveAi: { status: "live", text },
    sources: [{ label: "Guide", href: "/holidays" }, { label: "External", href: "https://example.test/" }] };
  const reply = render(TripReply, { msg, loading: false });
  assert.equal(reply.structuredText.split(text).length, 2);
  assert.equal(reply.querySelector("b"), null);
  assert.equal(one(reply, "a").getAttribute("href"), "/holidays");
  assert.doesNotMatch(reply.structuredText, /External/);
});
