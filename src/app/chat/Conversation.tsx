"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CarteTenue, type Tenue } from "@/components/CarteTenue";
import { Dressing, type Piece } from "@/components/Dressing";
import { Entete } from "@/components/Entete";
import { ReponsesRapides } from "@/components/ReponsesRapides";
import { Bouton, Bulle, Champ } from "@/components/primitives";
import { lireFlux } from "@/hooks/lireFlux";
import styles from "./page.module.css";

interface Tour {
  de: "utilisateur" | "mira";
  texte: string;
  tenue?: Tenue;
}

/** Outils dont l'effet se voit dans le dressing : le flux les annonce, inutile
 *  de sonder une route a intervalle regulier pour s'en apercevoir. */
const TOUCHENT_LE_DRESSING = new Set(["enregistrer_vetement", "oublier_vetement"]);

/**
 * Les deux echecs de DIRECTION_DESIGN.md §5, distingues par ce que la personne
 * a deja sous les yeux. Un titre en langage courant, une phrase qui dit quoi
 * faire, une action — jamais de code technique, jamais de bulle rouge.
 *
 * La coupure en cours de reponse ne se traite pas comme une indisponibilite :
 * dans un cas le debut du conseil est la et il s'agit d'avoir la suite, dans
 * l'autre il n'y a rien et il s'agit de recommencer.
 */
const ECHECS = {
  coupure: {
    titre: "La reponse s'est arretee en chemin.",
    aide: "Ce qui est arrive reste affiche. Relance pour avoir la suite.",
    action: "Relancer",
  },
  indisponible: {
    titre: "Mira ne repond pas pour le moment.",
    aide: "Le modele est parfois surcharge quelques secondes.",
    action: "Reessayer",
  },
} as const;

type Echec = keyof typeof ECHECS;

