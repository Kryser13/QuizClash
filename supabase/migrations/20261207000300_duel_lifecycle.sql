create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table public.duel_offers (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  categories text[] not null check (cardinality(categories) = 3),
  created_at timestamptz not null default clock_timestamp(),
  consumed_at timestamptz,
  check (consumed_at is null or consumed_at >= created_at)
);

create index duel_offers_recent on public.duel_offers(player_id, created_at desc);

create table public.duels (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.players(id) on delete cascade,
  opponent_id uuid references public.players(id) on delete cascade,
  invite_digest bytea not null unique check (octet_length(invite_digest) = 32),
  created_at timestamptz not null,
  invite_expires_at timestamptz not null,
  accepted_at timestamptz,
  play_expires_at timestamptz,
  check (creator_id <> opponent_id),
  check (invite_expires_at > created_at),
  check (
    (opponent_id is null and accepted_at is null and play_expires_at is null)
    or (opponent_id is not null and accepted_at is not null and play_expires_at is not null
      and accepted_at >= created_at and accepted_at < invite_expires_at
      and play_expires_at > accepted_at)
  )
);

create index duels_by_creator on public.duels(creator_id, created_at desc);
create index duels_by_opponent on public.duels(opponent_id, created_at desc);

create table public.duel_rounds (
  duel_id uuid not null references public.duels(id) on delete cascade,
  round_number integer not null check (round_number between 1 and 5),
  format text not null,
  category text references public.categories(slug),
  score_multiplier integer not null,
  primary key (duel_id, round_number),
  check ((round_number = 3 and format in ('estimate', 'rapid'))
    or (round_number <> 3 and format = 'mcq')),
  check ((round_number in (1, 2)) = (category is not null)),
  check (score_multiplier = case when round_number = 5 then 2 else 1 end)
);

create table public.duel_questions (
  duel_id uuid not null,
  round_number integer not null,
  position integer not null check (position between 1 and 15),
  question_id text references public.questions(id) on delete set null,
  prompt text not null,
  options text[],
  correct_option integer,
  correct_value numeric,
  tolerance numeric,
  correct_boolean boolean,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  explanation text not null,
  source_url text not null,
  primary key (duel_id, round_number, position),
  unique (duel_id, question_id),
  foreign key (duel_id, round_number)
    references public.duel_rounds(duel_id, round_number) on delete cascade
);

create index duel_questions_by_source on public.duel_questions(question_id);

