create table public.categories (
  slug text primary key,
  label text not null,
  sort_order smallint not null unique
);

insert into public.categories (slug, label, sort_order) values
  ('histoire', 'Histoire', 1),
  ('geographie', 'Géographie', 2),
  ('sciences', 'Sciences', 3),
  ('sport', 'Sport', 4),
  ('cinema-series', 'Cinéma et séries', 5),
  ('musique', 'Musique', 6),
  ('nature', 'Nature', 7),
  ('jeux-video', 'Jeux vidéo', 8),
  ('gastronomie', 'Gastronomie', 9),
  ('culture-generale', 'Culture générale', 10);

create function quiz_private.valid_mcq_options(p_options text[]) returns boolean
language sql immutable
set search_path = ''
as $$
  select array_ndims(p_options) = 1 and array_lower(p_options, 1) = 1
    and cardinality(p_options) = 4
    and (select count(distinct lower(btrim(choice))) = 4
      and bool_and(btrim(choice) <> '')
      from unnest(p_options) as options(choice))
$$;

create table public.questions (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9_-]{0,99}$'),
  category text not null references public.categories(slug),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  format text not null check (format in ('mcq', 'estimate', 'rapid')),
  prompt text not null check (length(btrim(prompt)) between 1 and 500),
  options text[],
  correct_option integer,
  correct_value numeric,
  tolerance numeric,
  correct_boolean boolean,
  explanation text not null check (length(btrim(explanation)) between 1 and 1500),
  source_url text not null check (source_url ~ '^https?://[^[:space:]]+$'),
  editorial_status text not null default 'draft'
    check (editorial_status in ('draft', 'review', 'validated', 'retired')),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  check (
    (format = 'mcq' and coalesce(quiz_private.valid_mcq_options(options), false)
      and correct_option is not null and correct_option between 0 and 3
      and correct_value is null and tolerance is null and correct_boolean is null)
    or (format = 'estimate' and options is null and correct_option is null
      and correct_value is not null and correct_value::text not in ('NaN', 'Infinity', '-Infinity')
      and tolerance is not null and tolerance > 0
      and tolerance::text not in ('NaN', 'Infinity', '-Infinity') and correct_boolean is null)
    or (format = 'rapid' and options is null and correct_option is null
      and correct_value is null and tolerance is null and correct_boolean is not null)
  )
);

create unique index questions_distinct_prompt
  on public.questions (lower(btrim(regexp_replace(prompt, '[[:space:]]+', ' ', 'g'))));
create index questions_solo_pool on public.questions(category, difficulty)
  where format = 'mcq' and editorial_status = 'validated';

create function quiz_private.touch_question() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end
$$;

create trigger questions_update_time
  before update on public.questions
  for each row execute function quiz_private.touch_question();

create table public.players (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp()
);

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  category text not null references public.categories(slug),
  status text not null default 'active' check (status in ('active', 'completed')),
  position integer not null default 1 check (position between 1 and 11),
  score integer not null default 0 check (score between 0 and 1500),
  correct_count integer not null default 0 check (correct_count between 0 and 10),
  created_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  check (
    (status = 'active' and position <= 10 and completed_at is null)
    or (status = 'completed' and position = 11 and completed_at is not null)
  )
);

create unique index runs_one_active_per_category
  on public.runs(player_id, category) where status = 'active';
create index runs_by_player on public.runs(player_id, created_at desc);
create index runs_record_by_category
  on public.runs(player_id, category, score desc) where status = 'completed';

