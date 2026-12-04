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
const guestName = "Avery";
const guestEmail = "avery@example.test";
const firstText = "Kyoto is known for shojin ryori, a vegetarian temple cuisine.";
const followUp = " Would you like to try it on your trip?";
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
      if (body.messages.some(({ content }) => content.includes(guestEmail))) {
        response.writeHead(422).end(JSON.stringify({ error: { message: "Signup email reached the model." } }));
        return;
      }
      if (!body.stream) {
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({
          destinations: ["Kyoto"],
          dietaryPreference: { value: "vegetarian", evidence: "I’m vegetarian" },
        }) } }] }));
        return;
      }
      if (!body.messages.some(({ content }) => content.includes('"name":"Kyoto"') && content.includes("shojin ryori"))) {
        response.writeHead(422).end(JSON.stringify({ error: { message: "Expected the Kyoto fixture in reply context." } }));
        return;
      }
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      const event = (delta, finishReason = null) => `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finishReason }] })}\n\n`;
      response.write(event({ content: firstText }));
      await providerMayFinish;
      response.end(interrupted ? "" : event({ content: followUp }) + event({}, "stop") + "data: [DONE]\n\n");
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
    getProfile: (cookie) => fetch(`${app.origin}/api/profile`, { headers: cookie ? { Cookie: cookie } : undefined }),
    signup: (cookie, name = guestName, email = guestEmail) => post(app.origin, "signup", cookie, { name, email }),
    chat: (cookie) => post(app.origin, "chat", cookie, { message }),
  };
}

function post(origin, route, cookie, body) {
  return fetch(`${origin}/api/${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
}

async function newGuest(app) {
  const firstRead = await app.getProfile();
  assert.equal(firstRead.status, 200, "a fresh browser can start its travel profile");
  const cookieHeader = firstRead.headers.get("set-cookie");
  assert.match(cookieHeader ?? "", /HttpOnly/i);
  const anonymous = await firstRead.json();
  assert.deepEqual(anonymous, { name: null, conversationId: null, profile: {}, messages: [] });
  return cookieHeader.split(";")[0];
}

test("a fresh guest signs up, sees Kyoto context stream, and reloads a saved dietary preference", { timeout: 25_000 }, async (t) => {
  const app = await fixture(t);
  const cookie = await newGuest(app);
  const signup = await app.signup(cookie);
  assert.equal(signup.status, 200, "a fresh browser can sign up for the demo");
  const signedUp = await signup.json();
  assert.equal(signedUp.name, guestName);
  assert.equal(signedUp.messages.length, 1);
  const [greeting] = signedUp.messages;
  assert.equal(greeting.role, "assistant");
  assert.match(greeting.content, /Avery.*where.*go/i);
  assert.ok(!JSON.stringify(signedUp).includes(guestEmail));

  const stream = await app.chat(cookie);
  assert.equal(stream.status, 200);
  assert.match(stream.headers.get("content-type"), /^text\/event-stream/);
  assert.match(stream.headers.get("cache-control"), /no-transform/);

  const events = browserEvents(stream.body);
  assert.equal((await events.next()).value.type, "status");
  assert.deepEqual((await events.next()).value, {
    type: "status", phase: "looking-up", destinations: ["Kyoto"],
  }, "the server reports checking Kyoto before any reply text");
  assert.deepEqual((await events.next()).value, {
    type: "status", phase: "thinking",
  }, "the lookup status ends after the lookup and before waiting for reply text");
  assert.deepEqual((await events.next()).value, {
    type: "profile-preview", profile: { dietaryPreference: "vegetarian" },
  });
  assert.deepEqual((await events.next()).value, { type: "delta", text: firstText });
  const beforeCompletion = await app.getProfile(cookie);
  assert.deepEqual((await beforeCompletion.json()).profile, {});

  app.finish();
  const rest = [];
  for await (const event of events) rest.push(event);
  assert.equal(rest.length, 2);
  assert.deepEqual(rest[0], { type: "delta", text: followUp });
  const { timings, ...receipt } = rest[1];
  assert.deepEqual(receipt, { type: "done", profile: { dietaryPreference: "vegetarian" }, profileChanged: true });
  assert.deepEqual(Object.keys(timings).sort(), ["databaseMs", "extractionMs", "firstTextMs", "generationMs", "lookupMs"]);
  for (const duration of Object.values(timings)) {
    assert.ok(Number.isFinite(duration) && duration >= 0, "stage duration is a nonnegative number");
  }

  const reloaded = await app.getProfile(cookie);
  assert.equal(reloaded.status, 200);
  const snapshot = await reloaded.json();
  assert.equal(snapshot.name, guestName);
  assert.ok(!JSON.stringify(snapshot).includes(guestEmail));
  assert.deepEqual(snapshot.profile, { dietaryPreference: "vegetarian" });
  assert.deepEqual(snapshot.messages, [
    greeting,
    { role: "user", content: message },
    { role: "assistant", content: firstText + followUp },
  ]);

  const repeated = await app.chat(cookie);
  const repeatedEvents = await Array.fromAsync(browserEvents(repeated.body));
  assert.ok(!repeatedEvents.some(({ type }) => type === "profile-preview"));
  assert.equal(repeatedEvents.at(-1).type, "done");
  assert.equal(repeatedEvents.at(-1).profileChanged, false);

  const otherCookie = await newGuest(app);
  assert.notEqual(otherCookie, cookie);
  const otherSignup = await app.signup(otherCookie, "Riley", "riley@example.test");
  assert.equal(otherSignup.status, 200);
  const other = await otherSignup.json();
  assert.notEqual(other.conversationId, snapshot.conversationId);
  assert.equal(other.name, "Riley");
  assert.deepEqual(other.profile, {});
  assert.equal(other.messages.length, 1);
  assert.match(other.messages[0].content, /Riley.*where.*go/i);
});

test("missing name and invalid email stay incomplete and return field errors", { timeout: 25_000 }, async (t) => {
  const app = await fixture(t);
  const cookie = await newGuest(app);
  const signup = await app.signup(cookie, " ", "not-an-email");
  assert.equal(signup.status, 400);
  assert.deepEqual((await signup.json()).fieldErrors, {
    name: ["Enter your name."],
    email: ["Enter a valid email address."],
  });
  assert.equal((await (await app.getProfile(cookie)).json()).name, null);
  assert.equal((await app.chat(cookie)).status, 403);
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
    const cookie = await newGuest(app);
    const signup = await app.signup(cookie);
    assert.equal(signup.status, 200);
    const before = await signup.json();
    app.finish();
    const response = await app.chat(cookie);
    assert.equal(response.status, 200);
    const events = await Array.fromAsync(browserEvents(response.body));
    assert.deepEqual(events.find(({ type }) => type === "profile-preview"), {
      type: "profile-preview", profile: { dietaryPreference: "vegetarian" },
    });
    assert.ok(events.some(({ type, text }) => type === "delta" && text === firstText));
    assert.equal(events.at(-1).type, "error");
    assert.ok(!events.some(({ type }) => type === "done"));
    assert.deepEqual(await (await app.getProfile(cookie)).json(), before);
  });
}
