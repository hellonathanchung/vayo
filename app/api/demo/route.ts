import { NextResponse } from "next/server";
import { enterDemo } from "../../../lib/database";
import { publicError } from "../../../lib/public-error";

export async function POST() {
  try {
    return NextResponse.json(await enterDemo(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ message: publicError(error, "Couldn’t start the demo. Please try again.") }, { status: 503 });
  }
}
