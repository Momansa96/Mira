import { sessionCourante } from "@/lib/session";
import { supabase } from "@/lib/supabase";

/** Le dressing. Toujours filtre sur la session du cookie : un identifiant de
 *  session envoye par le client n'est jamais utilise. */
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionId = await sessionCourante();
  const { data, error } = await supabase()
    .from("vetements")
    .select("id, type, couleur, style, note, origine")
    .eq("session_id", sessionId)
    .order("cree_le", { ascending: true });
  if (error) return Response.json({ erreur: error.message }, { status: 500 });
  return Response.json({ vetements: data });
}

export async function DELETE(requete: Request) {
  const sessionId = await sessionCourante();
  const id = new URL(requete.url).searchParams.get("id");
  if (!id) return Response.json({ erreur: "Identifiant manquant." }, { status: 400 });

  // Le filtre sur session_id n'est pas redondant avec le filtre sur id : sans
  // lui, un identifiant devine suffirait a supprimer la piece de quelqu'un
  // d'autre.
  const { data, error } = await supabase()
    .from("vetements").delete()
    .eq("id", id).eq("session_id", sessionId)
    .select("id");
  if (error) return Response.json({ erreur: error.message }, { status: 500 });
  if (!data.length) return Response.json({ erreur: "Piece introuvable." }, { status: 404 });
  return Response.json({ ok: true });
}
