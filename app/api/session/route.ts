import { handle } from "@/lib/server/gate";
import type { NextRequest } from "next/server";
export const runtime = "nodejs";
export function POST(req: NextRequest) {
  return handle(req, "session");
}
