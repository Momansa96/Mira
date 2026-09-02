import { CarteTenue } from "@/components/CarteTenue";
import { Bulle } from "@/components/primitives";
import styles from "./page.module.css";

/** Extrait fige, pas un appel modele : il fait comprendre le produit avant le
 *  premier clic, et il ne consomme aucun quota. */
const EXTRAIT = {
  titre: "Un verre, pas un entretien",
  style: "Smart casual",
  ambiance: "Decontracte, net",
  palette: ["#F2F0EB", "#141310", "#8A7F6B"],
  pieces: [
    { type: "t-shirt", couleur: "blanc", detail: "coupe droite", possede: false },
    { type: "pantalon", couleur: "noir", possede: true },
    { type: "sneakers", couleur: "blanches", detail: "propres", possede: true },
    { type: "veste legere", detail: "pour la fin de soiree", possede: false },
  ],
  pourquoi:
    "Tu es habille sans en faire trop. Le noir et le blanc ne se discutent pas, " +
    "et la veste rattrape la fraicheur du soir.",
};

export default function Accueil() {
  return (
    <main className={styles.page}>
      <div>
        <h1 className={styles.promesse}>Ton style. Tes occasions. Ton Personal Shopper IA.</h1>
        <p className={styles.sousTitre}>
          Tu dis ou tu vas. Mira te propose une tenue et t&apos;explique pourquoi. Elle
          retient ce que tu as, au fil de la conversation.
        </p>
      </div>

      <section className={styles.extrait} aria-label="Exemple de conversation">
        <p className={styles.etiquette}>Une conversation</p>
        <Bulle de="utilisateur">je sors boire un verre ce soir, je mets quoi ?</Bulle>
        <Bulle de="mira">
          Tu veux rester simple ou marquer un peu le coup ? Je pars sur simple, tu me
          diras.
        </Bulle>
        <CarteTenue tenue={EXTRAIT} />
      </section>

      <div className={styles.entree}>
        <a className={styles.bouton} href="/profil">Commencer</a>
        <p className={styles.mention}>Pas de compte, pas d&apos;email.</p>
      </div>
    </main>
  );
}
