"use client";

import { useState } from "react";
import { Bouton, Bulle, Champ, Pastille } from "@/components/primitives";
import { lireFlux } from "@/hooks/lireFlux";
import styles from "./page.module.css";

/**
 * Banc du J1. Il n'est PAS le produit : il sert a atteindre l'objectif de fin
 * de journee — « on tape une phrase dans un champ, la reponse s'ecrit en
 * streaming, en ligne » — et a lancer la verification V1 depuis un navigateur
 * reel, sur le deploiement reel. Il est remplace au J2 par le vrai chat.
 */
export default function BancJ1() {
  return (
    <main className={styles.page}>
      <div>
        <h1 className={styles.titre}>Mira</h1>
        <p className={styles.mention}>Banc de verification du J1. Ce n&apos;est pas le produit.</p>
      </div>
      <VerificationV1 />
      <EssaiChat />
    </main>
  );
}

function VerificationV1() {
  const [mesures, setMesures] = useState<{ libelle: string; ms: number }[]>([]);
  const [outils, setOutils] = useState<string[]>([]);
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [encours, setEncours] = useState(false);

  async function lancer() {
    setMesures([]); setOutils([]); setTexte(""); setErreur(null); setEncours(true);
    try {
      const reponse = await fetch("/api/verification-boucle", { method: "POST" });
      await lireFlux(reponse, (e) => {
        if (e.type === "mesure") setMesures((m) => [...m, { libelle: e.libelle, ms: e.ms }]);
        if (e.type === "outil") setOutils((o) => [...o, `${e.nom}(${JSON.stringify(e.entree)})`]);
        if (e.type === "texte") setTexte((t) => t + e.valeur);
        if (e.type === "erreur") setErreur(e.message);
      });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEncours(false);
    }
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.titreSection}>V1 — la boucle d&apos;outils tient-elle ?</h2>
      <p className={styles.provisoire}>
        Deux allers-retours d&apos;outil, en streaming. A lancer <strong>sur le deploiement
        Vercel</strong> : en local, ni la duree de fonction ni le tamponnage du proxy ne sont
        ceux de la production, donc la mesure ne prouve rien.
      </p>
      <div>
        <Bouton onClick={lancer} disabled={encours}>
          {encours ? "Mesure en cours…" : "Lancer la verification"}
        </Bouton>
      </div>
      {outils.length > 0 && (
        <div className={styles.pastilles}>
          {outils.map((o, i) => (
            <Pastille key={i} actif>{o}</Pastille>
          ))}
        </div>
      )}
      {texte && <Bulle de="mira">{texte}</Bulle>}
      {mesures.length > 0 && (
        <table className={styles.mesures}>
          <tbody>
            {mesures.map((m, i) => (
              <tr key={i}>
                <td>{m.libelle}</td>
                <td>{m.libelle.startsWith("allers") ? m.ms : `${m.ms} ms`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {erreur && <p className={styles.erreur}>{erreur}</p>}
    </section>
  );
}

function EssaiChat() {
  const [tours, setTours] = useState<{ de: "utilisateur" | "mira"; texte: string }[]>([]);
  const [saisie, setSaisie] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [erreur, setErreur] = useState<string | null>(null);
  const [encours, setEncours] = useState(false);

  async function envoyer() {
    const message = saisie.trim();
    if (!message || encours) return;
    setSaisie(""); setErreur(null); setEncours(true);
    setTours((t) => [...t, { de: "utilisateur", texte: message }, { de: "mira", texte: "" }]);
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
      setConversationId(reponse.headers.get("X-Conversation") ?? conversationId);
      await lireFlux(reponse, (e) => {
        if (e.type === "texte") {
          setTours((t) => {
            const copie = [...t];
            copie[copie.length - 1] = {
              de: "mira",
              texte: copie[copie.length - 1].texte + e.valeur,
            };
            return copie;
          });
        }
        if (e.type === "erreur") setErreur(e.message);
      });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEncours(false);
    }
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.titreSection}>Essai de conversation</h2>
      <div className={styles.fil}>
        {tours.map((t, i) => (
          <Bulle key={i} de={t.de}>{t.texte}</Bulle>
        ))}
      </div>
      <div className={styles.saisie}>
        <Champ
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && envoyer()}
          placeholder="Je sors ce soir, je mets quoi ?"
          aria-label="Message"
        />
        <Bouton onClick={envoyer} disabled={encours}>Envoyer</Bouton>
      </div>
      {erreur && <p className={styles.erreur}>{erreur}</p>}
    </section>
  );
}
