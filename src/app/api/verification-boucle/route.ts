import { fluxNdjson } from "@/lib/flux";
import { fournisseur } from "@/lib/fournisseur";
import type { OutilDeclare, Tour } from "@/lib/modele";

/**
 * V1 - verification bloquante du J1 (docs/PLAN_DEVELOPPEMENT.md §3).
 *
 * Question : une boucle « appel modele -> outil -> rappel modele », en
 * streaming, tient-elle dans une fonction Vercel Hobby, et le flux arrive-t-il
 * intact au navigateur ?
 *
 * Cette route est un instrument de mesure, pas une fonctionnalite : elle se
 * supprime une fois la mesure consignee dans docs/PROCEDURES.md.
 *
 * Elle ne depend volontairement PAS de Supabase : si H1 arrive avant H2, la
 * mesure reste possible.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* Si le deploiement refuse cette valeur, le refus est lui-meme la reponse sur
   la limite du palier — on la baisse et on le consigne. */
export const maxDuration = 60;

const OUTIL: OutilDeclare = {
  nom: "verifier_etape",
  description:
    "Instrument de mesure. Renvoie un accuse pour l'etape demandee. " +
    "Appelle cet outil avec etape=1, puis, une fois son resultat recu, " +
    "appelle-le a nouveau avec etape=2, puis reponds par une phrase courte.",
  schema: {
    type: "object",
    properties: { etape: { type: "integer", description: "1 ou 2" } },
    required: ["etape"],
  },
};

const SYSTEME =
  "Tu es un instrument de verification technique. Suis exactement la procedure " +
  "decrite par l'outil verifier_etape : appelle-le avec etape=1, attends son " +
  "resultat, appelle-le avec etape=2, attends son resultat, puis reponds par " +
  "une seule phrase courte. N'appelle jamais les deux etapes dans le meme tour.";

export async function POST() {
  const debut = Date.now();
  const depuisDebut = () => Date.now() - debut;

  return fluxNdjson(async (emettre) => {
    const modele = fournisseur();
    const historique: Tour[] = [{ role: "user", texte: "Lance la verification." }];

    let premierTexte: number | null = null;
    let allersRetours = 0;

    // Bornee a 3 iterations : deux allers-retours d'outil au maximum, plus le
    // tour final. Une boucle non bornee est la facon la plus sure de perdre une
    // demonstration en direct.
    for (let i = 0; i < 3; i++) {
      const debutTour = Date.now();

      const reponse = await modele.repondre(
        { systeme: SYSTEME, historique, outils: [OUTIL], maxJetons: 512 },
        (fragment) => {
          if (premierTexte === null) {
            premierTexte = depuisDebut();
            emettre({ type: "mesure", libelle: "premier fragment de texte", ms: premierTexte });
          }
          emettre({ type: "texte", valeur: fragment });
        },
      );

      emettre({ type: "mesure", libelle: `tour ${i + 1}`, ms: Date.now() - debutTour });

      if (reponse.appels.length === 0) break;

      allersRetours++;
      historique.push({ role: "assistant", texte: reponse.texte, appels: reponse.appels });
      for (const appel of reponse.appels) {
        emettre({ type: "outil", nom: appel.nom, entree: appel.entree });
      }
      historique.push({
        role: "outil",
        resultats: reponse.appels.map((a) => ({
          id: a.id,
          nom: a.nom,
          sortie: { accuse: "ok", etape: a.entree.etape ?? null },
        })),
      });
    }

    emettre({ type: "mesure", libelle: "allers-retours d'outil", ms: allersRetours });
    emettre({ type: "mesure", libelle: "duree totale", ms: depuisDebut() });
  });
}
