import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const loopback = new Set(['127.0.0.1', 'localhost', '[::1]']);

function requireLoopbackUrl(name, protocols) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} est requis pour tester le Supabase local.`);
  }

  const url = new URL(value);
  if (!protocols.includes(url.protocol) || !loopback.has(url.hostname) || url.search) {
    throw new Error(`${name} doit désigner un service local de test.`);
  }
  return value;
}

function makeClient() {
  const url = requireLoopbackUrl('SUPABASE_URL', ['http:', 'https:']);
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!key) {
    throw new Error('SUPABASE_PUBLISHABLE_KEY est requis pour tester le Supabase local.');
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function unwrap(request) {
  const { data, error } = await request;
  if (error) {
    throw new Error(`${error.code ?? 'API'} ${error.message}`);
  }
  return data;
}

async function denied(request, reason) {
  const { data, error } = await request;
  expect(error).toBeTruthy();
  if (reason) {
    expect(error.message).toBe(reason);
  }
  expect(data).toBeNull();
}

const createdUsers = new Set();
let database;
let creator;
let friend;
let outsider;

async function createPlayer() {
  const api = makeClient();
  const { user, session } = await unwrap(api.auth.signInAnonymously());
  if (user) {
    createdUsers.add(user.id);
  }
  expect(user?.is_anonymous).toBe(true);
  expect(session?.access_token).toBeTruthy();
  return { api, id: user.id };
}

async function createDuel(player, format = 'estimate') {
  const offer = await unwrap(player.api.rpc('duel_offer'));
  const category = offer.categories[0].slug;
  const created = await unwrap(
    player.api.rpc('create_duel', {
      p_offer_id: offer.id,
      p_category_a: category,
      p_special_format: format,
    }),
  );
  return { ...created, category };
}

function accept(player, token) {
  return player.api.rpc('accept_duel', { p_token: token });
}

function getDuel(player, id) {
  return player.api.rpc('get_duel', { p_duel_id: id });
}

function startRound(player, id, round, position) {
  return player.api.rpc('start_round', { p_duel_id: id, p_round: round, p_position: position });
}

function submitRound(player, id, round, position, answer) {
  return player.api.rpc('submit_round', {
    p_duel_id: id,
    p_round: round,
    p_position: position,
    p_answer: answer,
  });
}

async function readQuestions(id) {
  const { rows } = await database.query(
    `select q.question_id, q.round_number, q.position, q.prompt, q.options, q.difficulty,
            q.correct_option, q.correct_value, q.correct_boolean, q.tolerance, r.format
       from public.duel_questions q
       join public.duel_rounds r on r.duel_id = q.duel_id and r.round_number = q.round_number
      where q.duel_id = $1
      order by q.round_number, q.position`,
    [id],
  );
  return rows;
}

function correctAnswer(question) {
  if (question.format === 'estimate') return Number(question.correct_value);
  if (question.format === 'rapid') return question.correct_boolean;
  return question.correct_option;
}

function zeroAnswer(question) {
  if (question.format === 'estimate') {
    return Number(question.correct_value) + Number(question.tolerance);
  }
  if (question.format === 'rapid') return !question.correct_boolean;
  return (question.correct_option + 1) % 4;
}

function inspectProjection(opened, question) {
  expect(opened.question).toMatchObject({
    round: question.round_number,
    position: question.position,
    prompt: question.prompt,
    options: question.options,
  });
  for (const property of [
    'correctAnswer',
    'correctOption',
    'correctValue',
    'correctBoolean',
    'tolerance',
    'explanation',
    'sourceUrl',
  ]) {
    expect(opened.question).not.toHaveProperty(property);
  }
}

async function play(player, duel, questions, answerFor, checkAnswer) {
  let state;
  for (const question of questions) {
    const { round_number: round, position } = question;
    const opened = await unwrap(startRound(player, duel.id, round, position));
    inspectProjection(opened, question);
    state = await unwrap(submitRound(player, duel.id, round, position, answerFor(question)));
    expect(state.feedback).toMatchObject({
      round,
      position,
      correctAnswer: correctAnswer(question),
    });
    checkAnswer?.(state, question, opened.question);
  }
  return state;
}

async function expirePlayWindow(duel) {
  await database.query(
    `update public.duels
        set created_at = created_at - interval '73 hours',
            accepted_at = accepted_at - interval '73 hours',
            invite_expires_at = invite_expires_at - interval '73 hours',
            play_expires_at = play_expires_at - interval '73 hours'
      where id = $1 and creator_id = $2`,
    [duel.id, creator.id],
  );
  await database.query(
    `update public.duel_runs
        set completed_at = completed_at - interval '73 hours'
      where duel_id = $1 and completed_at is not null`,
    [duel.id],
  );
}

beforeAll(async () => {
  const connectionString = requireLoopbackUrl('DATABASE_URL', ['postgres:', 'postgresql:']);
  requireLoopbackUrl('SUPABASE_URL', ['http:', 'https:']);
  database = new Client({ connectionString, connectionTimeoutMillis: 5000 });
  await database.connect();
  creator = await createPlayer();
  friend = await createPlayer();
  outsider = await createPlayer();
});

afterAll(async () => {
  if (database) {
    try {
      if (createdUsers.size) {
        await database.query('delete from auth.users where id = any($1::uuid[])', [
          [...createdUsers],
        ]);
      }
    } finally {
      await database.end();
    }
  }
});

describe('Duel entre amis via Auth et PostgREST', () => {
  it('protège les invitations et accepte un seul adversaire concurrent', async () => {
    await denied(makeClient().rpc('duel_offer'));
    const offer = await unwrap(creator.api.rpc('duel_offer'));
    expect(offer.categories).toHaveLength(3);
    expect(new Set(offer.categories.map(({ slug }) => slug)).size).toBe(3);
    const creationArgs = {
      p_offer_id: offer.id,
      p_category_a: offer.categories[0].slug,
      p_special_format: 'estimate',
    };
    await denied(friend.api.rpc('create_duel', creationArgs), 'OFFER_UNAVAILABLE');
    await denied(
      creator.api.rpc('create_duel', { ...creationArgs, p_category_a: 'categorie-inconnue' }),
      'INVALID_CATEGORY',
    );
    const duel = await unwrap(creator.api.rpc('create_duel', creationArgs));
    await denied(creator.api.rpc('create_duel', creationArgs), 'OFFER_UNAVAILABLE');
    expect(/^[a-f0-9]{64}$/.test(duel.inviteToken)).toBe(true);
    expect(duel.invitePath === `/duels/invitation#token=${duel.inviteToken}`).toBe(true);

    const { rows: privateDuel } = await database.query(
      'select invite_digest from public.duels where id = $1',
      [duel.id],
    );
    expect(privateDuel[0].invite_digest).toEqual(
      createHash('sha256').update(duel.inviteToken).digest(),
    );
    const hidden = await creator.api.from('duels').select('invite_digest').eq('id', duel.id);
    expect(hidden.data ?? []).toEqual([]);

    const created = await unwrap(getDuel(creator, duel.id));
    expect(created).toMatchObject({ status: 'created', me: { role: 'creator' }, opponent: null });
    expect(created).not.toHaveProperty('inviteToken');
    expect(Date.parse(created.inviteExpiresAt) - Date.parse(created.createdAt)).toBe(7 * 86400000);
    await denied(getDuel(outsider, duel.id), 'DUEL_NOT_FOUND');
    await denied(accept(creator, duel.inviteToken), 'ACCEPT_SELF');
    await denied(accept(friend, '0'.repeat(64)), 'INVITATION_UNAVAILABLE');

    const contenders = [friend, outsider];
    const accepted = await Promise.all(
      contenders.map((player) => accept(player, duel.inviteToken)),
    );
    const winnerIndex = accepted.findIndex(({ error }) => !error);
    expect(winnerIndex).toBeGreaterThanOrEqual(0);
    expect(accepted[winnerIndex].data).toEqual({ id: duel.id });
    expect(accepted[1 - winnerIndex].error?.message).toBe('INVITATION_UNAVAILABLE');
    const winner = contenders[winnerIndex];
    const rejected = contenders[1 - winnerIndex];
    await denied(accept(winner, duel.inviteToken), 'INVITATION_UNAVAILABLE');
    await denied(getDuel(rejected, duel.id), 'DUEL_NOT_FOUND');

    const opponentState = await unwrap(getDuel(winner, duel.id));
    expect(opponentState).toMatchObject({
      status: 'in_progress',
      me: { role: 'opponent' },
      result: null,
    });
    expect(Date.parse(opponentState.playExpiresAt) - Date.parse(opponentState.acceptedAt)).toBe(
      72 * 3600000,
    );
    expect(await unwrap(rejected.api.rpc('list_duels'))).not.toContainEqual(
      expect.objectContaining({ id: duel.id }),
    );
  });

  it('joue les cinq mêmes manches et compare le Juste Prix et la finale', async () => {
    const duel = await createDuel(creator);
    const questions = await readQuestions(duel.id);
    expect(questions).toHaveLength(15);
    expect(new Set(questions.map((question) => question.question_id)).size).toBe(15);
    expect(questions.filter((question) => question.round_number === 4)).toEqual([
      expect.objectContaining({ difficulty: 'hard' }),
      expect.objectContaining({ difficulty: 'hard' }),
      expect.objectContaining({ difficulty: 'hard' }),
    ]);

    const state = await unwrap(getDuel(creator, duel.id));
    expect(state.question).toBeNull();
    expect(state.feedback).toBeNull();
    expect(state.rounds).toEqual([
      expect.objectContaining({ number: 1, format: 'mcq', category: duel.category }),
      expect.objectContaining({ number: 2, format: 'mcq' }),
      expect.objectContaining({ number: 3, format: 'estimate', questionCount: 3 }),
      expect.objectContaining({ number: 4, format: 'mcq' }),
      expect.objectContaining({ number: 5, format: 'mcq', multiplier: 2 }),
    ]);
    expect(state.rounds[1].category).not.toBe(duel.category);
    await denied(startRound(creator, duel.id, 1, 2), 'INVALID_POSITION');
    await denied(startRound(creator, duel.id, 2, 1), 'INVALID_POSITION');
    await denied(startRound(outsider, duel.id, 1, 1), 'DUEL_NOT_FOUND');
    await denied(submitRound(creator, duel.id, 1, 1, 0), 'QUESTION_NOT_OPEN');
    const { data: corrections } = await creator.api
      .from('duel_questions')
      .select('position, correct_option, correct_value, correct_boolean')
      .eq('duel_id', duel.id);
    expect(corrections ?? []).toEqual([]);
    const { data: updated } = await creator.api
      .from('duel_runs')
      .update({ score: 1499 })
      .eq('duel_id', duel.id)
      .eq('player_id', creator.id)
      .select('score');
    expect(updated ?? []).toEqual([]);
    expect((await unwrap(getDuel(creator, duel.id))).me.score).toBe(0);

    const first = questions[0];
    const opened = await unwrap(startRound(creator, duel.id, 1, 1));
    inspectProjection(opened, first);
    const reopened = await unwrap(startRound(creator, duel.id, 1, 1));
    expect(reopened.question).toEqual(opened.question);
    const [left, right] = await Promise.all([
      unwrap(submitRound(creator, duel.id, 1, 1, correctAnswer(first))),
      unwrap(submitRound(creator, duel.id, 1, 1, correctAnswer(first))),
    ]);
    expect(right.feedback).toEqual(left.feedback);
    expect(right.me.score).toBe(left.me.score);
    expect(left.feedback.points).toBeGreaterThanOrEqual(100);
    const repeated = await unwrap(submitRound(creator, duel.id, 1, 1, zeroAnswer(first)));
    expect(repeated.feedback).toEqual(left.feedback);
    const counts = await database.query(
      'select count(*)::int as quantity from public.duel_answers where duel_id = $1 and player_id = $2',
      [duel.id, creator.id],
    );
    expect(counts.rows[0].quantity).toBe(1);

    const estimates = [100, 50, 0];
    const finishedCreator = await play(
      creator,
      duel,
      questions.slice(1),
      (question) => {
        if (question.format !== 'estimate') return correctAnswer(question);
        return correctAnswer(question) + (Number(question.tolerance) * (question.position - 1)) / 2;
      },
      (played, question) => {
        if (question.format === 'estimate') {
          expect(played.feedback.points).toBe(estimates[question.position - 1]);
        }
        if (question.round_number === 5) {
          expect(played.feedback.points).toBeGreaterThanOrEqual(200);
          expect(played.feedback.points).toBeLessThanOrEqual(300);
        }
      },
    );
    expect(finishedCreator.status).toBe('waiting');
    expect(finishedCreator.result).toBeNull();
    expect(finishedCreator.me.completedAt).toBeTruthy();

    await unwrap(accept(friend, duel.inviteToken));
    const accepted = await unwrap(getDuel(friend, duel.id));
    expect(accepted.question).toBeNull();
    expect(accepted.feedback).toBeNull();
    expect(accepted.result).toBeNull();
    expect(accepted.opponent).not.toHaveProperty('score');

    const finishedFriend = await play(friend, duel, questions, zeroAnswer);
    expect(finishedFriend.status).toBe('completed');
    expect(finishedFriend.result).toMatchObject({
      outcome: 'loss',
      reason: 'score',
      winner: 'creator',
      meScore: 0,
      opponentScore: finishedCreator.me.score,
    });
    const finalCreator = await unwrap(getDuel(creator, duel.id));
    expect(finalCreator.result).toMatchObject({
      outcome: 'win',
      reason: 'score',
      winner: 'creator',
      meScore: finishedCreator.me.score,
      opponentScore: 0,
    });
    expect(finalCreator.result.rounds[2]).toMatchObject({ number: 3, meScore: 150 });
    expect(finalCreator.result.rounds[4].meScore).toBeGreaterThanOrEqual(600);
    expect(finalCreator.result.rounds[4].meScore).toBeLessThanOrEqual(900);
    expect(finalCreator.result.rounds.reduce((sum, round) => sum + round.meScore, 0)).toBe(
      finalCreator.result.meScore,
    );
    const history = await unwrap(creator.api.rpc('list_duels'));
    expect(history).toContainEqual(
      expect.objectContaining({
        id: duel.id,
        status: 'completed',
        question: null,
        feedback: null,
        result: expect.objectContaining({ outcome: 'win' }),
      }),
    );
  });

  it('refuse les réponses QCM invalides et compte une réponse tardive à zéro', async () => {
    const duel = await createDuel(creator);
    const [first, second] = await readQuestions(duel.id);
    const opened = await unwrap(startRound(creator, duel.id, 1, 1));
    expect(Date.parse(opened.question.deadlineAt) - Date.parse(opened.question.openedAt)).toBe(
      15000,
    );

    for (const invalid of ['2', 1.5, 4]) {
      await denied(submitRound(creator, duel.id, 1, 1, invalid), 'INVALID_ANSWER');
    }
    await denied(submitRound(creator, duel.id, 1, 1, null), 'QUESTION_STILL_OPEN');
    expect(await unwrap(getDuel(creator, duel.id))).toMatchObject({
      me: { round: 1, position: 1, score: 0 },
      question: opened.question,
      feedback: null,
    });

    const { rowCount } = await database.query(
      `update public.duel_runs
          set question_opened_at = statement_timestamp() - interval '16 seconds',
              round_opened_at = statement_timestamp() - interval '16 seconds'
        where duel_id = $1 and player_id = $2`,
      [duel.id, creator.id],
    );
    expect(rowCount).toBe(1);

    const late = await unwrap(submitRound(creator, duel.id, 1, 1, correctAnswer(first)));
    expect(late).toMatchObject({
      me: { round: 1, position: 2, score: 0, correctCount: 0 },
      question: null,
      feedback: {
        round: 1,
        position: 1,
        correctAnswer: correctAnswer(first),
        correct: false,
        timedOut: true,
        points: 0,
        selectedAnswer: null,
      },
    });
    const { rows } = await database.query(
      'select elapsed_ms from public.duel_answers where duel_id = $1 and player_id = $2',
      [duel.id, creator.id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].elapsed_ms).toBeGreaterThan(15200);
    inspectProjection(await unwrap(startRound(creator, duel.id, 1, 2)), second);
  });

  it('compte la rafale sur une fenêtre globale et applique le plancher à la manche', async () => {
    const duel = await createDuel(creator, 'rapid');
    const questions = await readQuestions(duel.id);
    const beforeSpecial = questions.filter((question) => question.round_number < 3);
    const rapid = questions.filter((question) => question.round_number === 3);
    expect(rapid).toHaveLength(15);
    const baseline = await play(creator, duel, beforeSpecial, zeroAnswer);
    let deadline;
    const afterRapid = await play(
      creator,
      duel,
      rapid,
      (question) => (question.position <= 3 ? zeroAnswer(question) : correctAnswer(question)),
      (played, question, opened) => {
        deadline ??= opened.deadlineAt;
        expect(opened.deadlineAt).toBe(deadline);
        if (question.position === 1) {
          expect(Date.parse(opened.deadlineAt) - Date.parse(opened.openedAt)).toBe(30000);
        }
        if (question.position === 4) {
          expect(played.me.score).toBe(baseline.me.score);
        }
      },
    );
    expect(afterRapid.me).toMatchObject({ round: 4, position: 1, score: 210 });

    await unwrap(accept(friend, duel.inviteToken));
    await play(friend, duel, beforeSpecial, zeroAnswer);
    await unwrap(startRound(friend, duel.id, 3, 1));
    await database.query(
      `update public.duel_runs
          set round_opened_at = clock_timestamp() - interval '31 seconds'
        where duel_id = $1 and player_id = $2`,
      [duel.id, friend.id],
    );
    const expired = await unwrap(getDuel(friend, duel.id));
    expect(expired.me).toMatchObject({ round: 4, position: 1, score: 0 });
    await unwrap(startRound(friend, duel.id, 4, 1));
  });

  it('enregistre une égalité quand les deux scores sont identiques', async () => {
    const duel = await createDuel(creator);
    const questions = await readQuestions(duel.id);
    await play(creator, duel, questions, zeroAnswer);
    await unwrap(accept(friend, duel.inviteToken));
    const tied = await play(friend, duel, questions, zeroAnswer);
    expect(tied.result).toMatchObject({
      outcome: 'tie',
      reason: 'score',
      winner: null,
      meScore: 0,
      opponentScore: 0,
    });
    expect((await unwrap(getDuel(creator, duel.id))).result.outcome).toBe('tie');
  });

  it('expire après sept jours sans acceptation', async () => {
    const duel = await createDuel(creator);
    await database.query(
      `update public.duels
          set created_at = created_at - interval '8 days',
              invite_expires_at = invite_expires_at - interval '8 days'
        where id = $1 and creator_id = $2`,
      [duel.id, creator.id],
    );
    await denied(accept(friend, duel.inviteToken), 'INVITATION_UNAVAILABLE');
    const state = await unwrap(getDuel(creator, duel.id));
    expect(state).toMatchObject({
      status: 'expired',
      question: null,
      feedback: null,
      result: null,
    });
    await denied(startRound(creator, duel.id, 1, 1), 'DUEL_CLOSED');
    await denied(submitRound(creator, duel.id, 1, 1, 0), 'DUEL_CLOSED');
    const { rows } = await database.query(
      'select count(*)::int as quantity from public.duel_answers where duel_id = $1',
      [duel.id],
    );
    expect(rows[0].quantity).toBe(0);
  });

  it('prononce le forfait après 72 heures sans modifier les réponses', async () => {
    const duel = await createDuel(creator);
    const questions = await readQuestions(duel.id);
    await play(creator, duel, questions, zeroAnswer);
    await unwrap(accept(friend, duel.inviteToken));
    await unwrap(startRound(friend, duel.id, 1, 1));
    await expirePlayWindow(duel);

    const opponent = await unwrap(getDuel(friend, duel.id));
    expect(opponent).toMatchObject({
      status: 'forfeit',
      question: null,
      feedback: null,
      result: { outcome: 'loss', reason: 'forfeit', winner: 'creator' },
    });
    const owner = await unwrap(getDuel(creator, duel.id));
    expect(owner).toMatchObject({
      status: 'forfeit',
      result: { outcome: 'win', reason: 'forfeit', winner: 'creator' },
    });
    await denied(startRound(friend, duel.id, 1, 1), 'DUEL_CLOSED');
    await denied(submitRound(friend, duel.id, 1, 1, 0), 'DUEL_CLOSED');
    const { rows } = await database.query(
      'select count(*)::int as quantity from public.duel_answers where duel_id = $1 and player_id = $2',
      [duel.id, friend.id],
    );
    expect(rows[0].quantity).toBe(0);
  });

  it('ne désigne aucun gagnant si les deux joueurs sont inactifs à l’échéance', async () => {
    const duel = await createDuel(creator);
    await unwrap(accept(friend, duel.inviteToken));
    await expirePlayWindow(duel);

    for (const player of [creator, friend]) {
      const state = await unwrap(getDuel(player, duel.id));
      expect(state).toMatchObject({
        status: 'expired',
        question: null,
        feedback: null,
        result: null,
      });
      await denied(startRound(player, duel.id, 1, 1), 'DUEL_CLOSED');
    }
  });
});
