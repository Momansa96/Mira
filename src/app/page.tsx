import { Mira } from "@/components/Mira";
import styles from "./page.module.css";

/**
 * L'accueil ne presente pas le produit, il presente Mira. Une page qui explique
 * ce qu'est un Personal Shopper IA se lit ; une styliste qui dit bonjour se
 * repond. C'est la seule difference qui compte dans les cinq premieres
 * secondes, et elle ne coute rien.
 */
const DEPARTS = [
  "Un date",
  "Une soiree",
  "Un evenement",
  "Je ne sais pas quoi porter",
];

export default function Accueil() {
  return (
    <main className={styles.page}>
      <div className={styles.presentation}>
        <Mira expression="sourire" grand />
        <h1 className={styles.promesse}>
          Bonjour, moi c&apos;est Mira.
          <br />
          Je suis la pour t&apos;aider a trouver ton style.
        </h1>
        <p className={styles.sousTitre}>
          Dis-moi ou tu vas, ce que tu aimes et l&apos;image que tu veux donner.
        </p>
      </div>

      <div className={styles.entree}>
        <a className={styles.bouton} href="/chat">Parler a Mira</a>

        {/* Les suggestions ouvrent directement la conversation sur leur propre
            phrase : un premier message deja ecrit epargne le moment ou l'on ne
            sait pas quoi taper, qui est le vrai point d'abandon. */}
        <ul className={styles.departs}>
          {DEPARTS.map((d) => (
            <li key={d}>
              <a className={styles.depart} href={`/chat?debut=${encodeURIComponent(d)}`}>
                {d}
              </a>
            </li>
          ))}
        </ul>

        <p className={styles.mention}>Pas de compte, pas d&apos;email.</p>
      </div>
    </main>
  );
}
