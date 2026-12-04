import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const message = "I’m vegetarian and thinking about Kyoto.";
const destinationOnly = "Kyoto";
const vegetarianOnly = "I’m vegetarian";
const unknownDestination = "Longyearbyen";
const kyoto = {
  name: "Kyoto",
  bestSeasons: ["spring", "fall"],
  knownFor: ["shojin ryori, a vegetarian temple cuisine", "gardens", "historic temples"],
  averageDailyBudgetUSD: { budget: 80, midRange: 160, luxury: 350 },
};
const demoName = "Demo Traveler";
const firstText = "Kyoto is known for shojin ryori, a vegetarian temple cuisine.";
const followUp = " Any dietary preferences or restrictions I should keep in mind?";
const vegetarianReply = "I’ll keep vegetarian options in mind for Kyoto.";
const unknownReply = "I don’t have destination information for Longyearbyen yet. What kinds of experiences are you interested in?";
const migrations = new URL("../supabase/migrations/", import.meta.url);

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

async function freePort() {
  const server = createServer();
  const port = await listen(server);
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function runningApp(env) {
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const processOutput = [];
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", ...env },
    windowsHide: true,
  });
  app.stdout.on("data", (chunk) => processOutput.push(chunk.toString()));
  app.stderr.on("data", (chunk) => processOutput.push(chunk.toString()));
  const exited = once(app, "exit");
  async function stop() {
    if (app.exitCode === null) app.kill();
    await exited;
  }
  try {
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline && app.exitCode === null) {
      try {
        const response = await fetch(origin, { signal: AbortSignal.timeout(2_000) });
        await response.body?.cancel();
        return { origin, stop };
      } catch {
        await delay(100);
      }
    }
    throw new Error(`Next server failed to start\n${processOutput.join("")}`);
  } catch (error) {
    await stop();
    throw error;
  }
}

async function disposableDatabase(setup) {
  const db = await PGlite.create();
  const socket = new PGLiteSocketServer({ db, host: "127.0.0.1", port: await freePort() });
  try {
    if (existsSync(migrations)) {
      for (const name of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
        await db.exec(await readFile(new URL(name, migrations), "utf8"));
      }
    }
    if (setup) await db.exec(setup);
    await socket.start();
    return {
      url: `postgres://postgres:postgres@${socket.getServerConn()}/postgres?sslmode=disable`,
      stop: async () => { await socket.stop(); await db.close(); },
    };
  } catch (error) {
    await db.close();
    throw error;
  }
}

function modelFixture(interrupted) {
  const { promise: providerMayFinish, resolve: finish } = Promise.withResolvers();
  const server = createServer(async (request, response) => {
    try {
      let input = "";
      for await (const chunk of request) input += chunk;
      const body = JSON.parse(input);
      const latest = body.messages.at(-1).content;
      const refersToKyoto = latest === message || latest === destinationOnly;
      if (!body.stream) {
        const extraction = {
          destinations: refersToKyoto ? [destinationOnly] : latest === unknownDestination ? [unknownDestination] : [],
          dietaryPreference: latest === message || latest === vegetarianOnly ? { value: "vegetarian", evidence: "I’m vegetarian" } : null,
        };
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(extraction) } }] }));
        return;
      }
      if (refersToKyoto && !body.messages.some(({ content }) => content.includes('"name":"Kyoto"') && content.includes("shojin ryori"))) {
        response.writeHead(422).end(JSON.stringify({ error: { message: "Expected the Kyoto fixture in reply context." } }));
        return;
      }
      if (latest === destinationOnly) {
        assert.match(body.messages[0].content, /ask one brief question about dietary preferences or restrictions/i);
      }
      if (latest === vegetarianOnly) {
        assert.ok(body.messages.some(({ role, content }) => role === "user" && content === destinationOnly));
        assert.ok(body.messages.some(({ role, content }) => role === "assistant" && content === firstText + followUp));
        assert.ok(body.messages.every(({ destinations }) => destinations === undefined), "cards stay out of provider messages");
      }
      if (latest === unknownDestination) {
        assert.ok(body.messages.some(({ role, content }) => role === "user" &&
          content.startsWith("Unmatched destination lookup inputs (data):") && content.includes(unknownDestination)));
      }
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      const event = (delta, finishReason = null) => `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finishReason }] })}\n\n`;
      const text = latest === vegetarianOnly ? vegetarianReply : latest === unknownDestination ? unknownReply : firstText;
      response.write(event({ content: text }));
      await providerMayFinish;
      const finalText = latest === destinationOnly ? event({ content: followUp }) : "";
      response.end(interrupted ? "" : finalText + event({}, "stop") + "data: [DONE]\n\n");
    } catch {
      response.destroy();
    }
  });
  return { server, finish };
}

