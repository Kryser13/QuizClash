import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let db;

beforeAll(async () => {
  db = await PGlite.create();
  const migration = new URL(
    '../../supabase/migrations/20261207000100_quiz_scoring.sql',
    import.meta.url,
  );
  await db.exec(await readFile(migration, 'utf8'));
});

afterAll(async () => {
  await db?.close();
});

async function score(sql, parameters) {
  const result = await db.query(sql, parameters);
  return Number(result.rows[0].points);
}

describe('Barèmes exécutés dans PostgreSQL', () => {
  it.each([
    [true, 0, 1, 150],
    [true, 7500, 1, 125],
    [true, 15000, 1, 100],
    [true, 15001, 1, 0],
    [true, -1, 1, 0],
    [false, 0, 1, 0],
    [true, 0, 2, 300],
  ])(
    'QCM — correct %s, %i ms, multiplicateur %i',
    async (correct, elapsed, multiplier, expected) => {
      expect(
        await score('select quiz_private.score_mcq($1, $2, $3) as points', [
          correct,
          elapsed,
          multiplier,
        ]),
      ).toBe(expected);
    },
  );

  it.each([
    [100, 100, 20, 100],
    [90, 100, 20, 50],
    [120, 100, 20, 0],
    [75, 100, 20, 0],
    [null, 100, 20, 0],
    ['NaN', 100, 20, 0],
    [100, 100, 0, 0],
  ])(
    'Juste Prix — réponse %s, cible %i, tolérance %i',
    async (answer, value, tolerance, expected) => {
      expect(
        await score('select quiz_private.score_estimate($1, $2, $3) as points', [
          answer,
          value,
          tolerance,
        ]),
      ).toBe(expected);
    },
  );

  it.each([
    [15, 0, 300],
    [9, 6, 120],
    [1, 3, 0],
    [0, 0, 0],
  ])('Vrai/Faux — %i justes, %i fausses', async (correct, wrong, expected) => {
    expect(await score('select quiz_private.score_rapid($1, $2) as points', [correct, wrong])).toBe(
      expected,
    );
  });
});
