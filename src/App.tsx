import { useState } from 'react';
import { HowToPlayModal } from './components/HowToPlayModal';

const CORE_PILLARS = [
  {
    title: '01 · PLATEAU 9×9 & ARMÉE SECRÈTE',
    body: 'Composez secrètement jusqu’à 16 pions (max 3 Dummies, max 2 personnages à ultime) sur vos deux premières lignes.',
  },
  {
    title: '02 · CACHES PHYSIQUES & MÉMOIRE',
    body: 'On voit les pièces adverses, jamais ce qu’elles sont. Annoncez vos capacités à voix haute mais gardez le cache fermé !',
  },
  {
    title: '03 · RÉVÉLATEUR, SNIPER & ASSASSIN',
    body: 'Le Révélateur retire physiquement un cache en 3×3 pendant 2 tours, ouvrant la cible au Sniper et à l’Assassin.',
  },
  {
    title: '04 · 16 RÔLES, MURS & PIÈGES',
    body: 'Builder, Phantom, Bombardier, Gardien, Saboteur, Piégeur, Bodybuilder, Illusionniste, Provocateur, Résurrecteur, Flash, Escanor…',
  },
  {
    title: '05 · ULTIMES COLLECTIFS & VICTOIRE',
    body: '5 captures débloquent le 1er ultime (puis 6, 7, 8…). Pas de roi : capturez toutes les pièces adverses pour gagner !',
  },
] as const;

export function App() {
  const [modalOpen, setModalOpen] = useState(true);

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
          aria-label="Ouvrir le tutoriel vidéo Comment jouer / How to Play"
        >
          Comment jouer / How to Play
        </button>
      </header>

      <main className="bw-main">
        <section className="bw-hero">
          <span className="bw-pill">VARIANTE D’ÉCHECS TACTIQUE · 10–50 ANS</span>
          <h1>BLIND WAR</h1>
          <p>
            Entrez dans la mascarade entre marbre céleste et obsidienne cosmique. Dominez par la
            stratégie, la mémoire, le bluff et vos cartes de pouvoirs.
          </p>

          <div className="bw-actions">
            <button
              type="button"
              className="bw-btn bw-btn-primary"
              onClick={() => setModalOpen(true)}
            >
              Voir la vidéo explicative (FR · Audio &amp; Sous-titres)
            </button>
            <a
              href="/blind-war-promo.mp4"
              download="blind-war-explicatif.mp4"
              className="bw-btn bw-btn-subtle"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
            >
              Télécharger la vidéo (MP4 · 1080p)
            </a>
          </div>
        </section>

        <section className="bw-rules-grid" aria-label="Règles principales de BLIND WAR">
          {CORE_PILLARS.map((pillar) => (
            <article key={pillar.title} className="bw-rule-card">
              <h2>{pillar.title}</h2>
              <p>{pillar.body}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="bw-footer">
        BLIND WAR par MHLGames · Pipeline vidéo programmatique avec voix FR, SFX &amp; sous-titres (16:9 &amp; 9:16)
      </footer>

      <HowToPlayModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}

export default App;
