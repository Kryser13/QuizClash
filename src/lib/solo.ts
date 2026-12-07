import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const environment = z
  .object({
    VITE_SUPABASE_URL: z
      .string()
      .url()
      .regex(/^https?:\/\//i),
    VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  })
  .safeParse({
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  });

const supabase = environment.success
  ? createClient(environment.data.VITE_SUPABASE_URL, environment.data.VITE_SUPABASE_PUBLISHABLE_KEY)
  : null;

let pendingSession: Promise<void> | null = null;

async function ensureSession() {
  if (!supabase) {
    throw new Error('Le service de jeu doit être configuré avant de lancer une partie.');
  }
  if (!pendingSession) {
    pendingSession = (async () => {
      const current = await supabase.auth.getSession();
      if (current.error) throw current.error;
      if (current.data.session) return;

      const guest = await supabase.auth.signInAnonymously();
      if (guest.error || !guest.data.session) {
        throw new Error('La connexion anonyme a échoué. Réessaie dans un instant.');
      }
    })();
  }
  try {
    await pendingSession;
    return supabase;
  } finally {
    pendingSession = null;
  }
}

const optionsSchema = z.array(z.string()).length(4);
const timestampSchema = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const difficultySchema = z.enum(['easy', 'medium', 'hard']);
const positionSchema = z.number().int().min(1).max(10);
const optionSchema = z.number().int().min(0).max(3);

const categorySchema = z.object({
  slug: z.string(),
  label: z.string(),
  available: z.boolean(),
});

const questionSchema = z.object({
  position: positionSchema,
  prompt: z.string(),
  options: optionsSchema,
  difficulty: difficultySchema,
  openedAt: timestampSchema,
  deadlineAt: timestampSchema,
});

const feedbackSchema = z.object({
  position: positionSchema,
  prompt: z.string(),
  options: optionsSchema,
  selectedOption: optionSchema.nullable(),
  correctOption: optionSchema,
  points: z.number().int().nonnegative(),
  explanation: z.string(),
  sourceUrl: z
    .string()
    .url()
    .regex(/^https?:\/\//i),
  timedOut: z.boolean(),
});

const runSchema = z.object({
  id: z.string().uuid(),
  category: z.string(),
  status: z.enum(['active', 'completed']),
  score: z.number().int().nonnegative(),
  position: z.number().int().min(1).max(11),
  question: questionSchema.nullable(),
  feedback: feedbackSchema.nullable(),
  record: z.number().int().nonnegative(),
  correctCount: z.number().int().min(0).max(10),
  startedAt: timestampSchema,
  completedAt: timestampSchema.nullable(),
  serverNow: timestampSchema,
});

export type SoloCategory = z.infer<typeof categorySchema>;
const timedRunSchema = runSchema.transform((run) => ({ ...run, receivedAt: performance.now() }));

export type SoloRunState = z.infer<typeof timedRunSchema>;
type SoloRpc =
  'solo_categories' | 'solo_start' | 'solo_state' | 'solo_open' | 'solo_answer' | 'solo_history';

const errorMessages: Record<string, string> = {
  AUTH_REQUIRED: 'Ta session a expiré. Actualise la page puis réessaie.',
  RUN_NOT_FOUND: 'Cette partie est introuvable ou appartient à une autre session.',
  INVALID_POSITION: 'La partie a avancé. Recharge l’état de la partie.',
  INVALID_OPTION: 'Cette réponse est invalide.',
  QUESTION_NOT_OPEN: 'Cette question doit d’abord être ouverte.',
  QUESTION_STILL_OPEN: 'Le délai est encore en cours. Réessaie dans un instant.',
  CATEGORY_UNAVAILABLE: 'Cette catégorie ne contient pas encore assez de questions.',
  START_LIMIT: 'Tu as lancé trop de parties. Réessaie dans un moment.',
};

async function rpc<S extends z.ZodType>(
  name: SoloRpc,
  schema: S,
  params?: Record<string, string | number | null>,
): Promise<z.infer<S>> {
  const client = await ensureSession();
  const { data, error } = await client.rpc(name, params);
  if (error) {
    throw new Error(
      errorMessages[error.message] ?? 'Le service de jeu ne répond pas. Réessaie dans un instant.',
    );
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success)
    throw new Error('La réponse du serveur est incomplète. Réessaie dans un instant.');
  return parsed.data;
}

export const soloApi = {
  categories: () => rpc('solo_categories', z.array(categorySchema)),
  history: () => rpc('solo_history', z.array(runSchema)),
  start: (category: string) => rpc('solo_start', timedRunSchema, { p_category: category }),
  state: (id: string) => rpc('solo_state', timedRunSchema, { p_run_id: id }),
  open: (id: string, position: number) =>
    rpc('solo_open', timedRunSchema, {
      p_run_id: id,
      p_position: position,
    }),
  answer: (id: string, position: number, option: number | null) =>
    rpc('solo_answer', timedRunSchema, {
      p_run_id: id,
      p_position: position,
      p_option: option,
    }),
};
