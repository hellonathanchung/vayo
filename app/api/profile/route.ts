import { NextRequest, NextResponse } from "next/server";
import { readSnapshot } from "../../../lib/database";
import { publicError } from "../../../lib/public-error";
import { guestSession } from "../../../lib/session";

export async function GET(request: NextRequest) {
  const guest = guestSession(request);
  try {
    return guest.respond(NextResponse.json(await readSnapshot(guest.id)));
  } catch (error) {
    const message = publicError(error, "The travel profile is unavailable. Check the database connection and migration.");
    return guest.respond(NextResponse.json({ message }, { status: 503 }));
  }
}
