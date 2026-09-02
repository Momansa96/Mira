import type { Evenement } from "@/lib/flux";

/**
 * Lit un flux NDJSON et remet un evenement typé a la fois.
 *
 * Le decoupage se fait sur les sauts de ligne et conserve le reliquat : un
 * fragment reseau coupe un objet JSON en plein milieu bien plus souvent qu'on
 * ne le croit, et un JSON.parse sur un morceau tronque casse la conversation
 * entiere.
 */
export async function lireFlux(
  reponse: Response,
  surEvenement: (e: Evenement) => void,
): Promise<void> {
  if (!reponse.body) throw new Error("Reponse sans corps.");
  const lecteur = reponse.body.getReader();
  const decodeur = new TextDecoder();
  let reliquat = "";

  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    reliquat += decodeur.decode(value, { stream: true });

    const lignes = reliquat.split("\n");
    reliquat = lignes.pop() ?? "";
    for (const ligne of lignes) {
      if (ligne.trim()) surEvenement(JSON.parse(ligne) as Evenement);
    }
  }
  if (reliquat.trim()) surEvenement(JSON.parse(reliquat) as Evenement);
}
