import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { signupInputSchema } from "../../../lib/contract";
import { signUp } from "../../../lib/database";
import { publicError } from "../../../lib/public-error";
import { guestSession } from "../../../lib/session";

export async function POST(request: NextRequest) {
  const guest = guestSession(request);
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    return guest.respond(NextResponse.json({ message: "Send the signup fields as JSON." }, { status: 415 }));
  }
  const input = signupInputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return guest.respond(NextResponse.json({
      message: "Check your signup details.",
      fieldErrors: z.flattenError(input.error).fieldErrors,
    }, { status: 400 }));
  }
  try {
    return guest.respond(NextResponse.json(await signUp(guest.id, input.data)));
  } catch (error) {
    return guest.respond(NextResponse.json({
      message: publicError(error, "Couldn’t finish signup. Please try again."),
    }, { status: 503 }));
  }
}
