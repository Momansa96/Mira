import { GoogleGenAI, type Content, type FunctionDeclaration } from "@google/genai";
import { requis } from "./env";
import type { AppelOutil, Fournisseur, OutilDeclare, Tour } from "./modele";

/**
 * Modele de conversation. A confirmer contre la liste des modeles reellement
 * servis par la cle (npm run modeles) plutot que suppose : les identifiants
 * Gemini evoluent, et un nom perime echoue a la premiere requete.
 */
export const MODELE = "gemini-2.5-flash";

let client: GoogleGenAI | null = null;
function sdk() {
  if (!client) client = new GoogleGenAI({ apiKey: requis("GEMINI_API_KEY") });
  return client;
}

function versContents(historique: Tour[]): Content[] {
  return historique.map((tour): Content => {
    if (tour.role === "user") return { role: "user", parts: [{ text: tour.texte }] };

    if (tour.role === "assistant") {
      const parts = [];
      if (tour.texte) parts.push({ text: tour.texte });
      for (const a of tour.appels) {
        parts.push({ functionCall: { name: a.nom, args: a.entree } });
      }
      return { role: "model", parts };
    }

    // Gemini renvoie les resultats d'outil dans un tour `user`, apparies par
    // NOM et non par identifiant - contrairement a Anthropic. C'est la seule
    // asperite reelle entre les deux adaptateurs.
    return {
      role: "user",
      parts: tour.resultats.map((r) => ({
        functionResponse: { name: r.nom, response: { resultat: r.sortie } },
      })),
    };
  });
}

function versDeclarations(outils: OutilDeclare[]): FunctionDeclaration[] {
  return outils.map((o) => ({
    name: o.nom,
    description: o.description,
    parametersJsonSchema: o.schema,
  }));
}

export const gemini: Fournisseur = {
  nom: `gemini/${MODELE}`,

  async repondre({ systeme, historique, outils, maxJetons = 2048 }, surTexte) {
    const flux = await sdk().models.generateContentStream({
      model: MODELE,
      contents: versContents(historique),
      config: {
        systemInstruction: systeme,
        maxOutputTokens: maxJetons,
        ...(outils?.length
          ? { tools: [{ functionDeclarations: versDeclarations(outils) }] }
          : {}),
      },
    });

    let texte = "";
    const appels: AppelOutil[] = [];

    for await (const morceau of flux) {
      const fragment = morceau.text;
      if (fragment) {
        texte += fragment;
        surTexte(fragment);
      }
      for (const appel of morceau.functionCalls ?? []) {
        appels.push({
          // Gemini n'impose pas d'identifiant d'appel : on en synthetise un
          // stable, uniquement pour satisfaire l'interface commune.
          id: appel.id ?? `${appel.name}-${appels.length}`,
          nom: appel.name ?? "",
          entree: (appel.args ?? {}) as Record<string, unknown>,
        });
      }
    }

    return { texte, appels };
  },
};