create table public.run_questions (
  run_id uuid not null references public.runs(id) on delete cascade,
  position integer not null check (position between 1 and 10),
  question_id text references public.questions(id) on delete set null,
  prompt text not null,
  options text[] not null,
  correct_option integer not null check (correct_option between 0 and 3),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  explanation text not null,
  source_url text not null,
  opened_at timestamptz,
  answered_at timestamptz,
  selected_option integer check (selected_option between 0 and 3),
  elapsed_ms integer check (elapsed_ms >= 0),
  points integer check (points between 0 and 150),
  timed_out boolean,
  primary key (run_id, position),
  unique (run_id, question_id),
  check (
    (answered_at is null and selected_option is null and elapsed_ms is null
      and points is null and timed_out is null)
    or (answered_at is not null and opened_at is not null and answered_at >= opened_at
      and elapsed_ms is not null and points is not null
      and timed_out is not null and timed_out = (selected_option is null))
  )
);

create index run_questions_by_source on public.run_questions(question_id);

create table public.seen_questions (
  player_id uuid not null references public.players(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  last_seen_at timestamptz not null,
  primary key (player_id, question_id)
);

create index seen_questions_by_source on public.seen_questions(question_id);

-- Clients use only the authenticated RPCs. These tables deny all client access.
alter table public.categories enable row level security;
alter table public.questions enable row level security;
alter table public.players enable row level security;
alter table public.runs enable row level security;
alter table public.run_questions enable row level security;
alter table public.seen_questions enable row level security;

revoke all on table public.categories, public.questions, public.players,
  public.runs, public.run_questions, public.seen_questions from public, anon, authenticated;

grant select on table public.categories to service_role;
grant select, insert, update on table public.questions to service_role;
grant usage on schema quiz_private to service_role;
grant execute on function quiz_private.valid_mcq_options(text[]) to service_role;

revoke all on function quiz_private.valid_mcq_options(text[]) from public;
revoke all on function quiz_private.touch_question() from public;

create function quiz_private.require_player() returns uuid
language plpgsql stable
set search_path = ''
as $$
declare
  v_player_id uuid := auth.uid();
begin
  if v_player_id is null then
    raise exception 'AUTH_REQUIRED' using errcode = '28000';
  end if;
  return v_player_id;
end
$$;

-- Only an opened question and the last answer may leave the server.
create function quiz_private.run_payload(p_run public.runs, p_detail boolean default true)
returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_question jsonb;
  v_feedback jsonb;
  v_record integer;
begin
  if p_detail then
    select jsonb_build_object(
      'position', q.position,
      'prompt', q.prompt,
      'options', q.options,
      'difficulty', q.difficulty,
      'openedAt', q.opened_at,
      'deadlineAt', q.opened_at + interval '15 seconds'
    )
    into v_question
    from public.run_questions q
    where q.run_id = p_run.id and q.position = p_run.position
      and q.opened_at is not null and q.answered_at is null;

    if v_question is null then
      select jsonb_build_object(
        'position', q.position,
        'prompt', q.prompt,
        'options', q.options,
        'selectedOption', q.selected_option,
        'correctOption', q.correct_option,
        'points', q.points,
        'explanation', q.explanation,
        'sourceUrl', q.source_url,
        'timedOut', q.timed_out
      )
      into v_feedback
      from public.run_questions q
      where q.run_id = p_run.id and q.position = p_run.position - 1
        and q.answered_at is not null;
    end if;
  end if;

  select coalesce(max(r.score), 0)
  into v_record
  from public.runs r
  where r.player_id = p_run.player_id and r.category = p_run.category
    and r.status = 'completed';

  return jsonb_build_object(
    'id', p_run.id,
    'category', p_run.category,
    'status', p_run.status,
    'position', p_run.position,
    'score', p_run.score,
    'correctCount', p_run.correct_count,
    'record', v_record,
    'startedAt', p_run.created_at,
    'completedAt', p_run.completed_at,
    'serverNow', clock_timestamp(),
    'question', v_question,
    'feedback', v_feedback
  );
end
$$;

revoke all on function quiz_private.require_player() from public;
revoke all on function quiz_private.run_payload(public.runs, boolean) from public;

create function public.solo_categories() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_categories jsonb;
begin
  perform quiz_private.require_player();
  select jsonb_agg(
    jsonb_build_object('slug', pool.slug, 'label', pool.label, 'available', pool.available)
    order by pool.sort_order
  )
  into v_categories
  from (
    select c.slug, c.label, c.sort_order,
      count(*) filter (where q.difficulty = 'easy') >= 3
        and count(*) filter (where q.difficulty = 'medium') >= 4
        and count(*) filter (where q.difficulty = 'hard') >= 3 as available
    from public.categories c
    left join public.questions q on q.category = c.slug
      and q.format = 'mcq' and q.editorial_status = 'validated'
    group by c.slug, c.label, c.sort_order
  ) as pool;
  return v_categories;
end
$$;

create function public.solo_start(p_category text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_run public.runs%rowtype;
  v_question_count integer;
begin
  if not exists (select 1 from public.categories where slug = p_category) then
    raise exception 'CATEGORY_UNAVAILABLE';
  end if;

  insert into public.players (id) values (v_player_id) on conflict (id) do nothing;
  -- Serialize starts for this player before checking or creating an active run.
  perform 1 from public.players where id = v_player_id for update;
  select r.* into v_run
  from public.runs r
  where r.player_id = v_player_id and r.category = p_category and r.status = 'active';
  if found then
    return quiz_private.run_payload(v_run);
  end if;

  if (
    select count(*) from public.runs r
    where r.player_id = v_player_id and r.created_at > clock_timestamp() - interval '1 hour'
  ) >= 30 then
    raise exception 'START_LIMIT';
  end if;

  insert into public.runs (player_id, category)
  values (v_player_id, p_category)
  returning * into v_run;

  with candidates as (
    select q.*,
      row_number() over (
        partition by q.difficulty order by s.last_seen_at nulls first, random()
      ) as rank_in_difficulty
    from public.questions q
    left join public.seen_questions s on s.question_id = q.id and s.player_id = v_player_id
    where q.category = p_category and q.format = 'mcq' and q.editorial_status = 'validated'
  )
  insert into public.run_questions (
    run_id, position, question_id, prompt, options, correct_option, difficulty, explanation, source_url
  )
  select v_run.id, row_number() over (
    order by array_position(array['easy', 'medium', 'hard'], c.difficulty), c.rank_in_difficulty
  ), c.id, c.prompt, c.options, c.correct_option, c.difficulty, c.explanation, c.source_url
  from candidates c
  where c.rank_in_difficulty <= case when c.difficulty = 'medium' then 4 else 3 end;

  get diagnostics v_question_count = row_count;
  if v_question_count <> 10 then
    raise exception 'CATEGORY_UNAVAILABLE';
  end if;
  return quiz_private.run_payload(v_run);
end
$$;

create function public.solo_state(p_run_id uuid) returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_run public.runs%rowtype;
begin
  select r.* into v_run from public.runs r where r.id = p_run_id and r.player_id = v_player_id;
  if not found then
    raise exception 'RUN_NOT_FOUND';
  end if;
  return quiz_private.run_payload(v_run);
end
$$;

create function public.solo_open(p_run_id uuid, p_position integer) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_run public.runs%rowtype;
  v_question public.run_questions%rowtype;
begin
  select r.* into v_run from public.runs r where r.id = p_run_id and r.player_id = v_player_id
  for update;
  if not found then
    raise exception 'RUN_NOT_FOUND';
  end if;
  if p_position is null or p_position < 1 or p_position > 10 or p_position > v_run.position then
    raise exception 'INVALID_POSITION';
  end if;
  if p_position < v_run.position then
    return quiz_private.run_payload(v_run);
  end if;

  update public.run_questions
  set opened_at = clock_timestamp()
  where run_id = v_run.id and position = p_position and opened_at is null
  returning * into v_question;

  if v_question.question_id is not null then
    insert into public.seen_questions (player_id, question_id, last_seen_at)
    values (v_player_id, v_question.question_id, v_question.opened_at)
    on conflict (player_id, question_id) do update
      set last_seen_at = greatest(public.seen_questions.last_seen_at, excluded.last_seen_at);
  end if;

  return quiz_private.run_payload(v_run);
end
$$;

create function public.solo_answer(p_run_id uuid, p_position integer, p_option integer)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_received_at timestamptz := clock_timestamp();
  v_player_id uuid := quiz_private.require_player();
  v_run public.runs%rowtype;
  v_question public.run_questions%rowtype;
  v_elapsed_ms integer;
  v_correct boolean;
  v_timed_out boolean;
  v_points integer;
begin
  select r.* into v_run from public.runs r where r.id = p_run_id and r.player_id = v_player_id
  for update;
  if not found then
    raise exception 'RUN_NOT_FOUND';
  end if;
  if p_position is null or p_position < 1 or p_position > 10 or p_position > v_run.position then
    raise exception 'INVALID_POSITION';
  end if;
  if p_position < v_run.position then
    return quiz_private.run_payload(v_run);
  end if;
  if p_option is not null and p_option not between 0 and 3 then
    raise exception 'INVALID_OPTION';
  end if;

  select q.* into v_question from public.run_questions q
  where q.run_id = v_run.id and q.position = p_position;
  if v_question.opened_at is null or v_received_at < v_question.opened_at then
    raise exception 'QUESTION_NOT_OPEN';
  end if;
  if p_option is null and v_received_at < v_question.opened_at + interval '15 seconds' then
    raise exception 'QUESTION_STILL_OPEN';
  end if;

  -- A fixed receipt grace accepts late transport without awarding speed points for it.
  v_timed_out := p_option is null
    or v_received_at > v_question.opened_at + interval '15.2 seconds';
  v_elapsed_ms := least(
    2147483647, floor(extract(epoch from (v_received_at - v_question.opened_at)) * 1000)
  )::integer;
  v_correct := not v_timed_out and p_option = v_question.correct_option;
  v_points := quiz_private.score_mcq(v_correct, least(v_elapsed_ms, 15000));

  update public.run_questions
  set answered_at = v_received_at,
    selected_option = case when v_timed_out then null else p_option end,
    elapsed_ms = v_elapsed_ms,
    points = v_points,
    timed_out = v_timed_out
  where run_id = v_run.id and position = p_position;

  update public.runs
  set score = score + v_points,
    correct_count = correct_count + v_correct::integer,
    position = position + 1,
    status = case when p_position = 10 then 'completed' else status end,
    completed_at = case when p_position = 10 then v_received_at else completed_at end
  where id = v_run.id
  returning * into v_run;

  return quiz_private.run_payload(v_run);
end
$$;

create function public.solo_history() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_history jsonb;
begin
  select coalesce(
    jsonb_agg(
      quiz_private.run_payload(recent.run_row, false)
      order by (recent.run_row).created_at desc, (recent.run_row).id
    ),
    '[]'::jsonb
  )
  into v_history
  from (
    select r as run_row
    from public.runs r
    where r.player_id = v_player_id
    order by r.created_at desc, r.id
    limit 30
  ) as recent;
  return v_history;
end
$$;

revoke all on function public.solo_categories() from public, anon, authenticated;
revoke all on function public.solo_start(text) from public, anon, authenticated;
revoke all on function public.solo_state(uuid) from public, anon, authenticated;
revoke all on function public.solo_open(uuid, integer) from public, anon, authenticated;
revoke all on function public.solo_answer(uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.solo_history() from public, anon, authenticated;

grant execute on function public.solo_categories() to authenticated;
grant execute on function public.solo_start(text) to authenticated;
grant execute on function public.solo_state(uuid) to authenticated;
grant execute on function public.solo_open(uuid, integer) to authenticated;
grant execute on function public.solo_answer(uuid, integer, integer) to authenticated;
grant execute on function public.solo_history() to authenticated;
