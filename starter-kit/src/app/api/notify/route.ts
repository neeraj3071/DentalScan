import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * CHALLENGE: NOTIFICATION SYSTEM
 * 
 * Your goal is to implement a robust notification logic.
 * 1. When a scan is "completed", create a record in the Notification table.
 * 2. Return a success status to the client.
 * 3. Bonus: Handle potential errors (e.g., database connection issues).
 */

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const scanId = typeof body?.scanId === "string" ? body.scanId.trim() : "";
    const status = typeof body?.status === "string" ? body.status.trim() : "";
    const userId = typeof body?.userId === "string" ? body.userId.trim() : "clinic-demo";

    if (!status) {
      return NextResponse.json({ error: "Missing status" }, { status: 400 });
    }

    if (status === "completed") {
      let persistedScanId = scanId;
      if (scanId) {
        await prisma.scan.upsert({
          where: { id: scanId },
          update: { status: "completed" },
          create: { id: scanId, status: "completed" },
        });
      } else {
        const scan = await prisma.scan.create({
          data: { status: "completed" },
          select: { id: true },
        });
        persistedScanId = scan.id;
      }

      const notification = await prisma.notification.create({
        data: {
          userId,
          title: "Scan Completed",
          message: `Scan ${persistedScanId} was completed and is ready for review.`,
          read: false,
        },
      });

      return NextResponse.json({
        ok: true,
        notificationId: notification.id,
        scanId: persistedScanId,
        message: "Notification triggered",
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notification API Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
