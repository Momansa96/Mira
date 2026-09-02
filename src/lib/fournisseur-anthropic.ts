import Anthropic from "@anthropic-ai/sdk";
import { requis } from "./env";
import type { Fournisseur, OutilDeclare, Tour } from "./modele";

/** Levier de cout, si la mesure du J1 l'exige : basculer les tours de cadrage
 *  sur claude-haiku-4-5-20251001 et ne garder ce modele que pour la
 *  proposition de tenue. Pas avant mesure — sinon c'est de la complexite
 *  pour rien. */
export const MODELE = "claude-sonnet-5";

let client: Anthropic | null = null;
function sdk() {
  if (!client) client = new Anthropic({ apiKey: requis("ANTHROPIC_API_KEY") });
  return client;
}

function versMessages(historique: Tour[]): Anthropic.MessageParam[] {
  return historique.map((tour): Anthropic.MessageParam => {
    if (tour.role === "user") return { role: "user", content: tour.texte };

    if (tour.role === "assistant") {
      const blocs: Anthropic.ContentBlockParam[] = [];
      if (tour.texte) blocs.push({ type: "text", text: tour.texte });
      for (const a of tour.appels) {
        blocs.push({ type: "tool_use", id: a.id, name: a.nom, input: a.entree });
      }
      return { role: "assistant", content: blocs };
    }

    // Un resultat d'outil se renvoie dans un message `user` cote Anthropic.
    return {
      role: "user",
      content: tour.resultats.map((r) => ({
        type: "tool_result" as const,
        tool_use_id: r.id,
        content: JSON.stringify(r.sortie),
      })),
    };
  });
}

function versOutils(outils: OutilDeclare[]): Anthropic.Tool[] {
  return outils.map((o) => ({
    name: o.nom,
    description: o.description,
    input_schema: o.schema as Anthropic.Tool.InputSchema,
  }));
}

export const anthropique: Fournisseur = {
  nom: `anthropic/${MODELE}`,

  async repondre({ systeme, historique, outils, maxJetons = 2048 }, surTexte) {
    const flux = sdk().messages.stream({
      model: MODELE,
      max_tokens: maxJetons,
      system: systeme,
      messages: versMessages(historique),
      ...(outils?.length ? { tools: versOutils(outils) } : {}),
    });

    for await (const evenement of flux) {
      if (
        evenement.type === "content_block_delta" &&
        evenement.delta.type === "text_delta"
      ) {
        surTexte(evenement.delta.text);
      }
    }

    const final = await flux.finalMessage();
    let texte = "";
    const appels = [];
    for (const bloc of final.content) {
      if (bloc.type === "text") texte += bloc.text;
      if (bloc.type === "tool_use") {
        appels.push({
          id: bloc.id,
          nom: bloc.name,
          entree: (bloc.input ?? {}) as Record<string, unknown>,
        });
      }
    }
    return { texte, appels };
  },
};
