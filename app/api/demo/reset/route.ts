import { NextResponse } from "next/server";
import { resetDemo } from "../../../../lib/database";
import { publicError } from "../../../../lib/public-error";

export async function POST(request: Request) {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    return NextResponse.json({ message: "Send a JSON reset request." }, { status: 415 });
  }
  try {
    return NextResponse.json(await resetDemo(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ message: publicError(error, "Couldn’t reset the demo. Please try again.") }, { status: 503 });
  }
}
