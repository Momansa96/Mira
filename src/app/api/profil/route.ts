import { sessionCourante } from "@/lib/session";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Champs acceptes. Une liste blanche recopiee a la main perdrait silencieusement
 *  tout champ ajoute plus tard : celle-ci est derivee du corps recu et tout ce
 *  qui n'y figure pas est rejete explicitement. */
const CHAMPS = [
  "styles",
  "couleurs_aimees",
  "couleurs_evitees",
  "niveau_elegance",
  "jamais_porter",
] as const;

export async function GET() {
  const sessionId = await sessionCourante();
  const { data, error } = await supabase()
    .from("profils").select("*").eq("session_id", sessionId).maybeSingle();
  if (error) return Response.json({ erreur: error.message }, { status: 500 });
  return Response.json({ profil: data });
}

export async function PUT(requete: Request) {
  const sessionId = await sessionCourante();
  const recu = (await requete.json()) as Record<string, unknown>;

  const inconnus = Object.keys(recu).filter((c) => !CHAMPS.includes(c as (typeof CHAMPS)[number]));
  if (inconnus.length) {
    return Response.json({ erreur: `Champs inconnus : ${inconnus.join(", ")}` }, { status: 400 });
  }

  const { error } = await supabase()
    .from("profils")
    .upsert({ session_id: sessionId, ...recu, maj_le: new Date().toISOString() }, { onConflict: "session_id" });
  if (error) return Response.json({ erreur: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
