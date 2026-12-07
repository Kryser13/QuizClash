import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parse } from 'csv-parse/sync';
import pg from 'pg';
import { z } from 'zod';

const categories = [
  'histoire',
  'geographie',
  'sciences',
  'sport',
  'cinema-series',
  'musique',
  'nature',
  'jeux-video',
  'gastronomie',
  'culture-generale',
];
const optionColumns = ['option_0', 'option_1', 'option_2', 'option_3'];
const csvColumns = [
  'id',
  'category',
  'difficulty',
  'format',
  'prompt',
  ...optionColumns,
  'correct_option',
  'correct_value',
  'tolerance',
  'correct_boolean',
  'explanation',
  'source_url',
  'editorial_status',
];

const requiredText = z.string().trim().min(1);
const httpsUrl = requiredText.refine((value) => {
  if (!/^https:\/\/\S+$/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}, 'URL HTTPS publique requise');

const optionalDecimal = z
  .string()
  .regex(/^(?:[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)?$/, 'Nombre décimal requis')
  .refine((value) => Number.isFinite(Number(value)), 'Nombre fini requis')
  .transform((value) => value || null);

const csvRow = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,99}$/, 'Identifiant stable requis'),
    category: z.enum(categories),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    format: z.enum(['mcq', 'estimate', 'rapid']),
    prompt: requiredText.max(500),
    option_0: z.string(),
    option_1: z.string(),
    option_2: z.string(),
    option_3: z.string(),
    correct_option: z
      .enum(['', '0', '1', '2', '3'])
      .transform((value) => (value === '' ? null : Number(value))),
    correct_value: optionalDecimal,
    tolerance: optionalDecimal,
    correct_boolean: z
      .enum(['', 'true', 'false'])
      .transform((value) => (value === '' ? null : value === 'true')),
    explanation: requiredText.max(1500),
    source_url: httpsUrl,
    editorial_status: z
      .enum(
        ['', 'draft', 'review'],
        'Statut draft ou review requis. La publication se fait après la revue.',
      )
      .transform((value) => value || 'draft'),
  })
  .superRefine((row, context) => {
    const options = optionColumns.map((column) => row[column]);
    const distinctOptions = new Set(options.map(normalizePrompt));
    const hasOptions = options.some(Boolean);
    const hasNumericCorrection = row.correct_value !== null || row.tolerance !== null;
    const issue = (column, message) =>
      context.addIssue({ code: 'custom', path: [column], message });

    if (row.format === 'mcq') {
      if (
        distinctOptions.size !== 4 ||
        distinctOptions.has('') ||
        options.some((option) => !option)
      ) {
        issue('option_0', 'Quatre options distinctes sont requises');
      }
      if (row.correct_option === null) issue('correct_option', 'Index de réponse requis');
    } else if (hasOptions || row.correct_option !== null) {
      issue('option_0', 'Les options et leur index sont réservés au format mcq');
    }

    if (row.format === 'estimate') {
      if (row.correct_value === null || !(Number(row.tolerance) > 0)) {
        issue('tolerance', 'Une valeur et une tolérance strictement positive sont requises');
      }
    } else if (hasNumericCorrection) {
      issue('correct_value', 'La correction numérique est réservée au format estimate');
    }

    if ((row.format === 'rapid') !== (row.correct_boolean !== null)) {
      issue(
        'correct_boolean',
        'La correction booléenne est requise uniquement pour le format rapid',
      );
    }
  });

class ImportError extends Error {}

const fieldsComparedSeparately = new Set(['editorial_status', 'correct_value', 'tolerance']);

function normalizePrompt(value) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{Mark}+/gu, '')
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
    .trim();
}

