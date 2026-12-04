import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const cookieName = "vayo_guest";

export function guestSession(request: NextRequest) {
  const existing = z.uuidv4().safeParse(request.cookies.get(cookieName)?.value);
  const id = existing.success ? existing.data : randomUUID();
  return {
    id,
    respond(response: NextResponse) {
      if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "private, no-store");
      if (!existing.success) {
        response.cookies.set(cookieName, id, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });
      }
      return response;
    },
  };
}
