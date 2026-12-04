import { NextRequest, NextResponse } from "next/server";
import { chatInputSchema, type ChatEvent, type Message } from "../../../lib/contract";
import { readSnapshot, saveTurn } from "../../../lib/database";
import { configuredModel } from "../../../lib/model";
import { publicError } from "../../../lib/public-error";
import { guestSession } from "../../../lib/session";

export async function POST(request: NextRequest) {
  const guest = guestSession(request);
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    return guest.respond(NextResponse.json({ message: "Send a JSON chat message." }, { status: 415 }));
  }
  const input = chatInputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return guest.respond(NextResponse.json({ message: "Enter a message to continue." }, { status: 400 }));
  }

  try {
    const snapshot = await readSnapshot(guest.id);
    if (!snapshot.name) {
      return guest.respond(NextResponse.json({ message: "Complete demo signup to start chatting." }, { status: 403 }));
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
          emit({ type: "status" });
          const { destinations, profile } = await model.prepareReply(message.content, signal);
          let reply = "";
          for await (const text of model.reply([...snapshot.messages, message], snapshot.profile, destinations, signal)) {
            reply += text;
            emit({ type: "delta", text });
          }
          if (!reply.trim()) throw new Error("Empty model reply");
          signal.throwIfAborted();
          const savedProfile = await saveTurn(guest.id, [message, { role: "assistant", content: reply }], profile);
          if (!cancel.signal.aborted && !request.signal.aborted) emit({ type: "done", profile: savedProfile });
        } catch (error) {
          if (cancel.signal.aborted || request.signal.aborted) return;
          emit({ type: "error", message: publicError(error, "The chat turn could not be completed. Please try again.") });
        } finally {
          if (!cancel.signal.aborted && !request.signal.aborted) controller.close();
        }
      },
      cancel() { cancel.abort(); },
    });
    return guest.respond(new NextResponse(stream, {
      headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "private, no-store, no-transform" },
    }));
  } catch (error) {
    return guest.respond(NextResponse.json({ message: publicError(error, "The chat is unavailable. Please try again.") }, { status: 503 }));
  }
}
