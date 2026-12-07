import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  ExternalLink,
  RotateCcw,
  Target,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { soloApi, type SoloRunState } from '../../lib/solo';
import { ErrorPanel } from './Solo';
import { categoryQuery, historyQuery, runKey } from './queries';

type RunAction =
  { type: 'open'; position: number } | { type: 'answer'; position: number; option: number | null };

const letters = ['A', 'B', 'C', 'D'];
const difficultyLabels = { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' };

function SoloResult({ run, category }: { run: SoloRunState; category: string }) {
  return (
    <div className="result surface" data-testid="solo-result">
      <span className="result-icon">
        <Trophy size={38} aria-hidden="true" />
      </span>
      <p className="eyebrow">{category}</p>
      <h1 className="page-title">Partie terminée !</h1>
      <div className="result-total">
        {run.score.toLocaleString('fr-FR')} <span>pts</span>
      </div>
      <dl className="result-stats">
        <div>
          <dt>Bonnes réponses</dt>
          <dd>{run.correctCount} / 10</dd>
        </div>
        <div>
          <dt>Record · {category}</dt>
          <dd>{run.record.toLocaleString('fr-FR')} pts</dd>
        </div>
      </dl>
      <div className="result-actions">
        <Link to="/solo" className="button button-primary">
          <RotateCcw size={18} aria-hidden="true" /> Rejouer
        </Link>
        <Link to="/profil" className="button button-secondary">
          Voir mes parties
        </Link>
      </div>
    </div>
  );
}

export function SoloRun({ showResult = false }: { showResult?: boolean }) {
  const { runId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const state = useQuery({
    queryKey: runKey(runId),
    queryFn: () => soloApi.state(runId),
    staleTime: 1_000,
  });
  const categories = useQuery(categoryQuery);
  const {
    mutate,
    error: actionError,
    isPending: busy,
    variables,
  } = useMutation({
    mutationFn: (action: RunAction) =>
      action.type === 'open'
        ? soloApi.open(runId, action.position)
        : soloApi.answer(runId, action.position, action.option),
    onMutate: async () => queryClient.cancelQueries({ queryKey: runKey(runId) }),
    onSuccess: (run) => {
      queryClient.setQueryData(runKey(run.id), run);
      void queryClient.invalidateQueries({ queryKey: historyQuery.queryKey });
    },
  });

  const run = state.data;
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const question = run?.question;
  const feedback = run?.feedback;
  const category =
    categories.data?.find((item) => item.slug === run?.category)?.label ?? run?.category ?? '';
  const [now, setNow] = useState(() => performance.now());
  const deadlineAt = question ? Date.parse(question.deadlineAt) : null;
  const openedPosition = question?.position;

  useEffect(() => {
    if (openedPosition !== undefined) questionHeading.current?.focus({ preventScroll: true });
  }, [openedPosition]);

  useEffect(() => {
    if (deadlineAt === null) return;
    const interval = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(interval);
  }, [deadlineAt]);

  const remainingMs =
    run && deadlineAt !== null
      ? Math.max(0, deadlineAt - Date.parse(run.serverNow) - Math.max(0, now - run.receivedAt))
      : 0;
  const remainingSeconds = Math.ceil(remainingMs / 1_000);
  const started = useRef<string | null>(null);
  const timedOut = useRef<string | null>(null);

  useEffect(() => {
    if (
      run?.status !== 'active' ||
      run.question ||
      run.feedback ||
      busy ||
      started.current === run.id
    )
      return;
    started.current = run.id;
    mutate({ type: 'open', position: run.position });
  }, [busy, mutate, run]);

  useEffect(() => {
    if (!question || remainingMs > 0 || busy || actionError) return;
    const key = `${runId}:${question.position}`;
    if (timedOut.current === key) return;
    timedOut.current = key;
    mutate({ type: 'answer', position: question.position, option: null });
  }, [actionError, busy, mutate, question, remainingMs, runId]);

  const isResult = run?.status === 'completed' && (showResult || !feedback);
  const prompt = question?.prompt ?? feedback?.prompt;
  const options = question?.options ?? feedback?.options;
  const position = question?.position ?? feedback?.position ?? run?.position;

  return (
    <section className="page-wrap quiz-wrap">
      <Link to="/solo" className="back-link">
        <ArrowLeft size={17} aria-hidden="true" /> Mode solo
      </Link>
      {state.isPending && (
        <p className="notice" role="status">
          Chargement de ta partie…
        </p>
      )}
      {state.error && (
        <ErrorPanel
          error={state.error}
          retry={() => void state.refetch()}
          busy={state.isFetching}
        />
      )}
      {run && isResult && <SoloResult run={run} category={category} />}
      {run && !isResult && (
        <div aria-busy={busy}>
          <div className="quiz-meta">
            <span className="quiz-category">
              <Target size={17} aria-hidden="true" /> {category}
            </span>
            <span className="quiz-score">
              <Zap size={16} fill="currentColor" aria-hidden="true" />{' '}
              {run.score.toLocaleString('fr-FR')} pts
            </span>
          </div>
          <div
            className="quiz-progress"
            role="progressbar"
            aria-label="Progression des réponses"
            aria-valuemin={0}
            aria-valuemax={10}
            aria-valuenow={run.position - 1}
          >
            {Array.from({ length: 10 }, (_, index) => (
              <span
                key={index}
                data-done={index + 1 < run.position}
                data-current={index + 1 === position}
              />
            ))}
          </div>
          {prompt && options ? (
            <div className="question-card surface">
              <div className="question-top">
                <span className="question-count">
                  Question {position} / 10
                  {question && ` · ${difficultyLabels[question.difficulty]}`}
                </span>
                {question && (
                  <span
                    className="question-timer"
                    data-urgent={remainingSeconds <= 5}
                    aria-label={`Temps restant : ${remainingSeconds} secondes`}
                  >
                    <Clock3 size={17} aria-hidden="true" /> {remainingSeconds} s
                  </span>
                )}
              </div>
              <h1
                ref={questionHeading}
                tabIndex={-1}
                data-testid="quiz-question"
                className="question-title"
              >
                {prompt}
              </h1>
              <div className="answers">
                {options.map((option, index) => {
                  const correct = feedback?.correctOption === index;
                  const wrong = !correct && feedback?.selectedOption === index;
                  return (
                    <button
                      key={index}
                      type="button"
                      className="answer-option"
                      data-testid="answer-option"
                      data-answer={correct ? 'correct' : wrong ? 'wrong' : undefined}
                      aria-label={
                        correct
                          ? `${option}, bonne réponse`
                          : wrong
                            ? `${option}, réponse incorrecte`
                            : undefined
                      }
                      disabled={
                        Boolean(feedback) ||
                        !question ||
                        busy ||
                        remainingMs === 0 ||
                        Boolean(actionError)
                      }
                      onClick={() =>
                        question &&
                        mutate({ type: 'answer', position: question.position, option: index })
                      }
                    >
                      <span className="answer-letter" aria-hidden="true">
                        {letters[index]}
                      </span>
                      <span>{option}</span>
                      {correct && <Check size={20} aria-hidden="true" />}
                      {wrong && <X size={20} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            !actionError && (
              <p className="notice" role="status">
                Ouverture de la question…
              </p>
            )
          )}
          {actionError && (
            <ErrorPanel
              error={actionError}
              retry={variables ? () => mutate(variables) : undefined}
              busy={busy}
            />
          )}
          {feedback && (
            <div className="feedback surface">
              <div className="feedback-copy" role="status">
                <div className="feedback-header">
                  <strong>
                    {feedback.timedOut
                      ? 'Temps écoulé'
                      : feedback.selectedOption === feedback.correctOption
                        ? 'Bonne réponse !'
                        : 'Réponse incorrecte'}
                  </strong>
                  <span>+{feedback.points} pts</span>
                </div>
                <p>{feedback.explanation}</p>
                <a
                  className="source-link"
                  href={feedback.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Voir la source <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
              <button
                type="button"
                className="button button-primary"
                disabled={busy || Boolean(actionError)}
                onClick={() => {
                  if (run.status === 'completed') {
                    void navigate(`/solo/${run.id}/resultat`);
                  } else {
                    mutate({ type: 'open', position: run.position });
                  }
                }}
              >
                {run.status === 'completed' ? 'Voir mon résultat' : 'Question suivante'}{' '}
                <ArrowRight size={19} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