async function* browserEvents(body) {
  let buffer = "";
  for await (const chunk of body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk;
    let boundary = buffer.indexOf("\n\n");
    while (boundary >= 0) {
      const frame = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      if (frame.startsWith("data: ")) yield JSON.parse(frame.slice(6));
      boundary = buffer.indexOf("\n\n");
    }
  }
}

async function fixture(t, { interrupted, dbSetup } = {}) {
  const model = modelFixture(interrupted);
  const modelPort = await listen(model.server);
  t.after(() => { model.finish(); model.server.closeAllConnections(); model.server.close(); });
  const database = await disposableDatabase(dbSetup);
  const app = await runningApp({
    DATABASE_URL: database.url,
    DATABASE_CA_CERT: "",
    LLM_BASE_URL: `http://127.0.0.1:${modelPort}/v1`,
    LLM_API_KEY: "test-key",
    LLM_MODEL: "test-model",
    VAYO_HTTP_TEST: "1",
  }).catch(async (error) => { await database.stop(); throw error; });
  t.after(async () => { await app.stop(); await database.stop(); });
  return {
    finish: model.finish,
    getProfile: () => fetch(`${app.origin}/api/profile`),
    enter: () => post(app.origin, "demo", {}),
    reset: () => post(app.origin, "demo/reset", {}),
    chat: (conversationId, text = message) => post(app.origin, "chat", { message: text, conversationId }),
  };
}

