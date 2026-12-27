import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/cache/server-cache";

const getCachedHospitalMasterData = unstable_cache(
  async () => {
    const [departments, doctors, diagnoses, wardLocations, wards, beds] = await Promise.all([
      prisma.department.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
      prisma.consultantDoctor.findMany({
        where: { isActive: true },
        include: {
          department: { select: { id: true, name: true, code: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.diagnosis.findMany({
        where: { isActive: true },
        include: {
          department: { select: { id: true, name: true, code: true } },
        },
        orderBy: [{ departmentId: "asc" }, { name: "asc" }],
      }),
      prisma.wardLocation.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
      prisma.ward.findMany({
        where: { isActive: true },
        include: {
          location: { select: { id: true, name: true, floor: true, building: true } },
          department: { select: { id: true, name: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.bed.findMany({
        where: { isActive: true },
        include: {
          ward: {
            select: {
              id: true,
              name: true,
              locationId: true,
              location: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: [{ wardId: "asc" }, { bedNumber: "asc" }],
      }),
    ]);

    return {
      departments,
      doctors,
      diagnoses,
      wardLocations,
      wards,
      beds,
    };
  },
  ["hospital-master-data-v1"],
  {
    tags: [
      CACHE_TAGS.MASTER_DATA,
      CACHE_TAGS.DEPARTMENTS,
      CACHE_TAGS.DOCTORS,
      CACHE_TAGS.DIAGNOSES,
      CACHE_TAGS.WARDS,
      CACHE_TAGS.BEDS,
    ],
    revalidate: 120,
  }
);

export async function GET() {
  try {
    await requireSession();
    const data = await getCachedHospitalMasterData();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("GET /api/master-data error:", error);
    return NextResponse.json({ error: "Failed to load hospital master data" }, { status: 500 });
  }
}
