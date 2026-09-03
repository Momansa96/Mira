import { promptSysteme } from "@/config/prompt-systeme";
import { fluxNdjson } from "@/lib/flux";
import { fournisseur } from "@/lib/fournisseur";
import type { ResultatOutil, Tour } from "@/lib/modele";
import { executer, OUTILS, TERMINAUX } from "@/lib/outils";
import { sessionCourante } from "@/lib/session";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/** Deux allers-retours d'outil au maximum. V1, mesuree en deploye le 2 septembre
 *  2026, tient largement dans la minute a ce compte-la. Une boucle non bornee
 *  est la facon la plus sure de perdre une demonstration en direct. */
const ALLERS_RETOURS_MAX = 2;

export async function POST(requete: Request) {
  const corps = (await requete.json()) as { message?: string; conversationId?: string };
  const message = corps.message?.trim();
  if (!message) return Response.json({ erreur: "Message vide." }, { status: 400 });

  const sessionId = await sessionCourante();
  const db = supabase();

  let conversationId = corps.conversationId;
  if (conversationId) {
    // L'identifiant vient du client : on verifie qu'il appartient a la session
    // du cookie, sinon n'importe qui lit la conversation d'un autre.
    const { data } = await db
      .from("conversations").select("id")
      .eq("id", conversationId).eq("session_id", sessionId).maybeSingle();
    if (!data) return Response.json({ erreur: "Conversation inconnue." }, { status: 403 });
  } else {
    const { data, error } = await db
      .from("conversations")
      .insert({ session_id: sessionId, titre: message.slice(0, 60) })
      .select("id").single();
    if (error || !data) return Response.json({ erreur: "Conversation non creee." }, { status: 500 });
    conversationId = data.id;
  }

  // Le message utilisateur s'ecrit AVANT l'appel au modele. Si le flux casse,
  // la conversation garde un message sans reponse : etat valide, que
  // l'interface propose de relancer.
  await db.from("messages").insert({ conversation_id: conversationId, role: "user", contenu: message });

  const [{ data: historiqueBrut }, { data: profil }, { data: gardeRobe }] = await Promise.all([
    db.from("messages").select("role, contenu")
      .eq("conversation_id", conversationId).order("cree_le", { ascending: true }),
    db.from("profils").select("*").eq("session_id", sessionId).maybeSingle(),
    db.from("vetements").select("type, couleur, style")
      .eq("session_id", sessionId).order("cree_le", { ascending: true }),
  ]);

  const systeme = promptSysteme(profil ?? null, gardeRobe ?? []);
  const historique: Tour[] = (historiqueBrut ?? []).map((m) =>
    m.role === "user"
      ? { role: "user", texte: m.contenu }
      : { role: "assistant", texte: m.contenu, appels: [] },
  );

  return fluxNdjson(async (emettre) => {
    const modele = fournisseur();
    let texteFinal = "";
    let trace = "";

    for (let i = 0; i <= ALLERS_RETOURS_MAX; i++) {
      const reponse = await modele.repondre(
        { systeme, historique, outils: OUTILS },
        (fragment) => emettre({ type: "texte", valeur: fragment }),
      );
      texteFinal += reponse.texte;

      if (reponse.appels.length === 0) break;

      historique.push({ role: "assistant", texte: reponse.texte, appels: reponse.appels });

      const resultats: ResultatOutil[] = [];
      let terminal = false;
      for (const appel of reponse.appels) {
        emettre({ type: "outil", nom: appel.nom, entree: appel.entree });
        const effet = await executer(appel, { sessionId, conversationId });
        if (effet.look) emettre({ type: "look", look: effet.look });
        if (effet.trace) trace += (trace ? " " : "") + effet.trace;
        if (TERMINAUX.has(appel.nom)) terminal = true;
        resultats.push({ id: appel.id, nom: appel.nom, sortie: effet.sortie });
      }

      // Un outil terminal clot le tour : la carte porte deja le contenu, faire
      // reparler le modele couterait un appel de plus pour rien.
      if (terminal) break;
      historique.push({ role: "outil", resultats });
    }

    const contenu = [texteFinal.trim(), trace].filter(Boolean).join("\n");
    if (contenu) {
      await db.from("messages").insert({
        conversation_id: conversationId, role: "assistant", contenu,
      });
    }
  }, { "X-Conversation": conversationId });
}
