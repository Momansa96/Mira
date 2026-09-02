import { GoogleGenAI, type Content, type FunctionDeclaration } from "@google/genai";
import { requis } from "./env";
import type { AppelOutil, Fournisseur, OutilDeclare, Tour } from "./modele";

/**
 * Chaine de repli, essayee dans l'ordre.
 *
 * Elle sert deux causes distinctes. D'abord les 503 « high demand », frequents
 * et imprevisibles sur le palier gratuit. Ensuite, et surtout, le quota :
 * `GenerateRequestsPerDayPerProjectPerModel-FreeTier` vaut **20 requetes par
 * jour et par modele**. Le budget quotidien n'est donc pas un nombre, c'est
 * 20 x le nombre de modeles de cette liste — d'ou sa longueur, qui n'est pas de
 * la prudence mais de l'arithmetique.
 *
 * Les modeles `-lite` ferment la marche : moins surs sur le declenchement
 * spontane d'un outil, ils ne servent que quand le reste est epuise.
 *
 * `gemini-flash-latest` est un alias qui suit le flash courant : il ne peut pas
 * disparaitre comme l'a fait gemini-2.5-flash, ecrit en dur ici et deja en 404
 * le jour meme. Les versions figees derriere lui servent de filet si l'alias
 * lui-meme est sature.
 *
 * A revoir avec `npm run modeles`.
 */
export const MODELES = [
  "gemini-flash-latest",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
];

/** Codes sur lesquels il vaut la peine d'essayer le modele suivant. Un 400 ou
 *  un 403 viennent de notre requete ou de la cle : reessayer ailleurs ne ferait
 *  que masquer le vrai probleme. */
const REESSAYABLES = new Set([429, 500, 502, 503, 504]);

/** Au-dela, on passe au modele suivant plutot que d'attendre. Trois modeles a
 *  25 s tiennent dans la minute d'une fonction Vercel ; un seul modele sans
 *  borne peut la depasser a lui seul. */
const DELAI_MAX_MS = 25_000;

/** Borne globale de la chaine. Six modeles a 25 s depasseraient a eux seuls la
 *  minute d'une fonction Vercel. En pratique un modele epuise repond 429
 *  immediatement, mais on ne parie pas la-dessus. */
const DELAI_CHAINE_MS = 45_000;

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
        // La signature de reflexion doit revenir a l'identique : sans elle,
        // Gemini 3 refuse le tour suivant par « Function call is missing a
        // thought_signature ». C'est ce qui cassait la boucle d'outils.
        parts.push({
          functionCall: { name: a.nom, args: a.entree },
          ...(typeof a.opaque === "string" ? { thoughtSignature: a.opaque } : {}),
        });
      }
      return { role: "model", parts };
    }

    // Gemini apparie les resultats d'outil par NOM et non par identifiant,
    // contrairement a Anthropic. C'est la seule asperite reelle entre les deux
    // adaptateurs, et la raison pour laquelle l'identifiant est synthetise.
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

function codeHttp(e: unknown): number | null {
  const s = (e as { status?: unknown }).status;
  if (typeof s === "number") return s;
  const m = String((e as Error)?.message ?? "").match(/"code":\s*(\d{3})/);
  return m ? Number(m[1]) : null;
}

export const gemini: Fournisseur = {
  nom: `gemini/${MODELES[0]}`,

  async repondre({ systeme, historique, outils, maxJetons = 2048 }, surTexte) {
    const contents = versContents(historique);
    const echeance = Date.now() + DELAI_CHAINE_MS;
    let derniere: unknown = null;

    for (const modele of MODELES) {
      if (Date.now() >= echeance) break;
      // Un fragment deja diffuse est deja affiche chez la personne : rejouer la
      // requete sur un autre modele dupliquerait le texte a l'ecran. Passe ce
      // point, un echec se propage au lieu de basculer.
      let diffuse = false;

      // La reflexion se coupe pour gagner en latence : ses jetons se prelevent
      // sur maxOutputTokens, et par defaut le modele epuisait son budget a
      // penser en ne rendant que quelques dizaines de caracteres.
      //
      // Mais elle est OBLIGATOIRE des qu'il y a des outils : c'est elle qui
      // produit la thoughtSignature que le tour suivant doit reemettre. On ne
      // la coupe donc que sur un tour sans outil.
      const aDesOutils = Boolean(outils?.length);
      for (const reflexion of aDesOutils ? [true] : [false, true]) {
        try {
          // Chaque tentative est bornee : sans cela, un modele sature retient
          // la boucle et la chaine de repli met plus d'une minute a rendre la
          // main — mesure du 2 septembre 2026, tour 1 a 60,9 s.
          const minuteur = AbortSignal.timeout(
            Math.max(1_000, Math.min(DELAI_MAX_MS, echeance - Date.now())),
          );

          const flux = await sdk().models.generateContentStream({
            model: modele,
            contents,
            config: {
              abortSignal: minuteur,
              systemInstruction: systeme,
              maxOutputTokens: maxJetons,
              ...(reflexion ? {} : { thinkingConfig: { thinkingBudget: 0 } }),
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
              diffuse = true;
              surTexte(fragment);
            }
            // On lit les parts brutes et non morceau.functionCalls : la
            // signature de reflexion est portee par la part, pas par l'appel.
            for (const part of morceau.candidates?.[0]?.content?.parts ?? []) {
              if (!part.functionCall) continue;
              appels.push({
                id: part.functionCall.id ?? `${part.functionCall.name}-${appels.length}`,
                nom: part.functionCall.name ?? "",
                entree: (part.functionCall.args ?? {}) as Record<string, unknown>,
                opaque: part.thoughtSignature,
              });
            }
          }
          return { texte, appels };
        } catch (e) {
          derniere = e;
          const code = codeHttp(e);
          if (diffuse) throw e;
          // Un depassement de delai se traite comme une saturation.
          const expire = (e as Error)?.name === "TimeoutError" ||
            /aborted|timeout/i.test(String((e as Error)?.message ?? ""));
          if (expire) break; // modele suivant
          if (code === 400 && !reflexion && !aDesOutils) continue;
          if (code !== null && REESSAYABLES.has(code)) break; // modele suivant
          throw e;
        }
      }
    }

    throw new Error(
      `Aucun modele disponible (${MODELES.join(", ")}). ` +
        `Derniere erreur : ${derniere instanceof Error ? derniere.message.split("\n")[0] : String(derniere)}`,
    );
  },
};
