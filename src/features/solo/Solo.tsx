import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Clapperboard,
  Compass,
  FlaskConical,
  Gamepad2,
  Globe2,
  Landmark,
  Leaf,
  Music2,
  Target,
  Trophy,
  Utensils,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { soloApi } from '../../lib/solo';
import { categoryQuery, historyQuery, runKey } from './queries';

const categoryIcons = [
  { pattern: /histoire|history/i, icon: Landmark },
  { pattern: /géographie|geography/i, icon: Globe2 },
  { pattern: /sciences?/i, icon: FlaskConical },
  { pattern: /sport/i, icon: Trophy },
  { pattern: /cinéma|cinema|screen/i, icon: Clapperboard },
  { pattern: /musique|music/i, icon: Music2 },
  { pattern: /nature/i, icon: Leaf },
  { pattern: /jeux vidéo|video.games/i, icon: Gamepad2 },
  { pattern: /gastronomie|food/i, icon: Utensils },
];

export function ErrorPanel({
  error,
  retry,
  busy,
}: {
  error: Error;
  retry?: () => void;
  busy?: boolean;
}) {
  return (
    <div className="notice error-notice" role="alert">
      <p>{error.message}</p>
      {retry && (
        <button className="button button-secondary" type="button" disabled={busy} onClick={retry}>
          Réessayer
        </button>
      )}
    </div>
  );
}

export function Solo() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const categories = useQuery(categoryQuery);
  const start = useMutation({
    mutationFn: soloApi.start,
    onSuccess: (run) => {
      queryClient.setQueryData(runKey(run.id), run);
      void queryClient.invalidateQueries({ queryKey: historyQuery.queryKey });
      void navigate(`/solo/${run.id}`);
    },
  });

  return (
    <section className="page-wrap solo-page">
      <Link to="/" className="back-link">
        <ArrowLeft size={17} aria-hidden="true" /> Accueil
      </Link>
      <div className="solo-heading">
        <span className="mode-icon mode-icon-solo">
          <Target />
        </span>
        <div>
          <h1 className="page-title">Jouer solo</h1>
          <p>Choisis ta catégorie. Tu as 15 secondes par question pour battre ton record.</p>
        </div>
      </div>
      {categories.isPending && (
        <p className="notice" role="status">
          Chargement des catégories…
        </p>
      )}
      {categories.error && (
        <ErrorPanel
          error={categories.error}
          retry={() => void categories.refetch()}
          busy={categories.isFetching}
        />
      )}
      {start.error && <ErrorPanel error={start.error} />}
      {categories.data && (
        <div className="category-grid" aria-busy={start.isPending}>
          {categories.data.map((category) => {
            const Icon =
              categoryIcons.find(({ pattern }) => pattern.test(category.label))?.icon ?? Compass;
            return (
              <button
                key={category.slug}
                type="button"
                data-testid="solo-category"
                className="category-card"
                disabled={!category.available || start.isPending}
                onClick={() => start.mutate(category.slug)}
              >
                <Icon size={22} aria-hidden="true" />
                <span>
                  {category.label}
                  {!category.available && <small>Questions en préparation</small>}
                </span>
                {category.available && (
                  <ArrowRight className="category-arrow" size={18} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
      {categories.data?.length === 0 && (
        <p className="notice">Les catégories sont en préparation.</p>
      )}
      {start.isPending && (
        <p className="notice" role="status">
          Préparation de ta partie…
        </p>
      )}
    </section>
  );
}

export function Profile() {
  const history = useQuery(historyQuery);
  const categories = useQuery(categoryQuery);
  const categoryLabel = (slug: string) =>
    categories.data?.find((item) => item.slug === slug)?.label ?? slug;
  const completed = history.data?.filter((run) => run.status === 'completed') ?? [];
  const highScore = completed.reduce((score, run) => Math.max(score, run.score), 0);

  return (
    <section className="page-wrap short-page">
      <h1 className="page-title">Ton profil</h1>
      <p className="muted">Tes parties solo sont associées à ta session anonyme.</p>
      {history.isPending && (
        <p className="notice" role="status">
          Chargement de tes parties…
        </p>
      )}
      {history.error && (
        <ErrorPanel
          error={history.error}
          retry={() => void history.refetch()}
          busy={history.isFetching}
        />
      )}
      {history.data && (
        <>
          <h2 className="section-title">Sur tes 30 dernières parties</h2>
          <dl className="profile-summary">
            <div className="surface">
              <dt>Meilleur score</dt>
              <dd>{highScore.toLocaleString('fr-FR')} pts</dd>
            </div>
            <div className="surface">
              <dt>Parties terminées</dt>
              <dd>{completed.length}</dd>
            </div>
          </dl>
          <h2 className="section-title">Historique solo</h2>
          {history.data.length === 0 ? (
            <p className="notice">Joue ta première partie pour retrouver tes résultats ici.</p>
          ) : (
            <ul className="history-list">
              {history.data.map((run) => (
                <li key={run.id}>
                  <Link
                    to={run.status === 'active' ? `/solo/${run.id}` : `/solo/${run.id}/resultat`}
                  >
                    <span>
                      <strong>{categoryLabel(run.category)}</strong>
                      <small>{new Date(run.startedAt).toLocaleDateString('fr-FR')}</small>
                    </span>
                    <span className="history-score">
                      {run.status === 'active'
                        ? 'Reprendre'
                        : `${run.score.toLocaleString('fr-FR')} pts`}{' '}
                      <ArrowRight size={17} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="button button-primary" to="/solo">
            Jouer solo <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </>
      )}
    </section>
  );
}
