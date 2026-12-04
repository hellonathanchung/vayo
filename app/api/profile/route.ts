import { NextResponse } from "next/server";
import { readSnapshot } from "../../../lib/database";
import { publicError } from "../../../lib/public-error";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    return NextResponse.json(await readSnapshot(), { headers });
  } catch (error) {
    const message = publicError(error, "The travel profile is unavailable. Check the database connection and migration.");
    return NextResponse.json({ message }, { status: 503, headers });
  }
}
