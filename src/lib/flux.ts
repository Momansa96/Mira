/**
 * Protocole de flux serveur -> client : un objet JSON par ligne (NDJSON).
 *
 * Le client lit des evenements typés et non du texte brut. Un flux de texte pur
 * obligerait a deviner ou commence une carte de tenue dans la reponse, ce qui
 * ramene au parseur de markdown qu'on a ecarte : il casse au premier ecart de
 * format, et il casse silencieusement.
 */
export type Evenement =
  | { type: "texte"; valeur: string }
  | { type: "outil"; nom: string; entree: unknown }
  | { type: "look"; look: unknown }
  | { type: "mesure"; libelle: string; ms: number }
  | { type: "fin" }
  | { type: "erreur"; message: string };

export function fluxNdjson(
  produire: (emettre: (e: Evenement) => void) => Promise<void>,
  entetes: Record<string, string> = {},
): Response {
  const encodeur = new TextEncoder();

  const corps = new ReadableStream<Uint8Array>({
    async start(controleur) {
      const emettre = (e: Evenement) =>
        controleur.enqueue(encodeur.encode(JSON.stringify(e) + "\n"));
      try {
        await produire(emettre);
        emettre({ type: "fin" });
      } catch (e) {
        // Le message part au client : sans lui, l'interface affiche un echec
        // muet et personne ne sait quoi relancer.
        emettre({ type: "erreur", message: e instanceof Error ? e.message : String(e) });
      } finally {
        controleur.close();
      }
    },
  });

  return new Response(corps, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      // Demande explicite de ne pas tamponner : c'est exactement ce que la
      // verification V1 doit eprouver en deploye.
      "X-Accel-Buffering": "no",
      ...entetes,
    },
  });
}
