import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  Flame,
  Play,
  Sparkles,
  Swords,
  Target,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';

function HeroArtwork() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="art-glow" />
      <div className="art-orbit orbit-outer" />
      <div className="art-orbit orbit-inner" />
      <div className="playing-card card-left">
        <Zap strokeWidth={2.5} />
      </div>
      <div className="playing-card card-right">
        <Sparkles strokeWidth={2.5} />
      </div>
      <div className="playing-card card-front">
        <span className="card-corner corner-top">
          <CircleHelp />
        </span>
        <span className="card-question">?</span>
        <span className="card-corner corner-bottom">
          <CircleHelp />
        </span>
      </div>
      <span className="art-sparkle sparkle-top">
        <Sparkles />
      </span>
      <span className="art-sparkle sparkle-bottom">
        <Sparkles />
      </span>
      <span className="art-dot dot-left" />
      <span className="art-dot dot-right" />
    </div>
  );
}

export function Home() {
  return (
    <div className="page-wrap home-wrap">
      <section className="hero" aria-labelledby="home-title">
        <HeroArtwork />
        <div className="hero-copy">
          <div className="hero-mode">
            <Zap fill="currentColor" size={14} aria-hidden="true" /> Duel fantôme
          </div>
          <h1 id="home-title">
            À toi de <em>jouer.</em>
          </h1>
          <p>Défie tes amis en culture générale et bats tes records.</p>
          <div className="hero-action">
            <button type="button" className="button hero-button" disabled>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Jouer maintenant
            </button>
            <span className="hero-status">Bientôt disponible</span>
          </div>
        </div>
      </section>

      <section className="mode-section" aria-labelledby="mode-title">
        <div className="mode-section-header">
          <h2 id="mode-title">Modes de jeu</h2>
          <span className="available-note">
            <span /> Solo disponible
          </span>
        </div>
        <div className="mode-grid">
          <Link to="/solo" className="mode-card solo-card">
            <div className="mode-card-top">
              <span className="mode-icon mode-icon-solo">
                <Target />
              </span>
              <ArrowRight className="solo-arrow" aria-hidden="true" />
            </div>
            <h3>Jouer solo</h3>
            <p>Dix questions, un record à battre.</p>
          </Link>
          <article className="mode-card future-card">
            <div className="mode-card-top">
              <span className="mode-icon mode-icon-friend">
                <Swords />
              </span>
              <span className="mode-status">Bientôt</span>
            </div>
            <h3>Défier un ami</h3>
            <p>Un lien suffit pour lancer le duel.</p>
          </article>
          <article className="mode-card future-card">
            <div className="mode-card-top">
              <span className="mode-icon mode-icon-daily">
                <CalendarDays />
              </span>
              <span className="mode-status">Bientôt</span>
            </div>
            <h3>Défi du jour</h3>
            <p>Les mêmes questions pour tout le monde.</p>
          </article>
        </div>
      </section>

      <div className="home-profile">
        <span className="profile-strip-icon">
          <Flame size={20} aria-hidden="true" />
        </span>
        <p>
          <strong>Tes performances</strong>
          <span>Retrouve tes parties et tes records.</span>
        </p>
        <Link to="/profil" aria-label="Voir mon profil">
          Mon profil <ChevronRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