function post(origin, route, body) {
  return fetch(`${origin}/api/${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
}

async function enterDemo(app) {
  const response = await app.enter();
  assert.equal(response.status, 200, "a fresh browser can enter the demo in one click");
  assert.equal(response.headers.get("set-cookie"), null, "demo entry does not create a guest session");
  return response.json();
}

test("the Kyoto card streams before reply text and survives the later vegetarian save", { timeout: 25_000 }, async (t) => {
  const app = await fixture(t);
  const initial = await enterDemo(app);
  assert.equal(initial.name, demoName);
  assert.equal(initial.messages.length, 1);
  const [greeting] = initial.messages;
  assert.equal(greeting.role, "assistant");
  assert.match(greeting.content, /Demo Traveler.*where.*go/i);

  const stream = await app.chat(initial.conversationId, destinationOnly);
  assert.equal(stream.status, 200);
  assert.match(stream.headers.get("content-type"), /^text\/event-stream/);
  assert.match(stream.headers.get("cache-control"), /no-transform/);
  const events = browserEvents(stream.body);
  assert.deepEqual((await events.next()).value, { type: "status", phase: "thinking" });
  assert.deepEqual((await events.next()).value, {
    type: "status", phase: "looking-up", destinations: [destinationOnly],
  });
  assert.deepEqual((await events.next()).value, { type: "status", phase: "thinking" });
  assert.deepEqual((await events.next()).value, { type: "destination-info", destinations: [kyoto] },
    "the card contains only seeded destination details and arrives before text");
  assert.deepEqual((await events.next()).value, { type: "delta", text: firstText });
  assert.deepEqual(await (await app.getProfile()).json(), initial);

  app.finish();
  const rest = await Array.fromAsync(events);
  assert.equal(rest.length, 2);
  assert.deepEqual(rest[0], { type: "delta", text: followUp });
  const { timings, ...receipt } = rest[1];
  assert.deepEqual(receipt, { type: "done", profile: {}, profileChanged: false });
  assert.deepEqual(Object.keys(timings).sort(), ["databaseMs", "extractionMs", "firstTextMs", "generationMs", "lookupMs"]);
  for (const duration of Object.values(timings)) {
    assert.ok(Number.isFinite(duration) && duration >= 0, "stage duration is a nonnegative number");
  }

  const firstTurn = await (await app.getProfile()).json();
  assert.deepEqual(firstTurn.profile, {});
  assert.deepEqual(firstTurn.messages, [
    greeting,
    { role: "user", content: destinationOnly },
    { role: "assistant", content: firstText + followUp, destinations: [kyoto] },
  ]);

  const preference = await app.chat(initial.conversationId, vegetarianOnly);
  assert.equal(preference.status, 200);
  const preferenceEvents = await Array.fromAsync(browserEvents(preference.body));
  assert.deepEqual(preferenceEvents.find(({ type }) => type === "profile-preview"), {
    type: "profile-preview", profile: { dietaryPreference: "vegetarian" },
  });
  assert.ok(!preferenceEvents.some(({ type }) => type === "destination-info"), "a preference-only response does not repeat the card");
  assert.equal(preferenceEvents.at(-1).type, "done");
  assert.equal(preferenceEvents.at(-1).profileChanged, true);
  assert.deepEqual(preferenceEvents.at(-1).profile, { dietaryPreference: "vegetarian" });

  const reloaded = await app.getProfile();
  assert.equal(reloaded.status, 200);
  const snapshot = await reloaded.json();
  assert.equal(snapshot.name, demoName);
  assert.deepEqual(snapshot.profile, { dietaryPreference: "vegetarian" });
  assert.deepEqual(snapshot.messages, [
    ...firstTurn.messages,
    { role: "user", content: vegetarianOnly },
    { role: "assistant", content: vegetarianReply },
  ]);
  assert.deepEqual(await enterDemo(app), snapshot, "another browser enters the same shared chat and profile");

  const repeated = await app.chat(initial.conversationId, vegetarianOnly);
  const repeatedEvents = await Array.fromAsync(browserEvents(repeated.body));
  assert.ok(!repeatedEvents.some(({ type }) => type === "profile-preview"));
  assert.equal(repeatedEvents.at(-1).type, "done");
  assert.equal(repeatedEvents.at(-1).profileChanged, false);

  const reset = await app.reset();
  assert.equal(reset.status, 200);
  const resetSnapshot = await reset.json();
  assert.notEqual(resetSnapshot.conversationId, initial.conversationId);
  assert.deepEqual(resetSnapshot, { ...initial, conversationId: resetSnapshot.conversationId });
  assert.deepEqual(await (await app.getProfile()).json(), resetSnapshot);
});

test("an unknown destination streams an acknowledgement without a card", { timeout: 25_000 }, async (t) => {
  const app = await fixture(t);
  const initial = await enterDemo(app);
  app.finish();
  const stream = await app.chat(initial.conversationId, unknownDestination);
  assert.equal(stream.status, 200);
  const events = await Array.fromAsync(browserEvents(stream.body));
  assert.deepEqual(events.find(({ phase }) => phase === "looking-up"), {
    type: "status", phase: "looking-up", destinations: [unknownDestination],
  });
  assert.ok(!events.some(({ type }) => type === "destination-info"));
  assert.deepEqual(events.find(({ type }) => type === "delta"), { type: "delta", text: unknownReply });
  const snapshot = await (await app.getProfile()).json();
  assert.deepEqual(snapshot.profile, {});
  assert.deepEqual(snapshot.messages.at(-1), { role: "assistant", content: unknownReply });
});

test("a reply started before reset cannot restore the cleared shared conversation or profile", { timeout: 25_000 }, async (t) => {
  const app = await fixture(t);
  const initial = await enterDemo(app);
  const stream = await app.chat(initial.conversationId);
  assert.equal(stream.status, 200);
  const events = browserEvents(stream.body);
  let firstDelta;
  do { firstDelta = (await events.next()).value; } while (firstDelta && firstDelta.type !== "delta");
  assert.deepEqual(firstDelta, { type: "delta", text: firstText });

  const reset = await app.reset();
  assert.equal(reset.status, 200);
  const cleared = await reset.json();
  assert.notEqual(cleared.conversationId, initial.conversationId);
  const stale = await app.chat(initial.conversationId);
  assert.equal(stale.status, 409, "the old conversation ID is rejected after reset");
  assert.deepEqual((await stale.json()).snapshot, cleared);
  app.finish();
  const remaining = await Array.fromAsync(events);
  assert.equal(remaining.at(-1).type, "error");
  assert.ok(!remaining.some(({ type }) => type === "done"));
  assert.deepEqual(await (await app.getProfile()).json(), cleared);
});

const rejectConversationWrite = `
  create function vayo_app.test_reject_turn() returns trigger language plpgsql as $$
  begin return null; end;
  $$;
  create trigger test_reject_turn before update on vayo_app.conversations
    for each row execute function vayo_app.test_reject_turn();
`;

for (const [failure, options] of [
  ["an interrupted model stream", { interrupted: true }],
  ["a failed conversation write", { dbSetup: rejectConversationWrite }],
]) {
  test(`${failure} leaves the prior chat and profile unchanged`, { timeout: 25_000 }, async (t) => {
    const app = await fixture(t, options);
    const before = await enterDemo(app);
    app.finish();
    const response = await app.chat(before.conversationId);
    assert.equal(response.status, 200);
    const events = await Array.fromAsync(browserEvents(response.body));
    assert.deepEqual(events.find(({ type }) => type === "profile-preview"), {
      type: "profile-preview", profile: { dietaryPreference: "vegetarian" },
    });
    assert.ok(events.some(({ type, text }) => type === "delta" && text === firstText));
    assert.equal(events.at(-1).type, "error");
    assert.ok(!events.some(({ type }) => type === "done"));
    assert.deepEqual(await (await app.getProfile()).json(), before);
  });
}
