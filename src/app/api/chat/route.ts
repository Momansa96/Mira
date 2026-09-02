import { fluxNdjson } from "@/lib/flux";
import { fournisseur } from "@/lib/fournisseur";
import type { Tour } from "@/lib/modele";
import { sessionCourante } from "@/lib/session";
import { supabase } from "@/lib/supabase";

/**
 * Le coeur du produit. Au J1 : streaming seul, sans outil — les outils et la
 * carte de tenue arrivent au J2, une fois la reponse a V1 connue.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEME =
  "Tu es Mira, conseillere en style. Tu tutoies, tu vas droit au but, tu assumes " +
  "un avis. Pas d'emoji, pas d'exclamation, pas de superlatif. Tu poses au plus " +
  "deux questions de cadrage avant de proposer quelque chose, et jamais une " +
  "question dont la reponse vient d'etre donnee.";

export async function POST(requete: Request) {
  const corps = (await requete.json()) as { message?: string; conversationId?: string };
  const message = corps.message?.trim();
  if (!message) {
    return Response.json({ erreur: "Message vide." }, { status: 400 });
  }

  const sessionId = await sessionCourante();
  const db = supabase();

  let conversationId = corps.conversationId;
  if (conversationId) {
    // L'identifiant vient du client : on verifie qu'il appartient bien a la
    // session du cookie, sinon n'importe qui lit la conversation d'un autre.
    const { data } = await db
      .from("conversations")
      .select("id")
      .eq("id", conversationId)
      .eq("session_id", sessionId)
      .maybeSingle();
    if (!data) return Response.json({ erreur: "Conversation inconnue." }, { status: 403 });
  } else {
    const { data, error } = await db
      .from("conversations")
      .insert({ session_id: sessionId, titre: message.slice(0, 60) })
      .select("id")
      .single();
    if (error || !data) {
      return Response.json({ erreur: "Conversation non creee." }, { status: 500 });
    }
    conversationId = data.id;
  }

  // Le message utilisateur s'ecrit AVANT l'appel au modele. Si le flux casse,
  // la conversation garde un message sans reponse : c'est un etat valide, que
  // l'interface propose de relancer.
  await db.from("messages").insert({ conversation_id: conversationId, role: "user", contenu: message });

  const { data: historiqueBrut } = await db
    .from("messages")
    .select("role, contenu")
    .eq("conversation_id", conversationId)
    .order("cree_le", { ascending: true });

  const historique: Tour[] = (historiqueBrut ?? []).map((m) =>
    m.role === "user"
      ? { role: "user", texte: m.contenu }
      : { role: "assistant", texte: m.contenu, appels: [] },
  );

  // L'identifiant part en en-tete et non dans le flux : le client doit le
  // connaitre des la premiere reponse, y compris si le flux casse ensuite.
  return fluxNdjson(async (emettre) => {
    const reponse = await fournisseur().repondre(
      { systeme: SYSTEME, historique },
      (fragment) => emettre({ type: "texte", valeur: fragment }),
    );
    await db.from("messages").insert({
      conversation_id: conversationId,
      role: "assistant",
      contenu: reponse.texte,
    });
  }, { "X-Conversation": conversationId });
}
