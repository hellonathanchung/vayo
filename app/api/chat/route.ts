import { NextRequest, NextResponse } from "next/server";
import { chatInputSchema, replyWithQuestion, type ChatEvent, type Message } from "../../../lib/contract";
import { readSnapshot, saveTurn } from "../../../lib/database";
import { getDestinationInfo } from "../../../lib/destinations";
import { configuredModel } from "../../../lib/model";
import { mergeProfile, nextProfileQuestion } from "../../../lib/profile";
import { publicError } from "../../../lib/public-error";

export async function POST(request: NextRequest) {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    return NextResponse.json({ message: "Send a JSON chat message." }, { status: 415 });
  }
  const input = chatInputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ message: "Send a message with the current conversation ID." }, { status: 400 });
  }

  try {
    const snapshot = await readSnapshot();
    const conversationId = snapshot.conversationId;
    if (!conversationId) {
      return NextResponse.json({ message: "Enter the demo to start chatting." }, { status: 403 });
    }
    if (input.data.conversationId !== conversationId) {
      return NextResponse.json({
        message: "The demo was reset. Review the conversation and send your message again.",
        snapshot,
      }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
    const model = configuredModel();
    const message: Message = { role: "user", content: input.data.message };
    const cancel = new AbortController();
    const signal = AbortSignal.any([request.signal, cancel.signal, AbortSignal.timeout(45_000)]);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const emit = (event: ChatEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        try {
          emit({ type: "status", phase: "thinking" });
          const extractionStart = performance.now();
          const previous = snapshot.messages.findLast(({ role }) => role === "assistant");
          const { names, profile, conflict } = await model.extractTurn(message.content, previous, snapshot.profile, signal);
          const extractionMs = performance.now() - extractionStart;

          if (names.length) emit({ type: "status", phase: "looking-up", destinations: names });
          const lookupStart = performance.now();
          const destinations = await Promise.all(names.map(async (name) => ({ name, info: await getDestinationInfo(name) })));
          const lookupMs = names.length ? performance.now() - lookupStart : 0;
          if (names.length) emit({ type: "status", phase: "thinking" });
          const resolved = destinations.flatMap(({ info }) => info ? [info] : []);
          const cards = [...new Map(resolved.map(info => [info.name, info])).values()];
          if (cards.length) emit({ type: "destination-info", destinations: cards });
          const pendingProfile = mergeProfile(snapshot.profile, profile, conflict);
          if (pendingProfile.profileChanged) {
            emit({ type: "profile-preview", profile: pendingProfile.profile });
          }

          const previousDestinations = snapshot.messages.findLast(({ destinations }) => destinations !== undefined)?.destinations;
          const grounding = names.length ? destinations : (previousDestinations ?? []).map((info) => ({ name: info.name, info }));
          const history = [...snapshot.messages, message];
          const question = pendingProfile.conflict ? undefined : nextProfileQuestion(pendingProfile.profile, history, pendingProfile.profileChanged);

          const modelStart = performance.now();
          let firstTextAt: number | undefined;
          let reply = "";
          for await (const text of model.reply(history, pendingProfile.profile, grounding, question, pendingProfile.conflict, signal)) {
            reply += text;
            if (firstTextAt === undefined && text.trim()) firstTextAt = performance.now();
            emit({ type: "delta", text });
          }
          if (firstTextAt === undefined) throw new Error("Empty model reply");
          const generationMs = performance.now() - firstTextAt;
          signal.throwIfAborted();
          const databaseStart = performance.now();
          const assistant: Message = { role: "assistant", content: replyWithQuestion(reply, question) };
          if (names.length) assistant.destinations = cards;
          if (question) assistant.questionTopic = question.topic;
          const result = await saveTurn(conversationId, [message, assistant], pendingProfile.conflict ? {} : profile);
          const databaseMs = performance.now() - databaseStart;
          if (!cancel.signal.aborted && !request.signal.aborted) emit({
            type: "done",
            ...result,
            question,
            timings: { extractionMs, lookupMs, firstTextMs: firstTextAt - modelStart, generationMs, databaseMs },
          });
        } catch (error) {
          if (cancel.signal.aborted || request.signal.aborted) return;
          emit({ type: "error", message: publicError(error, "The chat turn could not be completed. Please try again.") });
        } finally {
          if (!cancel.signal.aborted && !request.signal.aborted) controller.close();
        }
      },
      cancel() { cancel.abort(); },
    });
    return new NextResponse(stream, {
      headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "private, no-store, no-transform" },
    });
  } catch (error) {
    return NextResponse.json({ message: publicError(error, "The chat is unavailable. Please try again.") }, { status: 503 });
  }
}
