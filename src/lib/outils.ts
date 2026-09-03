import { CATEGORIES, type Database, type PieceDeTenue } from "./base-de-donnees";
import type { AppelOutil, OutilDeclare } from "./modele";
import { supabase } from "./supabase";
import { tenueEnTexte } from "@/config/prompt-systeme";

type Look = Database["public"]["Tables"]["looks"]["Row"];

/**
 * Un outil terminal clot le tour : son resultat n'est pas renvoye au modele
 * pour une reponse de plus.
 *
 * `proposer_tenue` l'est parce que la carte porte deja tout le contenu — faire
 * reparler le modele apres coup ajouterait un troisieme appel par tour sans
 * rien apporter. Sur un palier gratuit plafonne a 20 requetes par jour et par
 * modele, ce n'est pas une micro-optimisation : c'est un tiers du budget.
 */
export const TERMINAUX = new Set(["proposer_tenue"]);

export const OUTILS: OutilDeclare[] = [
  {
    nom: "enregistrer_vetement",
    description:
      "Enregistre une piece que la personne possede. A appeler DES QU'elle mentionne " +
      "un vetement a elle, meme en passant, meme pour dire qu'elle ne l'a pas dans une " +
      "autre couleur. Un appel par piece. N'annonce jamais l'enregistrement.",
    schema: {
      type: "object",
      properties: {
        type: { type: "string", description: "pantalon, chemise, sneakers, veste..." },
        couleur: { type: "string", description: "en francais, en un mot si possible" },
        style: { type: "string", description: "decontracte, classique, sportif..." },
        note: { type: "string", description: "un detail utile : coupe, matiere, etat" },
      },
      required: ["type"],
    },
  },
  {
    nom: "oublier_vetement",
    description:
      "Retire une piece de la garde-robe quand la personne dit qu'elle ne l'a plus, qu'elle " +
      "l'a donnee, perdue ou jetee. « le pantalon beige je l'ai plus » declenche cet " +
      "outil. Ne l'appelle jamais pour une piece qu'elle n'a simplement pas envie de " +
      "porter ce soir.",
    schema: {
      type: "object",
      properties: {
        type: { type: "string", description: "pantalon, chemise, sneakers..." },
        couleur: { type: "string", description: "si elle la precise" },
      },
      required: ["type"],
    },
  },
  {
    nom: "mettre_a_jour_profil",
    description:
      "Enregistre une preference DURABLE qui vient de se reveler : un style, une couleur " +
      "aimee ou fuie, une piece qu'elle ne portera jamais. Pas pour un besoin ponctuel " +
      "lie a une seule sortie. Ne transmets que les champs concernes.",
    schema: {
      type: "object",
      properties: {
        styles: { type: "array", items: { type: "string" } },
        couleurs_aimees: { type: "array", items: { type: "string" } },
        couleurs_evitees: { type: "array", items: { type: "string" } },
        niveau_elegance: { type: "string" },
        jamais_porter: { type: "array", items: { type: "string" } },
      },
    },
  },
  {
    nom: "proposer_tenue",
    description:
      "Propose une tenue complete. Passe TOUTE la tenue par cet outil : ne la redige " +
      "jamais aussi en prose, elle serait affichee deux fois.",
    schema: {
      type: "object",
      properties: {
        titre: {
          type: "string",
          description: "Trois a six mots, qui donnent le ton. Pas un nom de categorie.",
        },
        style: { type: "string", description: "smart casual, streetwear, classique..." },
        ambiance: { type: "string", description: "deux ou trois mots" },
        palette: {
          type: "array",
          items: { type: "string", description: "couleur hexadecimale, ex #F2F0EB" },
          description: "Deux a quatre couleurs de la tenue, en hexadecimal.",
        },
        pieces: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string" },
              couleur: { type: "string" },
              detail: { type: "string", description: "coupe, matiere, longueur" },
              categorie: {
                type: "string",
                enum: [...CATEGORIES],
                description:
                  "Ou la piece se porte. `veste` pour tout ce qui se met par-dessus " +
                  "le haut. Une piece par categorie au maximum, sauf accessoire.",
              },
              possede: {
                type: "boolean",
                description:
                  "true UNIQUEMENT si la piece figure dans la garde-robe fournie. " +
                  "Jamais true par confort : une piece annoncee a tort comme possedee " +
                  "est le seul mensonge qui coute la confiance.",
              },
            },
            required: ["type", "possede", "categorie"],
          },
        },
        pourquoi: {
          type: "string",
          description: "Deux a trois phrases. Pourquoi cette tenue pour cette occasion.",
        },
      },
      required: ["titre", "pieces", "pourquoi"],
    },
  },
];

