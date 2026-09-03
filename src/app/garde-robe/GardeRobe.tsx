"use client";

import { useState } from "react";
import type { Piece } from "@/components/PanneauGardeRobe";
import { Bouton, Champ } from "@/components/primitives";
import styles from "./page.module.css";

/**
 * « Ma garde-robe ». Deux origines cohabitent et ne se confondent jamais :
 * ce que la personne saisit ici, et ce que Mira a note en discutant. La
 * seconde est faillible, et l'interface le dit.
 */
export function GardeRobe({ piecesInitiales }: { piecesInitiales: Piece[] }) {
  const [pieces, setPieces] = useState<Piece[]>(piecesInitiales);
  const [type, setType] = useState("");
  const [couleur, setCouleur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function ajouter() {
    const t = type.trim();
    if (!t || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await fetch("/api/vetements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: t, couleur }),
      });
      if (!r.ok) throw new Error("Ajout impossible.");
      // La piece affichee est celle que le serveur a ecrite, pas celle qu'on
      // vient de taper : on ne confirme que ce qui est en base.
      const { vetement } = (await r.json()) as { vetement: Piece };
      setPieces((p) => [vetement, ...p]);
      setType("");
      setCouleur("");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEnvoi(false);
    }
  }

  async function retirer(id: string) {
    const avant = pieces;
    setPieces((p) => p.filter((x) => x.id !== id));
    const r = await fetch(`/api/vetements?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    // La suppression optimiste se defait si le serveur refuse : afficher une
    // garde-robe qui ne correspond pas a la base est le debut du mensonge.
    if (!r.ok) setPieces(avant);
  }

  return (
    <main className={styles.page}>
      <div>
        <h1 className={styles.titre}>Ma garde-robe</h1>
        <p className={styles.aide}>
          Mira s&apos;en sert pour te proposer des tenues avec ce que tu as deja. Elle
          la remplit toute seule quand tu lui parles de tes vetements.
        </p>
      </div>

      <div className={styles.ajout}>
        <div className={styles.champs}>
          <label className={styles.libelle}>
            Le vetement
            <Champ
              value={type}
              onChange={(e) => setType(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && ajouter()}
              placeholder="chemise, jean, sneakers…"
            />
          </label>
          <label className={styles.libelle}>
            Sa couleur
            <Champ
              value={couleur}
              onChange={(e) => setCouleur(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && ajouter()}
              placeholder="blanche, noir…"
            />
          </label>
        </div>
        <Bouton onClick={ajouter} disabled={envoi || !type.trim()}>Ajouter</Bouton>
        {erreur && <p className={styles.erreur}>{erreur}</p>}
      </div>

      {pieces.length === 0 ? (
        <p className={styles.vide}>
          Ta garde-robe se remplit toute seule pendant que tu discutes avec Mira.
        </p>
      ) : (
        <ul className={styles.grille}>
          {pieces.map((p) => (
            <li key={p.id} className={styles.carte}>
              <div>
                <p className={styles.nom}>{[p.type, p.couleur].filter(Boolean).join(" ")}</p>
                {/* On ne presente pas une deduction comme un fait. */}
                <p className={styles.origine}>
                  {p.origine === "conversation" ? "Note par Mira" : "Ajoute par toi"}
                </p>
              </div>
              <button type="button" className={styles.retirer} onClick={() => retirer(p.id)}>
                Retirer
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
