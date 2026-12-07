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

const createdUsers = new Set();
let database;
let player;
let outsider;
let playerId;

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

async function readQuestion(runId, position) {
  const { rows } = await database.query(
    `select question_id, correct_option, prompt, options
       from public.run_questions
      where run_id = $1 and position = $2`,
    [runId, position],
  );
  expect(rows).toHaveLength(1);
  return rows[0];
}

function runArgs(runId, position) {
  return { p_run_id: runId, p_position: position };
}

async function denied(request, reason) {
  const { data, error } = await request;
  expect(error).toBeTruthy();
  if (reason) {
    expect(error.message).toBe(reason);
  }
  expect(data).toBeNull();
}

beforeAll(async () => {
  const connectionString = requireLoopbackUrl('DATABASE_URL', ['postgres:', 'postgresql:']);
  requireLoopbackUrl('SUPABASE_URL', ['http:', 'https:']);
  database = new Client({ connectionString, connectionTimeoutMillis: 5000 });
  await database.connect();
}, 10000);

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

describe('Solo via Auth et PostgREST', () => {
  beforeAll(async () => {
    ({ api: player, id: playerId } = await createPlayer());
    ({ api: outsider } = await createPlayer());
  }, 15000);

  it('protège les réponses, le score, les parties et les questions suivantes', async () => {
    const anonymousWithoutSession = makeClient();
    await denied(anonymousWithoutSession.rpc('solo_start', { p_category: 'sciences' }));

    const categories = await unwrap(player.rpc('solo_categories'));
    expect(categories).toContainEqual(
      expect.objectContaining({ slug: 'sciences', available: true }),
    );

    const run = await unwrap(player.rpc('solo_start', { p_category: 'sciences' }));
    expect(run).toMatchObject({
      category: 'sciences',
      status: 'active',
      score: 0,
      position: 1,
      question: null,
      feedback: null,
    });

    await denied(outsider.rpc('solo_state', { p_run_id: run.id }), 'RUN_NOT_FOUND');
    await denied(outsider.rpc('solo_open', runArgs(run.id, 1)), 'RUN_NOT_FOUND');
    await denied(
      outsider.rpc('solo_answer', { ...runArgs(run.id, 1), p_option: 0 }),
      'RUN_NOT_FOUND',
    );
    expect(await unwrap(outsider.rpc('solo_history'))).toEqual([]);
    await denied(player.rpc('solo_open', runArgs(run.id, 2)), 'INVALID_POSITION');
    await denied(
      player.rpc('solo_answer', { ...runArgs(run.id, 1), p_option: 0 }),
      'QUESTION_NOT_OPEN',
    );

    for (const [table, columns] of [
      ['questions', 'id, correct_option'],
      ['run_questions', 'position, correct_option'],
    ]) {
      const { data } = await player.from(table).select(columns).limit(1);
      expect(data ?? []).toEqual([]);
    }

    const { data: updated } = await player
      .from('runs')
      .update({ score: 1499 })
      .eq('id', run.id)
      .select('score');
    expect(updated ?? []).toEqual([]);
    expect(await unwrap(player.rpc('solo_state', { p_run_id: run.id }))).toMatchObject({
      score: 0,
      position: 1,
      question: null,
      feedback: null,
    });
  });

  it('conserve le même chronomètre et un seul score après des soumissions concurrentes', async () => {
    const { api } = await createPlayer();
    const run = await unwrap(api.rpc('solo_start', { p_category: 'sciences' }));
    const first = await unwrap(api.rpc('solo_open', runArgs(run.id, 1)));
    const resumed = await unwrap(api.rpc('solo_start', { p_category: 'sciences' }));
    const reopened = await unwrap(api.rpc('solo_open', runArgs(run.id, 1)));

    expect(first.question).toMatchObject({ position: 1, difficulty: 'easy' });
    expect(first.question.options).toHaveLength(4);
    expect(first.question).not.toHaveProperty('correctOption');
    expect(first.question).not.toHaveProperty('explanation');
    expect(resumed.id).toBe(run.id);
    expect(resumed.question).toEqual(first.question);
    expect(reopened.question).toEqual(first.question);
    expect(Date.parse(first.question.deadlineAt) - Date.parse(first.question.openedAt)).toBe(15000);
    await denied(api.rpc('solo_open', runArgs(run.id, 2)), 'INVALID_POSITION');
    await denied(api.rpc('solo_answer', { ...runArgs(run.id, 1), p_option: 4 }), 'INVALID_OPTION');
    await denied(
      api.rpc('solo_answer', { ...runArgs(run.id, 1), p_option: null }),
      'QUESTION_STILL_OPEN',
    );

    const { correct_option: option } = await readQuestion(run.id, 1);
    const submission = { ...runArgs(run.id, 1), p_option: option };
    const [left, right] = await Promise.all([
      unwrap(api.rpc('solo_answer', submission)),
      unwrap(api.rpc('solo_answer', submission)),
    ]);
    expect(left.feedback).toMatchObject({
      position: 1,
      selectedOption: option,
      correctOption: option,
      timedOut: false,
    });
    expect(left.feedback.points).toBeGreaterThanOrEqual(100);
    expect(left.feedback.points).toBeLessThanOrEqual(150);
    expect(right.feedback).toEqual(left.feedback);
    expect(right.score).toBe(left.score);
    expect(left.score).toBe(left.feedback.points);
    expect(left.correctCount).toBe(1);
    expect(left.position).toBe(2);

    const conflicting = await unwrap(
      api.rpc('solo_answer', { ...submission, p_option: (option + 1) % 4 }),
    );
    expect(conflicting.feedback).toEqual(left.feedback);
    expect(conflicting.score).toBe(left.score);

    const { rows } = await database.query(
      'select position, selected_option, points from public.run_questions where run_id = $1 and answered_at is not null',
      [run.id],
    );
    expect(rows).toEqual([{ position: 1, selected_option: option, points: left.score }]);
  });

  it('sert la réserve sans inclure les questions repassées en brouillon dans le pool', async () => {
    const run = await unwrap(player.rpc('solo_start', { p_category: 'geographie' }));
    const snapshot = await readQuestion(run.id, 1);
    await database.query('begin');
    try {
      const { rowCount } = await database.query(
        'update public.questions set prompt = $1 where id = $2',
        ['Modification provisoire depuis un test d’intégration', snapshot.question_id],
      );
      expect(rowCount).toBe(1);
      await database.query(
        "update public.questions set editorial_status = 'draft' where category = $1",
        ['geographie'],
      );
      await database.query('set local role authenticated');
      await database.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: playerId, role: 'authenticated' }),
      ]);
      const categories = await database.query('select public.solo_categories() as available');
      expect(categories.rows[0].available).toContainEqual(
        expect.objectContaining({ slug: 'geographie', available: false }),
      );
      const { rows } = await database.query('select public.solo_open($1, 1) as run', [run.id]);
      expect(rows[0].run.question.prompt).toBe(snapshot.prompt);
      expect(rows[0].run.question.options).toEqual(snapshot.options);
    } finally {
      await database.query('rollback');
    }
  });

  it('termine les dix questions, sauvegarde le record et refuse les réponses tardives', async () => {
    const run = await unwrap(player.rpc('solo_start', { p_category: 'histoire' }));
    const seenQuestions = new Set();
    const difficulties = [];
    let points = 0;
    let state;

    for (let position = 1; position <= 10; position += 1) {
      const args = runArgs(run.id, position);
      const opened = await unwrap(player.rpc('solo_open', args));
      expect(opened.question.position).toBe(position);
      const question = await readQuestion(run.id, position);
      seenQuestions.add(question.question_id);
      difficulties.push(opened.question.difficulty);

      if (position === 1) {
        await database.query(
          "update public.run_questions set opened_at = clock_timestamp() - interval '16 seconds' where run_id = $1 and position = 1",
          [run.id],
        );
      }

      const option = position === 2 ? (question.correct_option + 1) % 4 : question.correct_option;
      state = await unwrap(player.rpc('solo_answer', { ...args, p_option: option }));
      expect(state.feedback).toMatchObject({
        position,
        correctOption: question.correct_option,
        timedOut: position === 1,
      });
      if (position <= 2) {
        expect(state.feedback.points).toBe(0);
      } else {
        expect(state.feedback.points).toBeGreaterThanOrEqual(100);
      }

      points += state.feedback.points;
      expect(state.score).toBe(points);
    }

    expect(seenQuestions.size).toBe(10);
    expect(difficulties).toEqual([
      'easy',
      'easy',
      'easy',
      'medium',
      'medium',
      'medium',
      'medium',
      'hard',
      'hard',
      'hard',
    ]);
    expect(state).toMatchObject({
      id: run.id,
      status: 'completed',
      position: 11,
      correctCount: 8,
      record: points,
      score: points,
    });

    const history = await unwrap(player.rpc('solo_history'));
    expect(history).toContainEqual(
      expect.objectContaining({
        id: run.id,
        status: 'completed',
        score: points,
        record: points,
      }),
    );
    const replay = await unwrap(player.rpc('solo_start', { p_category: 'histoire' }));
    expect(replay.id).not.toBe(run.id);
    expect(replay).toMatchObject({ position: 1, record: points, score: 0 });
  }, 20000);

  it('supprime en cascade les parties et leurs questions après la suppression Auth', async () => {
    const disposable = await createPlayer();
    const run = await unwrap(disposable.api.rpc('solo_start', { p_category: 'sciences' }));
    await readQuestion(run.id, 1);

    const deleted = await database.query('delete from auth.users where id = $1', [disposable.id]);
    expect(deleted.rowCount).toBe(1);
    createdUsers.delete(disposable.id);

    const { rows } = await database.query(
      `select exists(select 1 from public.players where id = $1) as player,
              exists(select 1 from public.runs where id = $2) as run,
              exists(select 1 from public.run_questions where run_id = $2) as questions`,
      [disposable.id, run.id],
    );
    expect(rows).toEqual([{ player: false, run: false, questions: false }]);
  });
});
