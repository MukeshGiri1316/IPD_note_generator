import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import {
  getActiveCustomFonts,
  getBuiltInFontList,
} from "@/lib/fonts/font-service";

export async function GET() {
  try {
    await requireSession();
    const customFonts = await getActiveCustomFonts();
    return NextResponse.json({
      builtIn: getBuiltInFontList(),
      customFonts,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("GET /api/fonts error:", error);
    return NextResponse.json(
      { error: "Failed to load fonts" },
      { status: 500 }
    );
  }
}
