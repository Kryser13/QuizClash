import { House, Settings as SettingsIcon, Swords, UserRound, Zap } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Home } from '../features/home/Home';

const Solo = lazy(() => import('../features/solo/Solo').then(({ Solo }) => ({ default: Solo })));
const Profile = lazy(() =>
  import('../features/solo/Solo').then(({ Profile }) => ({ default: Profile })),
);
const SoloRun = lazy(() =>
  import('../features/solo/SoloRun').then(({ SoloRun }) => ({ default: SoloRun })),
);

const motionKey = 'quizclash-reduced-motion';

function readMotionPreference() {
  try {
    return localStorage.getItem(motionKey) === 'true';
  } catch {
    return false;
  }
}

function Shell() {
  return (
    <header className="shell-header">
      <div className="shell-inner">
        <Link to="/" className="brand" aria-label="QuizClash — Accueil">
          <span className="brand-mark">
            <Zap size={22} strokeWidth={2.6} fill="currentColor" aria-hidden="true" />
          </span>
          <span>
            Quiz<span className="brand-accent">Clash</span>
          </span>
        </Link>
        <nav className="navigation" aria-label="Navigation principale">
          <NavLink to="/" end>
            <House /> <span>Accueil</span>
          </NavLink>
          <span className="navigation-disabled" aria-disabled="true" title="Bientôt disponible">
            <Swords /> <span>Mes duels</span>
          </span>
          <NavLink to="/profil">
            <UserRound /> <span>Profil</span>
          </NavLink>
          <NavLink to="/reglages">
            <SettingsIcon /> <span>Réglages</span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}

function Settings({
  reducedMotion,
  setReducedMotion,
}: {
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => void;
}) {
  return (
    <section className="page-wrap short-page">
      <h1 className="page-title">Réglages</h1>
      <label className="surface setting-row">
        <span>
          <strong>Réduire les animations</strong>
          <small>Limiter les mouvements dans l’interface.</small>
        </span>
        <input
          type="checkbox"
          checked={reducedMotion}
          onChange={(event) => setReducedMotion(event.target.checked)}
        />
      </label>
      <p className="muted text-sm">
        La préférence de réduction des animations de ton appareil est également respectée.
      </p>
    </section>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const [reducedMotion, setReducedMotion] = useState(readMotionPreference);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(reducedMotion);
    try {
      localStorage.setItem(motionKey, String(reducedMotion));
    } catch {
      // La préférence reste applicable pendant cette session.
    }
  }, [reducedMotion]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>
      <Shell />
      <main id="contenu" tabIndex={-1}>
        <Suspense
          fallback={
            <p className="page-wrap short-page" role="status">
              Chargement…
            </p>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/solo" element={<Solo />} />
            <Route path="/solo/:runId" element={<SoloRun />} />
            <Route path="/solo/:runId/resultat" element={<SoloRun showResult />} />
            <Route path="/profil" element={<Profile />} />
            <Route
              path="/reglages"
              element={
                <Settings reducedMotion={reducedMotion} setReducedMotion={setReducedMotion} />
              }
            />
            <Route
              path="*"
              element={
                <section className="page-wrap short-page">
                  <h1 className="page-title">Page introuvable</h1>
                  <Link className="button button-primary" to="/">
                    Retour à l’accueil
                  </Link>
                </section>
              }
            />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}