create table public.duel_runs (
  duel_id uuid not null references public.duels(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  round_number integer not null default 1 check (round_number between 1 and 5),
  position integer not null default 1 check (position between 1 and 16),
  score numeric not null default 0 check (score between 0 and 2550),
  correct_count integer not null default 0 check (correct_count between 0 and 27),
  round_opened_at timestamptz,
  question_opened_at timestamptz,
  completed_at timestamptz,
  primary key (duel_id, player_id)
);

create index duel_runs_by_player on public.duel_runs(player_id);

create table public.duel_answers (
  duel_id uuid not null,
  player_id uuid not null,
  round_number integer not null,
  position integer not null,
  opened_at timestamptz not null,
  answered_at timestamptz not null check (answered_at >= opened_at),
  selected_option integer check (selected_option between 0 and 3),
  selected_value numeric check (selected_value::text not in ('NaN', 'Infinity', '-Infinity')),
  selected_boolean boolean,
  elapsed_ms integer not null check (elapsed_ms >= 0),
  points numeric not null check (points between -10 and 300),
  correct boolean not null,
  timed_out boolean not null,
  primary key (duel_id, player_id, round_number, position),
  foreign key (duel_id, player_id) references public.duel_runs(duel_id, player_id) on delete cascade,
  foreign key (duel_id, round_number, position)
    references public.duel_questions(duel_id, round_number, position) on delete cascade,
  check (num_nonnulls(selected_option, selected_value, selected_boolean)
    = case when timed_out then 0 else 1 end),
  check (not timed_out or (not correct and points = 0))
);

alter table public.duel_offers enable row level security;
alter table public.duels enable row level security;
alter table public.duel_rounds enable row level security;
alter table public.duel_questions enable row level security;
alter table public.duel_runs enable row level security;
alter table public.duel_answers enable row level security;

revoke all on table public.duel_offers, public.duels, public.duel_rounds,
  public.duel_questions, public.duel_runs, public.duel_answers from public, anon, authenticated;

create function quiz_private.eligible_duel_categories(p_player_id uuid)
returns table (slug text, unseen_count bigint)
language sql stable
set search_path = ''
as $$
  select q.category, count(*) filter (where s.player_id is null)
  from public.questions q
  left join public.seen_questions s on s.question_id = q.id and s.player_id = p_player_id
  where q.format = 'mcq' and q.difficulty in ('easy', 'medium') and q.editorial_status = 'validated'
  group by q.category
  having count(*) >= 3
$$;

revoke all on function quiz_private.eligible_duel_categories(uuid) from public;

create function public.duel_offer() returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_offer public.duel_offers%rowtype;
  v_categories text[];
  v_categories_payload jsonb;
  v_now timestamptz;
begin
  insert into public.players (id) values (v_player_id) on conflict (id) do nothing;
  perform 1 from public.players where id = v_player_id for update;
  v_now := clock_timestamp();

  select o.* into v_offer
  from public.duel_offers o
  where o.player_id = v_player_id and o.consumed_at is null
    and o.created_at > v_now - interval '15 minutes'
  order by o.created_at desc
  limit 1;

  if not found then
    if (
      select count(*) from public.duel_offers o
      where o.player_id = v_player_id and o.created_at > v_now - interval '1 hour'
    ) >= 30 then
      raise exception 'DUEL_LIMIT';
    end if;

    select array(
      select c.slug from quiz_private.eligible_duel_categories(v_player_id) c
      order by (c.unseen_count >= 3) desc, random()
      limit 3
    ) into v_categories;
    if cardinality(v_categories) <> 3 then
      raise exception 'CATEGORY_UNAVAILABLE';
    end if;

    insert into public.duel_offers (player_id, categories, created_at)
    values (v_player_id, v_categories, v_now)
    returning * into v_offer;
  end if;

  select jsonb_agg(jsonb_build_object('slug', c.slug, 'label', c.label) order by offered.ordinality)
  into v_categories_payload
  from unnest(v_offer.categories) with ordinality as offered(slug, ordinality)
  join public.categories c on c.slug = offered.slug;

  return jsonb_build_object('id', v_offer.id, 'categories', v_categories_payload);
end
$$;

create function public.create_duel(
  p_offer_id uuid,
  p_category_a text,
  p_special_format text
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_offer public.duel_offers%rowtype;
  v_duel public.duels%rowtype;
  v_round public.duel_rounds%rowtype;
  v_token text;
  v_category_b text;
  v_needed integer;
  v_inserted integer;
  v_now timestamptz;
begin
  -- The same player lock guards offer reuse, consumption and creation quotas.
  perform 1 from public.players where id = v_player_id for update;
  v_now := clock_timestamp();
  select o.* into v_offer
  from public.duel_offers o
  where o.id = p_offer_id and o.player_id = v_player_id
    and o.consumed_at is null and o.created_at > v_now - interval '15 minutes'
  for update;

  if not found then
    raise exception 'OFFER_UNAVAILABLE';
  end if;
  if p_category_a is null or not (p_category_a = any(v_offer.categories)) then
    raise exception 'INVALID_CATEGORY';
  end if;
  if p_special_format is null or p_special_format not in ('estimate', 'rapid') then
    raise exception 'INVALID_SPECIAL_FORMAT';
  end if;
  if (
    select count(*) from public.duels d
    where d.creator_id = v_player_id and d.created_at > v_now - interval '1 hour'
  ) >= 20 then
    raise exception 'DUEL_LIMIT';
  end if;

  select c.slug into v_category_b
  from quiz_private.eligible_duel_categories(v_player_id) c
  where c.slug <> p_category_a
  order by random()
  limit 1;
  if not found then
    raise exception 'CATEGORY_UNAVAILABLE';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.duels(creator_id, invite_digest, created_at, invite_expires_at)
  values (v_player_id, extensions.digest(v_token, 'sha256'), v_now, v_now + interval '168 hours')
  returning * into v_duel;

  insert into public.duel_rounds (duel_id, round_number, format, category, score_multiplier) values
    (v_duel.id, 1, 'mcq', p_category_a, 1),
    (v_duel.id, 2, 'mcq', v_category_b, 1),
    (v_duel.id, 3, p_special_format, null, 1),
    (v_duel.id, 4, 'mcq', null, 1),
    (v_duel.id, 5, 'mcq', null, 2);

  for v_round in select * from public.duel_rounds where duel_id = v_duel.id order by round_number
  loop
    v_needed := case when v_round.format = 'rapid' then 15 else 3 end;

    with candidates as (
      select q.*, s.last_seen_at, random() as shuffle
      from public.questions q
      left join public.seen_questions s on s.question_id = q.id and s.player_id = v_player_id
      where q.format = v_round.format and q.editorial_status = 'validated'
        and (v_round.category is null or q.category = v_round.category)
        and case v_round.round_number
          when 1 then q.difficulty in ('easy', 'medium')
          when 2 then q.difficulty in ('easy', 'medium')
          when 4 then q.difficulty = 'hard'
          else true
        end
        and not exists (
          select 1 from public.duel_questions reserved
          where reserved.duel_id = v_duel.id and reserved.question_id = q.id
        )
      order by s.last_seen_at nulls first, shuffle
      limit v_needed
    )
    insert into public.duel_questions (
      duel_id, round_number, position, question_id, prompt, options, correct_option,
      correct_value, tolerance, correct_boolean, difficulty, explanation, source_url
    )
    select v_duel.id, v_round.round_number,
      row_number() over (order by q.last_seen_at nulls first, q.shuffle), q.id, q.prompt,
      q.options, q.correct_option, q.correct_value, q.tolerance, q.correct_boolean,
      q.difficulty, q.explanation, q.source_url
    from candidates q;

    get diagnostics v_inserted = row_count;
    if v_inserted <> v_needed then
      raise exception 'CATEGORY_UNAVAILABLE';
    end if;
  end loop;

  insert into public.duel_runs (duel_id, player_id) values (v_duel.id, v_player_id);
  update public.duel_offers set consumed_at = clock_timestamp() where id = v_offer.id;

  return jsonb_build_object(
    'id', v_duel.id,
    'inviteToken', v_token,
    'invitePath', '/duels/invitation#token=' || v_token
  );
end
$$;

create function public.accept_duel(p_token text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_duel public.duels%rowtype;
  v_now timestamptz;
begin
  if p_token is null or length(p_token) <> 64 or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'INVITATION_UNAVAILABLE';
  end if;
  select d.* into v_duel
  from public.duels d
  where d.invite_digest = extensions.digest(p_token, 'sha256')
  for update;

  -- Read the clock after acquiring the lock: waiting for another RPC cannot extend a link.
  v_now := clock_timestamp();
  if not found or v_duel.opponent_id is not null or v_now >= v_duel.invite_expires_at then
    raise exception 'INVITATION_UNAVAILABLE';
  end if;
  if v_duel.creator_id = v_player_id then
    raise exception 'ACCEPT_SELF';
  end if;

  insert into public.players (id) values (v_player_id) on conflict (id) do nothing;
  update public.duels
  set opponent_id = v_player_id, accepted_at = v_now, play_expires_at = v_now + interval '72 hours'
  where id = v_duel.id;
  insert into public.duel_runs (duel_id, player_id) values (v_duel.id, v_player_id);

  return jsonb_build_object('id', v_duel.id);
end
$$;

revoke all on function public.duel_offer() from public, anon, authenticated;
revoke all on function public.create_duel(uuid, text, text) from public, anon, authenticated;
revoke all on function public.accept_duel(text) from public, anon, authenticated;

grant execute on function public.duel_offer() to authenticated;
grant execute on function public.create_duel(uuid, text, text) to authenticated;
grant execute on function public.accept_duel(text) to authenticated;
