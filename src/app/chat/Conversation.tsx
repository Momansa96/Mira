"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CarteTenue, type Tenue } from "@/components/CarteTenue";
import { PanneauGardeRobe, type Piece } from "@/components/PanneauGardeRobe";
import { Entete } from "@/components/Entete";
import { Mira } from "@/components/Mira";
import { ReponsesRapides } from "@/components/ReponsesRapides";
import { Bouton, Bulle, Champ } from "@/components/primitives";
import { lireFlux } from "@/hooks/lireFlux";
import styles from "./page.module.css";

interface Tour {
  de: "utilisateur" | "mira";
  texte: string;
  tenue?: Tenue;
}

/** Outils dont l'effet se voit dans la garde-robe : le flux les annonce,
 *  inutile de sonder une route a intervalle regulier pour s'en apercevoir. */
const TOUCHENT_LA_GARDE_ROBE = new Set(["enregistrer_vetement", "oublier_vetement"]);

/** Les cadrages proposes tant que la conversation n'a pas commence. Ils ne
 *  remplacent pas le champ : une interface a boutons seuls est un formulaire. */
const CADRAGES = ["Elegant", "Decontracte", "Streetwear", "Je ne sais pas"];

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
    aide: "Ca lui arrive quand elle est trop sollicitee. Reessaie dans un instant.",
    action: "Reessayer",
  },
} as const;

type Echec = keyof typeof ECHECS;

export function Conversation({
  piecesInitiales,
  messageInitial,
}: {
  piecesInitiales: Piece[];
  /** Suggestion choisie sur l'accueil : la conversation demarre dessus plutot
   *  que sur un champ vide, qui est le vrai point d'abandon. */
  messageInitial?: string;
}) {
  const [tours, setTours] = useState<Tour[]>([]);
  // La garde-robe arrive deja remplie par le composant serveur : la charger
  // dans un effet provoquerait un rendu en cascade et un panneau vide au
  // premier affichage.
  const [pieces, setPieces] = useState<Piece[]>(piecesInitiales);
  const [saisie, setSaisie] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [encours, setEncours] = useState(false);
  const [echec, setEchec] = useState<Echec | null>(null);
  const [aRelancer, setARelancer] = useState<string | null>(null);

  const fil = useRef<HTMLDivElement>(null);
  const suitLeBas = useRef(true);
  const envoiRef = useRef<(m: string) => void>(undefined);
  const demarre = useRef(false);

  const chargerGardeRobe = useCallback(async () => {
    try {
      const r = await fetch("/api/vetements");
      if (r.ok) setPieces(((await r.json()) as { vetements: Piece[] }).vetements);
    } catch {
      // La garde-robe est un accessoire de lecture : son echec ne doit pas
      // interrompre la conversation, qui est le produit.
    }
  }, []);

  // Le defilement suit le bas du flux, mais s'arrete des que la personne
  // remonte : sinon lire un look pendant que la suite s'ecrit est impossible.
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
    // La suppression optimiste se defait si le serveur refuse : afficher une
    // garde-robe qui ne correspond pas a la base est le debut du mensonge.
    if (!r.ok) void chargerGardeRobe();
  }

  async function envoyer(message: string) {
    if (!message || encours) return;
    setSaisie("");
    setEchec(null);
    setARelancer(null);
    setEncours(true);
    suitLeBas.current = true;
    setTours((t) => [...t, { de: "utilisateur", texte: message }, { de: "mira", texte: "" }]);

    let gardeRobeTouchee = false;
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
        } else if (e.type === "outil" && TOUCHENT_LA_GARDE_ROBE.has(e.nom)) {
          gardeRobeTouchee = true;
        } else if (e.type === "erreur") {
          echouer(e.message, recu, message);
        }
      });
    } catch (e) {
      echouer(e instanceof Error ? e.message : String(e), recu, message);
    } finally {
      setEncours(false);
      if (gardeRobeTouchee) void chargerGardeRobe();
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

  // Le ref se met a jour dans un effet et non pendant le rendu : muter un ref
  // en cours de rendu est refuse, et le passer par un effet garantit qu'il
  // pointe sur la derniere version d'`envoyer` quand on s'en sert.
  useEffect(() => {
    envoiRef.current = envoyer;
  });

  // La suggestion de l'accueil part une seule fois. Le garde n'est pas une
  // precaution de style : en developpement React monte deux fois, et sans lui
  // la conversation s'ouvrirait sur deux messages identiques.
  useEffect(() => {
    if (!messageInitial || demarre.current) return;
    demarre.current = true;
    envoiRef.current?.(messageInitial);
  }, [messageInitial]);

  const dernier = tours[tours.length - 1];
  const attend = encours && dernier?.de === "mira" && !dernier.texte && !dernier.tenue;
  const montrerReponses = !encours && dernier?.de === "mira" && Boolean(dernier.tenue);

  return (
    <div className={styles.ecran}>
      <Entete page="chat" />

      <div className={styles.corps}>
        <aside className={styles.cote}>
          <PanneauGardeRobe pieces={pieces} onRetirer={retirer} />
        </aside>

        <div className={styles.conversation}>
          <div className={styles.fil} ref={fil} onScroll={auDefilement}>
            <div className={styles.colonne}>
              {tours.length === 0 && (
                <div className={styles.ouverture}>
                  <div className={styles.messageMira}>
                    <Mira expression="neutre" />
                    <p className={styles.parole}>
                      Alors, raconte-moi. Tu dois t&apos;habiller pour quelle occasion ?
                    </p>
                  </div>
                  <div className={styles.cadrages}>
                    {CADRAGES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={styles.cadrage}
                        onClick={() => envoyer(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tours.map((t, i) =>
                t.de === "utilisateur" ? (
                  <Bulle key={i} de="utilisateur">{t.texte}</Bulle>
                ) : (
                  <div key={i} className={styles.tourMira}>
                    {t.texte && (
                      <div className={styles.messageMira}>
                        <Mira expression={t.tenue ? "sourire" : "neutre"} decoratif />
                        <p className={styles.parole}>
                          {t.texte}
                          {encours && i === tours.length - 1 && (
                            <span className={styles.curseur} aria-hidden="true" />
                          )}
                        </p>
                      </div>
                    )}
                    {t.tenue && <CarteTenue tenue={t.tenue} />}
                  </div>
                ),
              )}

              {/* Mira met vingt secondes a repondre, et rien ne le raccourcira
                  d'ici dimanche. Une barre de chargement ferait attendre un
                  systeme ; son portrait fait attendre quelqu'un. */}
              {attend && (
                <div className={styles.reflexion} aria-live="polite">
                  <Mira expression="reflechit" decoratif />
                  <p className={styles.parole}>Mira prepare ton look…</p>
                </div>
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
                placeholder="Ecris a Mira…"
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
