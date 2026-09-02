import { sessionExistante } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { Conversation } from "./Conversation";
import type { Piece } from "@/components/Dressing";

/** Composant serveur : il lit la base directement, jamais nos propres routes
 *  API. La session n'est pas creee ici — poser un cookie pendant un rendu est
 *  refuse par Next, et un Set-Cookie sur une reponse mise en cache serait
 *  partage entre visiteurs. */
export const dynamic = "force-dynamic";

export default async function Chat() {
  const sessionId = await sessionExistante();
  if (!sessionId) return <Conversation piecesInitiales={[]} />;

  const { data } = await supabase()
    .from("vetements")
    .select("id, type, couleur, style, note, origine")
    .eq("session_id", sessionId)
    .order("cree_le", { ascending: true });

  return <Conversation piecesInitiales={(data ?? []) as Piece[]} />;
}
