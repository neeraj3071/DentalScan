import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * CHALLENGE: MESSAGING SYSTEM
 * 
 * Your goal is to build a basic communication channel between the Patient and Dentist.
 * 1. Implement the POST handler to save a new message into a Thread.
 * 2. Implement the GET handler to retrieve message history for a given thread.
 * 3. Focus on data integrity and proper relations.
 */

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const threadId = searchParams.get("threadId");

    if (!threadId) {
      return NextResponse.json({ error: "Missing threadId" }, { status: 400 });
    }

    const thread = await prisma.thread.findUnique({
      where: { id: threadId },
      select: {
        id: true,
        patientId: true,
        messages: {
          orderBy: { createdAt: "asc" },
          select: { id: true, content: true, sender: true, createdAt: true },
        },
      },
    });

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    return NextResponse.json({ threadId: thread.id, patientId: thread.patientId, messages: thread.messages });
  } catch (err) {
    console.error("Messaging API Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const threadId = typeof body?.threadId === "string" ? body.threadId.trim() : "";
    const content = typeof body?.content === "string" ? body.content.trim() : "";
    const sender = typeof body?.sender === "string" ? body.sender.trim() : "";
    const patientId = typeof body?.patientId === "string" ? body.patientId.trim() : "patient-demo";

    if (!content) {
      return NextResponse.json({ error: "Message content is required" }, { status: 400 });
    }

    if (sender !== "patient" && sender !== "dentist") {
      return NextResponse.json({ error: "Sender must be patient or dentist" }, { status: 400 });
    }

    let resolvedThreadId = threadId;
    if (!resolvedThreadId) {
      const thread = await prisma.thread.create({
        data: { patientId },
        select: { id: true },
      });
      resolvedThreadId = thread.id;
    } else {
      const existing = await prisma.thread.findUnique({
        where: { id: resolvedThreadId },
        select: { id: true },
      });
      if (!existing) {
        return NextResponse.json({ error: "Thread not found" }, { status: 404 });
      }
    }

    const message = await prisma.message.create({
      data: {
        threadId: resolvedThreadId,
        content,
        sender,
      },
      select: {
        id: true,
        threadId: true,
        content: true,
        sender: true,
        createdAt: true,
      },
    });

    await prisma.thread.update({
      where: { id: resolvedThreadId },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({ ok: true, threadId: resolvedThreadId, message });
  } catch (err) {
    console.error("Messaging API Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
