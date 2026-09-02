import { sessionCourante } from "@/lib/session";

/** Cree la session et pose le cookie. Idempotent : si le cookie existe deja,
 *  la meme session est renvoyee. */
export const dynamic = "force-dynamic";

export async function POST() {
  return Response.json({ sessionId: await sessionCourante() });
}