export function parseQuestionsCsv(input) {
  let rows;
  try {
    rows = parse(input, {
      bom: true,
      columns(header) {
        const names = header.map((name) => name.trim());
        if (
          names.length !== csvColumns.length ||
          !csvColumns.every((name) => names.includes(name))
        ) {
          throw new ImportError(`Colonnes CSV requises (${csvColumns.join(', ')}).`);
        }
        return names;
      },
      info: true,
      skip_empty_lines: true,
      trim: true,
    });
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new ImportError(
      `CSV illisible à la ligne ${error.lines ?? '?'} (${error.code ?? 'format incorrect'}).`,
    );
  }

  if (rows.length === 0) throw new ImportError('Le CSV ne contient aucune question.');

  const ids = new Set();
  const prompts = new Set();
  return rows.map(({ record, info }) => {
    const fields = Object.fromEntries(
      Object.entries(record).map(([field, value]) => [field, value.trim()]),
    );
    const parsed = csvRow.safeParse(fields);
    if (!parsed.success) {
      const problems = parsed.error.issues.map(
        ({ path, message }) => `${path.join('.')} (${message})`,
      );
      throw new ImportError(`Ligne ${info.lines} — ${problems.join(', ')}`);
    }

    const { option_0, option_1, option_2, option_3, ...question } = parsed.data;
    const prompt = normalizePrompt(question.prompt);
    if (!prompt) throw new ImportError(`Ligne ${info.lines} — énoncé vide après normalisation.`);
    if (ids.has(question.id) || prompts.has(prompt)) {
      throw new ImportError(`Ligne ${info.lines} — identifiant ou énoncé en double.`);
    }
    ids.add(question.id);
    prompts.add(prompt);
    return {
      ...question,
      options: question.format === 'mcq' ? [option_0, option_1, option_2, option_3] : null,
    };
  });
}

export async function insertQuestions(client, questions) {
  await client.query('begin');
  try {
    await client.query("select pg_advisory_xact_lock(hashtext('quizclash.question.import'))");
    // Let PostgreSQL compare precise decimal corrections, without rounding to JS numbers.
    const { rows } = await client.query(
      `select to_jsonb(q) as item,
          (q.correct_value is not distinct from input.correct_value
            and q.tolerance is not distinct from input.tolerance) as same_correction
        from public.questions as q
        left join jsonb_to_recordset($1::jsonb) as input(id text, correct_value numeric, tolerance numeric)
          on q.id = input.id`,
      [JSON.stringify(questions)],
    );
    const byId = new Map(rows.map((entry) => [entry.item.id, entry]));
    const byPrompt = new Map(rows.map(({ item }) => [normalizePrompt(item.prompt), item]));

    const newQuestions = questions.filter((question) => {
      const existing = byId.get(question.id);
      const duplicate = byPrompt.get(normalizePrompt(question.prompt));
      if (duplicate && duplicate.id !== question.id) {
        throw new ImportError(`Énoncé déjà enregistré sous l’identifiant ${duplicate.id}.`);
      }
      if (!existing) return true;

      // A repeated import preserves editorial decisions made after the first import.
      const sameContent = Object.entries(question).every(
        ([field, value]) =>
          fieldsComparedSeparately.has(field) ||
          JSON.stringify(value) === JSON.stringify(existing.item[field]),
      );
      if (!existing.same_correction || !sameContent) {
        throw new ImportError(
          `L’identifiant ${question.id} correspond déjà à un contenu différent.`,
        );
      }
      return false;
    });

    if (newQuestions.length > 0) {
      await client.query(
        `insert into public.questions (
          id, category, difficulty, format, prompt, options, correct_option, correct_value,
          tolerance, correct_boolean, explanation, source_url, editorial_status
        )
        select id, category, difficulty, format, prompt, options, correct_option, correct_value,
          tolerance, correct_boolean, explanation, source_url, editorial_status
        from jsonb_to_recordset($1::jsonb) as records(
          id text, category text, difficulty text, format text, prompt text, options text[],
          correct_option integer, correct_value numeric, tolerance numeric, correct_boolean boolean,
          explanation text, source_url text, editorial_status text
        )`,
        [JSON.stringify(newQuestions)],
      );
    }
    await client.query('commit');
    return newQuestions.length;
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

async function main(args) {
  const [file, option] = args;
  if (!file || file.startsWith('--') || args.length > 2 || (option && option !== '--apply')) {
    throw new ImportError('Exécutez npm run questions:import -- chemin/questions.csv [--apply].');
  }
  const questions = parseQuestionsCsv(await readFile(file, 'utf8'));
  if (!option) {
    console.log(
      `${questions.length} question(s) validée(s) syntaxiquement. Utilisez --apply pour l’import.`,
    );
    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new ImportError('DATABASE_URL doit désigner la base PostgreSQL avec un accès éditorial.');
  }
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10_000,
  });
  try {
    await client.connect();
    const added = await insertQuestions(client, questions);
    console.log(`${added} question(s) importée(s), ${questions.length - added} déjà présente(s).`);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    const reason =
      error instanceof ImportError
        ? error.message
        : `Import impossible (${error.code ?? 'erreur interne'}).`;
    console.error(reason);
    process.exitCode = 1;
  });
}
