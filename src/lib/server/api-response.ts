import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { ApiError } from "@/lib/server/auth";
import { unstable_rethrow } from "next/navigation";

export async function parseJson<T>(request: Request, schema: { parse: (value: unknown) => T }) {
  let value: unknown;
  try {
    value = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw new ApiError(400, "JSON invalide.");
    throw error;
  }
  return schema.parse(value);
}

export function apiError(error: unknown) {
  unstable_rethrow(error);
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Données invalides.", details: error.flatten() }, { status: 422 });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return NextResponse.json({ error: "Élément introuvable." }, { status: 404 });
    if (error.code === "P2002" || error.code === "P2003" || error.code === "P2034") {
      return NextResponse.json({ error: "Cette opération entre en conflit avec des données existantes." }, { status: 409 });
    }
  }
  console.error("API Santu Space:", error);
  return NextResponse.json({ error: "Erreur interne du serveur." }, { status: 500 });
}