export function Conversation({ piecesInitiales }: { piecesInitiales: Piece[] }) {
  const [tours, setTours] = useState<Tour[]>([]);
  // Le dressing arrive deja rempli par le composant serveur : le charger dans
  // un effet provoquerait un rendu en cascade et un panneau vide au premier
  // affichage.
  const [pieces, setPieces] = useState<Piece[]>(piecesInitiales);
  const [saisie, setSaisie] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [encours, setEncours] = useState(false);
  const [echec, setEchec] = useState<Echec | null>(null);
  const [aRelancer, setARelancer] = useState<string | null>(null);

  const fil = useRef<HTMLDivElement>(null);
  const suitLeBas = useRef(true);

  const chargerDressing = useCallback(async () => {
    try {
      const r = await fetch("/api/vetements");
      if (r.ok) setPieces(((await r.json()) as { vetements: Piece[] }).vetements);
    } catch {
      // Le dressing est un accessoire de lecture : son echec ne doit pas
      // interrompre la conversation, qui est le produit.
    }
  }, []);

  // Le defilement suit le bas du flux, mais s'arrete des que la personne
  // remonte : sinon lire une tenue pendant que la suite s'ecrit est impossible.
  const auDefilement = useCallback(() => {
    const el = fil.current;
    if (!el) return;
    suitLeBas.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }, []);

  useEffect(() => {
    if (suitLeBas.current && fil.current) fil.current.scrollTop = fil.current.scrollHeight;
  });

  const majDernier = (transforme: (t: Tour) => Tour) =>
    setTours((liste) => {
      const copie = [...liste];
      copie[copie.length - 1] = transforme(copie[copie.length - 1]);
      return copie;
    });

  async function retirer(id: string) {
    setPieces((p) => p.filter((x) => x.id !== id));
    const r = await fetch(`/api/vetements?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    // La suppression optimiste se defait si le serveur refuse : afficher un
    // dressing qui ne correspond pas a la base est le debut du mensonge.
    if (!r.ok) void chargerDressing();
  }

  async function envoyer(message: string) {
    if (!message || encours) return;
    setSaisie("");
    setEchec(null);
    setARelancer(null);
    setEncours(true);
    suitLeBas.current = true;
    setTours((t) => [...t, { de: "utilisateur", texte: message }, { de: "mira", texte: "" }]);

    let dressingTouche = false;
    let recu = false;
    try {
      const reponse = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversationId }),
      });
      if (!reponse.ok) {
        const { erreur: e } = (await reponse.json()) as { erreur?: string };
        throw new Error(e ?? `Statut ${reponse.status}`);
      }
      const id = reponse.headers.get("X-Conversation");
      if (id) setConversationId(id);

      await lireFlux(reponse, (e) => {
        if (e.type === "texte") {
          recu = true;
          majDernier((t) => ({ ...t, texte: t.texte + e.valeur }));
        } else if (e.type === "look") {
          recu = true;
          majDernier((t) => ({ ...t, tenue: e.look as Tenue }));
        } else if (e.type === "outil" && TOUCHENT_LE_DRESSING.has(e.nom)) {
          dressingTouche = true;
        } else if (e.type === "erreur") {
          echouer(e.message, recu, message);
        }
      });
    } catch (e) {
      echouer(e instanceof Error ? e.message : String(e), recu, message);
    } finally {
      setEncours(false);
      if (dressingTouche) void chargerDressing();
      // Un tour qui n'a rien produit ne laisse pas de bulle vide a l'ecran.
      setTours((liste) => {
        const d = liste[liste.length - 1];
        return d?.de === "mira" && !d.texte && !d.tenue ? liste.slice(0, -1) : liste;
      });
    }
  }

  /** Le detail technique ne s'affiche jamais, mais il ne se perd pas non plus :
   *  pendant une demonstration, la console est le seul endroit ou lire ce qui a
   *  reellement casse. Le prefixe est stable pour rester greppable. */
  function echouer(detail: string, dejaRecu: boolean, message: string) {
    console.error("[mira] tour interrompu :", detail);
    setEchec(dejaRecu ? "coupure" : "indisponible");
    setARelancer(message);
  }

  const dernier = tours[tours.length - 1];
  const montrerReponses = !encours && dernier?.de === "mira" && Boolean(dernier.tenue);

  return (
    <div className={styles.ecran}>
      <Entete page="chat" />

      <div className={styles.corps}>
        <aside className={styles.cote}>
          <Dressing pieces={pieces} onRetirer={retirer} />
        </aside>

        <div className={styles.conversation}>
          <div className={styles.fil} ref={fil} onScroll={auDefilement}>
            <div className={styles.colonne}>
              {tours.length === 0 && (
                <p className={styles.amorce}>
                  Dis-moi ou tu vas et l&apos;image que tu veux donner. Je te propose une
                  tenue, et je t&apos;explique pourquoi.
                </p>
              )}

              {tours.map((t, i) => (
                <div key={i} className={styles.tour}>
                  {(t.texte || t.de === "utilisateur") && (
                    <Bulle de={t.de}>
                      {t.texte}
                      {encours && i === tours.length - 1 && t.de === "mira" && (
                        <span className={styles.curseur} aria-hidden="true" />
                      )}
                    </Bulle>
                  )}
                  {t.tenue && <CarteTenue tenue={t.tenue} />}
                </div>
              ))}

              {encours && dernier?.texte === "" && !dernier?.tenue && (
                <p className={styles.attente} aria-live="polite">Mira reflechit a ta tenue.</p>
              )}

              {montrerReponses && <ReponsesRapides onChoisir={envoyer} desactive={encours} />}

              {echec && (
                <div className={styles.echec} role="status">
                  <p>{ECHECS[echec].titre}</p>
                  <p className={styles.echecAide}>{ECHECS[echec].aide}</p>
                  {aRelancer && (
                    <Bouton variante="secondaire" onClick={() => envoyer(aRelancer)}>
                      {ECHECS[echec].action}
                    </Bouton>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className={styles.barre}>
            <div className={styles.saisie}>
              <Champ
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && envoyer(saisie.trim())}
                placeholder="Je sors ce soir, je mets quoi ?"
                aria-label="Ton message"
                disabled={encours}
              />
              <Bouton onClick={() => envoyer(saisie.trim())} disabled={encours || !saisie.trim()}>
                Envoyer
              </Bouton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
