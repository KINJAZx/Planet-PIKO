import { handle } from "@/lib/server/gate";
import type { NextRequest } from "next/server";
export const runtime = "nodejs";
export function GET(req: NextRequest) {
  return handle(req, "story");
}
