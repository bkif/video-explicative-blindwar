import { useState } from 'react';
import { HowToPlayModal } from './components/HowToPlayModal';

const VALIDATED_PILLARS = [
  {
    title: '01 · ARMÉE SECRÈTE (9×9)',
    body: "Composez secrètement jusqu'à 16 pièces et déployez-les sur vos deux premières lignes d'un plateau 9×9.",
  },
  {
    title: '02 · MASQUES & ANNONCES',
    body: "Une action par tour. Annoncez vos capacités à voix haute tout en gardant le masque physique fermé.",
  },
  {
    title: '03 · RÉVÉLATEUR (3×3)',
    body: "Scannez un carré de 3×3 autour du Révélateur pour lever le masque d'une seule pièce ennemie pendant 2 tours.",
  },
  {
    title: '04 · CAPACITÉS TACTIQUES',
    body: 'Builder (mur), Phantom (traverse un mur), Bombardier (frappe en X), Gardien (bouclier), Bodybuilder (lancer), Provocateur (redirection).',
  },
  {
    title: '05 · VICTOIRE',
    body: 'Observez, déduisez et capturez toutes les pièces adverses sur le plateau 9×9 pour remporter la partie.',
  },
] as const;

export function App() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="bw-shell">
      <div className="bw-split-seam" aria-hidden="true" />

      <header className="bw-header">
        <div className="bw-brand">
          <span className="bw-studio">MHLGames</span>
          <span className="bw-title-sm">BLIND WAR</span>
        </div>

        <button
          type="button"
          className="bw-btn bw-btn-subtle"
          onClick={() => setModalOpen(true)}
          aria-label="Ouvrir le trailer Découvrir le jeu"
        >
          Découvrir le jeu / Trailer
        </button>
      </header>

      <main className="bw-main">
        <section className="bw-hero">
          <span className="bw-pill">JEU DE PLATEAU TACTIQUE · 9×9 · DÉDUCTION</span>
          <h1>BLIND WAR</h1>
          <p>
            « Connais-tu vraiment l’armée qui te fait face ? » Un duel de plateau face-à-face où
            chaque pièce adverse reste cachée derrière son masque.
          </p>

          <div className="bw-actions">
            <button
              type="button"
              className="bw-btn bw-btn-primary"
              onClick={() => setModalOpen(true)}
            >
              Découvrir le jeu / Trailer (Audio FR &amp; Sous-titres)
            </button>
          </div>
        </section>

        <section className="bw-rules-grid" aria-label="Règles validées de BLIND WAR">
          {VALIDATED_PILLARS.map((pillar) => (
            <article key={pillar.title} className="bw-rule-card">
              <h2>{pillar.title}</h2>
              <p>{pillar.body}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="bw-footer">
        BLIND WAR par MHLGames · Pipeline vidéo plateau temps réel (16:9 &amp; 9:16)
      </footer>

      <HowToPlayModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}

export default App;
