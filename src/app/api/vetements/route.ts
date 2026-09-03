import { sessionCourante } from "@/lib/session";
import { supabase } from "@/lib/supabase";

/** La garde-robe. Toujours filtree sur la session du cookie : un identifiant de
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

/** Ajout a la main depuis « Ma garde-robe ». L'origine est `saisie` et non
 *  `conversation` : c'est la personne qui l'affirme, pas le modele qui le
 *  deduit. Confondre les deux ferait afficher « note par Mira » sur une piece
 *  que Mira n'a jamais vue. */
export async function POST(requete: Request) {
  const sessionId = await sessionCourante();
  const corps = (await requete.json()) as {
    type?: string; couleur?: string; style?: string; note?: string;
  };

  const type = corps.type?.trim();
  if (!type) return Response.json({ erreur: "Type manquant." }, { status: 400 });

  const propre = (v?: string) => v?.trim() || null;
  const { data, error } = await supabase()
    .from("vetements")
    .insert({
      session_id: sessionId,
      type,
      couleur: propre(corps.couleur),
      style: propre(corps.style),
      note: propre(corps.note),
      origine: "saisie",
    })
    .select("id, type, couleur, style, note, origine")
    .single();

  if (error || !data) {
    return Response.json({ erreur: error?.message ?? "Ajout impossible." }, { status: 500 });
  }
  // La piece complete est rendue, pas un simple ok : le client l'affiche telle
  // qu'elle est en base plutot que telle qu'il l'a envoyee.
  return Response.json({ vetement: data }, { status: 201 });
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