export interface Contexte {
  sessionId: string;
  conversationId: string;
}

export interface Effet {
  /** Rendu au modele quand l'outil n'est pas terminal. */
  sortie: unknown;
  /** Rempli par proposer_tenue, pour affichage immediat. */
  look?: Look;
  /** Trace a garder dans l'historique de conversation. */
  trace?: string;
}

export async function executer(appel: AppelOutil, ctx: Contexte): Promise<Effet> {
  const db = supabase();
  const e = appel.entree;
  const texte = (c: string) => (typeof e[c] === "string" ? (e[c] as string) : null);
  const liste = (c: string) => (Array.isArray(e[c]) ? (e[c] as string[]) : undefined);

  switch (appel.nom) {
    case "enregistrer_vetement": {
      const type = texte("type");
      if (!type) return { sortie: { ok: false, raison: "type manquant" } };
      const { error } = await db.from("vetements").insert({
        session_id: ctx.sessionId,
        type,
        couleur: texte("couleur"),
        style: texte("style"),
        note: texte("note"),
        // Deduit par le modele, donc faillible : l'interface a le droit de le
        // dire, et la suppression doit rester a un geste.
        origine: "conversation",
      });
      return { sortie: error ? { ok: false, raison: error.message } : { ok: true } };
    }

    case "oublier_vetement": {
      const type = texte("type");
      if (!type) return { sortie: { ok: false, raison: "type manquant" } };
      let requete = db
        .from("vetements").delete()
        .eq("session_id", ctx.sessionId)
        .ilike("type", `%${type}%`);
      const couleur = texte("couleur");
      if (couleur) requete = requete.ilike("couleur", `%${couleur}%`);
      const { data, error } = await requete.select("id");
      if (error) return { sortie: { ok: false, raison: error.message } };
      // On rend le nombre reel de lignes supprimees, et non un simple ok :
      // sans lui, le modele confirmerait un retrait qui n'a rien retire.
      return data.length
        ? { sortie: { ok: true, retirees: data.length } }
        : { sortie: { ok: false, raison: "aucune piece de ce genre dans la garde-robe" } };
    }

    case "mettre_a_jour_profil": {
      const { error } = await db.from("profils").upsert(
        {
          session_id: ctx.sessionId,
          ...(liste("styles") ? { styles: liste("styles") } : {}),
          ...(liste("couleurs_aimees") ? { couleurs_aimees: liste("couleurs_aimees") } : {}),
          ...(liste("couleurs_evitees") ? { couleurs_evitees: liste("couleurs_evitees") } : {}),
          ...(texte("niveau_elegance") ? { niveau_elegance: texte("niveau_elegance") } : {}),
          ...(liste("jamais_porter") ? { jamais_porter: liste("jamais_porter") } : {}),
        },
        { onConflict: "session_id" },
      );
      return { sortie: error ? { ok: false, raison: error.message } : { ok: true } };
    }

    case "proposer_tenue": {
      const titre = texte("titre") ?? "Ta tenue";
      const pieces = (Array.isArray(e.pieces) ? e.pieces : []) as PieceDeTenue[];
      const { data, error } = await db
        .from("looks")
        .insert({
          session_id: ctx.sessionId,
          conversation_id: ctx.conversationId,
          titre,
          style: texte("style"),
          ambiance: texte("ambiance"),
          palette: liste("palette") ?? [],
          pieces,
          pourquoi: texte("pourquoi"),
        })
        .select("*")
        .single();
      if (error || !data) return { sortie: { ok: false, raison: error?.message } };
      // La carte n'est pas du texte : sans cette trace, le tour suivant ne
      // saurait pas ce qui vient d'etre propose.
      return { sortie: { ok: true }, look: data, trace: tenueEnTexte(titre, pieces) };
    }

    default:
      return { sortie: { ok: false, raison: `outil inconnu : ${appel.nom}` } };
  }
}
