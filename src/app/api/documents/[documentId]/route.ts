import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { DocumentStatus, Prisma } from "@prisma/client";
import { getTemplateTokenBindings } from "@/lib/tokens/token-service";
import { isVisualBuilderTemplate } from "@/lib/template-builder/builder-doc-helper";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";
import {
  ADMISSION_FULL_INCLUDE,
  resolveConsultantSignatureForDocument,
} from "@/lib/hospital/admission-context";

interface RouteParams {
  params: Promise<{ documentId: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    await requireSession();
    const { documentId } = await params;

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        admission: {
          include: ADMISSION_FULL_INCLUDE,
        },
        template: {
          include: {
            pages: { select: { id: true } },
            versions: {
              orderBy: { versionNumber: "desc" },
              take: 1,
              select: { versionNumber: true, snapshot: true },
            },
          },
        },
        createdBy: {
          select: { name: true, email: true, role: true },
        },
        approvedBy: {
          select: { name: true, email: true, role: true },
        },
        versions: {
          orderBy: { versionNumber: "desc" },
          include: {
            modifiedBy: {
              select: { name: true, email: true },
            },
          },
        },
      },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const isBuilderTemplate = isVisualBuilderTemplate(document.template);
    const boundTokens =
      isBuilderTemplate && document.templateId
        ? await getTemplateTokenBindings(document.templateId)
        : null;

    const finalObj = (document.finalContent as Record<string, unknown>) || {};
    const docConsultantName =
      typeof finalObj["admission.consultant"] === "string"
        ? finalObj["admission.consultant"]
        : document.admission.consultantName;
    const consultantResolution = await resolveConsultantSignatureForDocument({
      linkedConsultant: document.admission.consultant,
      documentConsultantName: docConsultantName,
    });

    return NextResponse.json({
      document,
      isBuilderTemplate,
      boundTokens,
      consultantResolution,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("GET /api/documents/[documentId] error:", error);
    return NextResponse.json({ error: "Failed to fetch document" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await requireSession();
    const { documentId } = await params;
    const body = await request.json();
    const { finalContent, changeDescription, status } = body;

    if (!finalContent) {
      return NextResponse.json({ error: "finalContent is required" }, { status: 400 });
    }

    const currentDoc = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
      },
    });

    if (!currentDoc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    if (currentDoc.status === "APPROVED") {
      return NextResponse.json(
        { error: "Approved documents cannot be edited. Create a revision or draft." },
        { status: 400 }
      );
    }

    const nextVersionNumber = (currentDoc.versions[0]?.versionNumber || 0) + 1;

    const updated = await prisma.$transaction(async (tx) => {
      const doc = await tx.document.update({
        where: { id: documentId },
        data: {
          finalContent: finalContent as Prisma.InputJsonValue,
          ...(status && { status: status as DocumentStatus }),
        },
      });

      await tx.documentVersion.create({
        data: {
          documentId,
          versionNumber: nextVersionNumber,
          content: finalContent as Prisma.InputJsonValue,
          changeDescription: changeDescription || `Version ${nextVersionNumber}`,
          modifiedById: session.userId,
        },
      });

      return doc;
    });

    await createAuditLog({
      userId: session.userId,
      action: "DOCUMENT_UPDATED",
      entityType: "Document",
      entityId: documentId,
      metadata: { newVersion: nextVersionNumber, status: updated.status },
    });

    invalidateCacheTags(CACHE_TAGS.DOCUMENTS, CACHE_TAGS.DASHBOARD);

    return NextResponse.json({ success: true, document: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("PUT /api/documents/[documentId] error:", error);
    return NextResponse.json({ error: "Failed to update document" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await requireSession();
    const { documentId } = await params;

    const existing = await prisma.document.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        status: true,
        noteType: true,
        admissionId: true,
        createdById: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    if (
      existing.status === "APPROVED" &&
      session.role !== "ADMIN" &&
      session.role !== "DOCTOR"
    ) {
      return NextResponse.json(
        { error: "Forbidden: Only Doctors or Administrators can delete approved documents" },
        { status: 403 }
      );
    }

    await prisma.document.delete({
      where: { id: documentId },
    });

    await createAuditLog({
      userId: session.userId,
      action: "DOCUMENT_DELETED",
      entityType: "Document",
      entityId: documentId,
      metadata: { noteType: existing.noteType, status: existing.status },
    });

    invalidateCacheTags(CACHE_TAGS.DOCUMENTS, CACHE_TAGS.DASHBOARD);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("DELETE /api/documents/[documentId] error:", error);
    return NextResponse.json({ error: "Failed to delete document" }, { status: 500 });
  }
}
