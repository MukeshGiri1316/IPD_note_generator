import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id } = await params;

    const existing = await prisma.savedComponent.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Saved component not found" }, { status: 404 });
    }

    await prisma.savedComponent.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Saved component deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/admin/saved-components/[id] error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to delete saved component" }, { status });
  }
}
