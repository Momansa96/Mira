import { cookies } from "next/headers";
import { supabase } from "./supabase";

const COOKIE = "mira_session";
const DUREE_JOURS = 30;

/**
 * Resout la session courante depuis le cookie, ou la cree.
 *
 * A n'appeler que depuis un gestionnaire de route : poser un cookie ailleurs
 * est refuse par Next, et un Set-Cookie depose sur une reponse mise en cache
 * serait partage entre visiteurs. Toute route qui appelle ceci doit exporter
 * `dynamic = "force-dynamic"`.
 *
 * L'identifiant vient du cookie et de nulle part ailleurs : un session_id
 * accepte depuis un corps de requete laisserait lire la session de n'importe
 * qui en changeant une valeur.
 *
 * Pour lire sans jamais creer — depuis un composant serveur, ou poser un
 * cookie est refuse — utiliser `sessionExistante`.
 */
export async function sessionExistante(): Promise<string | null> {
  return (await cookies()).get(COOKIE)?.value ?? null;
}

export async function sessionCourante(): Promise<string> {
  const jar = await cookies();
  const existante = jar.get(COOKIE)?.value;

  if (existante) {
    // Le rafraichissement de la date d'acces sert aussi de verification
    // d'existence : un cookie peut survivre a sa ligne (base reinitialisee
    // avant une demonstration, purge). Sans ce controle, la premiere ecriture
    // du tour echoue sur la cle etrangere et la personne voit une erreur
    // technique pour un etat qui doit se rejouer en silence.
    const { data } = await supabase()
      .from("sessions")
      .update({ dernier_acces_le: new Date().toISOString() })
      .eq("id", existante)
      .select("id")
      .maybeSingle();
    if (data) return existante;
  }

  const { data, error } = await supabase()
    .from("sessions")
    .insert({})
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(`Creation de session impossible : ${error?.message ?? "aucune ligne"}`);
  }

  const id = data.id as string;
  jar.set(COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DUREE_JOURS * 24 * 60 * 60,
  });
  return id;
}
