import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/server/auth";
import { apiError } from "@/lib/server/api-response";
import { z } from "zod";

const readSchema = z.object({ id: z.string().min(1).optional() }).strict();

export async function GET(request: Request) {
  try {
    const recipientId = await getSessionUserId(request);
    const notifications = await prisma.notification.findMany({
      where: { recipientId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json(notifications.map((item) => ({ ...item, type: item.type.toLowerCase() })));
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const recipientId = await getSessionUserId(request);
    const body = await request.text();
    let input: unknown;
    try { input = body ? JSON.parse(body) : {}; }
    catch (error) {
      if (error instanceof SyntaxError) return NextResponse.json({ error: "JSON invalide." }, { status: 400 });
      throw error;
    }
    const { id } = readSchema.parse(input);
    await prisma.notification.updateMany({ where: { recipientId, read: false, ...(id ? { id } : {}) }, data: { read: true } });
    const notifications = await prisma.notification.findMany({ where: { recipientId }, orderBy: { createdAt: "desc" }, take: 50 });
    return NextResponse.json(notifications.map((item) => ({ ...item, type: item.type.toLowerCase() })));
  } catch (error) {
    return apiError(error);
  }
}
