import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getAiUsageAnalytics } from "@/lib/ai/usage-service";

export async function GET() {
  try {
    await requireRole("ADMIN");
    const analytics = await getAiUsageAnalytics();
    return NextResponse.json(analytics);
  } catch (error: any) {
    console.error("GET /api/admin/ai-usage error:", error);
    const status = error?.statusCode || (error?.message === "Unauthorized" ? 401 : 500);
    return NextResponse.json(
      { error: error?.message || "Failed to load AI usage analytics" },
      { status }
    );
  }
}
