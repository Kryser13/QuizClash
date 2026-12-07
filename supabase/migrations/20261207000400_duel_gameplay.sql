-- All gameplay changes are serialized by the same duel row lock as acceptance.
create function quiz_private.lock_player_duel(p_duel_id uuid, p_player_id uuid)
returns public.duels
language plpgsql
set search_path = ''
as $$
declare
  v_duel public.duels%rowtype;
begin
  select d.* into v_duel
  from public.duels d
  where d.id = p_duel_id and p_player_id in (d.creator_id, d.opponent_id)
  for update;

  if not found then
    raise exception 'DUEL_NOT_FOUND';
  end if;
  return v_duel;
end
$$;

create function quiz_private.duel_status(p_duel public.duels, p_now timestamptz)
returns text
language sql stable
set search_path = ''
as $$
  select case
    when p_duel.accepted_at is null and p_now >= p_duel.invite_expires_at then 'expired'
    when p_duel.accepted_at is null and finished = 0 then 'created'
    when p_duel.accepted_at is null then 'waiting'
    when finished = 2 then 'completed'
    when p_now < p_duel.play_expires_at then 'in_progress'
    when finished = 1 then 'forfeit'
    else 'expired'
  end
  from (
    select count(*) as finished
    from public.duel_runs r
    where r.duel_id = p_duel.id and r.completed_at is not null
      and (p_duel.accepted_at is null or r.completed_at < p_duel.play_expires_at)
  ) completion
$$;

create function quiz_private.duel_deadline(
  p_format text,
  p_question_opened_at timestamptz,
  p_round_opened_at timestamptz
) returns timestamptz
language sql immutable
set search_path = ''
as $$
  select case p_format
    when 'rapid' then p_round_opened_at + interval '30 seconds'
    when 'estimate' then p_question_opened_at + interval '20 seconds'
    else p_question_opened_at + interval '15 seconds'
  end
$$;

create function quiz_private.duel_round_score(
  p_duel_id uuid,
  p_player_id uuid,
  p_round integer,
  p_format text
) returns numeric
language sql stable
set search_path = ''
as $$
  select case when p_format = 'rapid' then quiz_private.score_rapid(
    (count(*) filter (where a.correct))::integer,
    (count(*) filter (where not a.correct and not a.timed_out))::integer
  ) else coalesce(sum(a.points), 0) end
  from public.duel_answers a
  where a.duel_id = p_duel_id and a.player_id = p_player_id and a.round_number = p_round
$$;

-- An expired rapid session consumes its last opened assertion, if any, then
-- settles the shared round once. Unopened assertions grant neither points nor
-- a correction.
create function quiz_private.close_duel_rapid(p_run public.duel_runs, p_now timestamptz)
returns public.duel_runs
language plpgsql
set search_path = ''
as $$
declare
  v_run public.duel_runs%rowtype := p_run;
begin
  if v_run.round_number <> 3 or v_run.round_opened_at is null
    or p_now < quiz_private.duel_deadline('rapid', null, v_run.round_opened_at)
    or not exists (
      select 1 from public.duel_rounds r
      where r.duel_id = v_run.duel_id and r.round_number = 3 and r.format = 'rapid'
    )
  then
    return v_run;
  end if;

  if v_run.question_opened_at is not null then
    insert into public.duel_answers (
      duel_id, player_id, round_number, position, opened_at, answered_at,
      elapsed_ms, points, correct, timed_out
    ) values (
      v_run.duel_id, v_run.player_id, 3, v_run.position, v_run.question_opened_at, p_now,
      least(2147483647, floor(extract(epoch from (p_now - v_run.question_opened_at)) * 1000))::integer,
      0, false, true
    );
  end if;

  update public.duel_runs r
  set round_number = 4, position = 1,
    score = r.score + quiz_private.duel_round_score(r.duel_id, r.player_id, 3, 'rapid'),
    question_opened_at = null, round_opened_at = null
  where r.duel_id = v_run.duel_id and r.player_id = v_run.player_id
  returning r.* into v_run;
  return v_run;
end
$$;

create function quiz_private.duel_result(
  p_duel public.duels,
  p_status text,
  p_me public.duel_runs,
  p_opponent public.duel_runs,
  p_role text,
  p_other_role text
) returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_winner text;
  v_rounds jsonb;
  v_me_score numeric;
  v_opponent_score numeric;
begin
  select jsonb_agg(
    jsonb_build_object(
      'number', s.round_number,
      'meScore', s.mine,
      'opponentScore', s.theirs,
      'winner', case
        when s.mine > s.theirs then p_role
        when s.theirs > s.mine then p_other_role
      end
    ) order by s.round_number
  ), sum(s.mine), sum(s.theirs)
  into v_rounds, v_me_score, v_opponent_score
  from (
    select r.round_number,
      quiz_private.duel_round_score(r.duel_id, p_me.player_id, r.round_number, r.format) as mine,
      quiz_private.duel_round_score(r.duel_id, p_opponent.player_id, r.round_number, r.format) as theirs
    from public.duel_rounds r
    where r.duel_id = p_duel.id
  ) s;

  v_winner := case
    when p_status = 'forfeit' then
      case when p_me.completed_at is not null and p_me.completed_at < p_duel.play_expires_at
        then p_role else p_other_role end
    when v_me_score > v_opponent_score then p_role
    when v_opponent_score > v_me_score then p_other_role
  end;

  return jsonb_build_object(
    'outcome', case when v_winner is null then 'tie' when v_winner = p_role then 'win' else 'loss' end,
    'winner', v_winner,
    'reason', case when p_status = 'forfeit' then 'forfeit' else 'score' end,
    'meScore', v_me_score,
    'opponentScore', v_opponent_score,
    'rounds', v_rounds
  );
end
$$;

-- Private round snapshots include the only answer key. Read functions return
-- an opened prompt and the caller's own last committed correction only.
create function quiz_private.duel_payload(
  p_duel public.duels,
  p_player_id uuid,
  p_detail boolean default true
) returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_status text := quiz_private.duel_status(p_duel, v_now);
  v_me public.duel_runs%rowtype;
  v_opponent public.duel_runs%rowtype;
  v_role text := case when p_duel.creator_id = p_player_id then 'creator' else 'opponent' end;
  v_other_role text := case when v_role = 'creator' then 'opponent' else 'creator' end;
  v_rounds jsonb;
  v_question jsonb;
  v_feedback jsonb;
  v_result jsonb;
  v_me_score numeric;
begin
  select r.* into v_me from public.duel_runs r
  where r.duel_id = p_duel.id and r.player_id = p_player_id;

  select r.* into v_opponent from public.duel_runs r
  where r.duel_id = p_duel.id and r.player_id <> p_player_id;

  select jsonb_agg(jsonb_build_object(
    'number', r.round_number,
    'format', r.format,
    'category', r.category,
    'multiplier', r.score_multiplier,
    'questionCount', (
      select count(*) from public.duel_questions q
      where q.duel_id = r.duel_id and q.round_number = r.round_number
    )
  ) order by r.round_number)
  into v_rounds
  from public.duel_rounds r
  where r.duel_id = p_duel.id;

  if p_detail and v_status not in ('expired', 'forfeit') then
    if v_me.question_opened_at is not null then
      select jsonb_build_object(
        'round', q.round_number,
        'position', q.position,
        'prompt', q.prompt,
        'options', q.options,
        'format', r.format,
        'difficulty', q.difficulty,
        'openedAt', v_me.question_opened_at,
        'deadlineAt', quiz_private.duel_deadline(r.format, v_me.question_opened_at, v_me.round_opened_at)
      )
      into v_question
      from public.duel_questions q
      join public.duel_rounds r using (duel_id, round_number)
      where q.duel_id = p_duel.id and q.round_number = v_me.round_number and q.position = v_me.position;
    else
      select jsonb_build_object(
        'round', q.round_number,
        'position', q.position,
        'prompt', q.prompt,
        'options', q.options,
        'format', r.format,
        'selectedAnswer', coalesce(to_jsonb(a.selected_option), to_jsonb(a.selected_value), to_jsonb(a.selected_boolean)),
        'correctAnswer', coalesce(to_jsonb(q.correct_option), to_jsonb(q.correct_value), to_jsonb(q.correct_boolean)),
        'points', a.points,
        'correct', a.correct,
        'timedOut', a.timed_out,
        'explanation', q.explanation,
        'sourceUrl', q.source_url
      )
      into v_feedback
      from public.duel_answers a
      join public.duel_questions q using (duel_id, round_number, position)
      join public.duel_rounds r using (duel_id, round_number)
      where a.duel_id = p_duel.id and a.player_id = p_player_id
      order by a.round_number desc, a.position desc
      limit 1;
    end if;
  end if;

  v_me_score := v_me.score;
  if v_me.round_number = 3 and v_me.round_opened_at is not null and exists (
    select 1 from public.duel_rounds r
    where r.duel_id = p_duel.id and r.round_number = 3 and r.format = 'rapid'
  ) then
    v_me_score := v_me_score + quiz_private.duel_round_score(p_duel.id, p_player_id, 3, 'rapid');
  end if;

  if v_status in ('completed', 'forfeit') then
    v_result := quiz_private.duel_result(p_duel, v_status, v_me, v_opponent, v_role, v_other_role);
  end if;

  return jsonb_build_object(
    'id', p_duel.id,
    'status', v_status,
    'createdAt', p_duel.created_at,
    'acceptedAt', p_duel.accepted_at,
    'inviteExpiresAt', p_duel.invite_expires_at,
    'playExpiresAt', p_duel.play_expires_at,
    'me', jsonb_build_object(
      'role', v_role, 'round', v_me.round_number, 'position', v_me.position,
      'score', v_me_score, 'correctCount', v_me.correct_count, 'completedAt', v_me.completed_at
    ),
    'opponent', case when v_opponent.player_id is not null
      then jsonb_build_object('completedAt', v_opponent.completed_at) end,
    'rounds', v_rounds,
    'question', v_question,
    'feedback', v_feedback,
    'result', v_result,
    'serverNow', v_now
  );
end
$$;

create function public.get_duel(p_duel_id uuid) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_duel public.duels%rowtype := quiz_private.lock_player_duel(p_duel_id, v_player_id);
  v_now timestamptz := clock_timestamp();
  v_run public.duel_runs%rowtype;
begin
  if quiz_private.duel_status(v_duel, v_now) in ('created', 'in_progress') then
    select r.* into v_run from public.duel_runs r
    where r.duel_id = p_duel_id and r.player_id = v_player_id;
    perform quiz_private.close_duel_rapid(v_run, v_now);
  end if;
  return quiz_private.duel_payload(v_duel, v_player_id);
end
$$;

create function public.list_duels() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_recent jsonb;
begin
  select coalesce(jsonb_agg(
    quiz_private.duel_payload(recent.duel_row, v_player_id, false)
    order by (recent.duel_row).created_at desc, (recent.duel_row).id
  ), '[]'::jsonb)
  into v_recent
  from (
    select d as duel_row from public.duels d
    where v_player_id in (d.creator_id, d.opponent_id)
    order by d.created_at desc, d.id
    limit 30
  ) recent;
  return v_recent;
end
$$;

create function public.start_round(p_duel_id uuid, p_round integer, p_position integer)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_player_id uuid := quiz_private.require_player();
  v_duel public.duels%rowtype := quiz_private.lock_player_duel(p_duel_id, v_player_id);
  v_now timestamptz := clock_timestamp();
  v_status text := quiz_private.duel_status(v_duel, v_now);
  v_run public.duel_runs%rowtype;
  v_question_id text;
begin
  select q.question_id into v_question_id from public.duel_questions q
  where q.duel_id = p_duel_id and q.round_number = p_round and q.position = p_position;
  if not found then
    raise exception 'INVALID_POSITION';
  end if;

  if v_status in ('expired', 'forfeit') then
    raise exception 'DUEL_CLOSED';
  end if;
  if v_status in ('completed', 'waiting') then
    return quiz_private.duel_payload(v_duel, v_player_id);
  end if;

  select r.* into v_run from public.duel_runs r
  where r.duel_id = p_duel_id and r.player_id = v_player_id;
  v_run := quiz_private.close_duel_rapid(v_run, v_now);

  if (p_round, p_position) > (v_run.round_number, v_run.position) then
    raise exception 'INVALID_POSITION';
  end if;
  if v_run.completed_at is not null or v_run.question_opened_at is not null
    or (p_round, p_position) < (v_run.round_number, v_run.position) then
    return quiz_private.duel_payload(v_duel, v_player_id);
  end if;

  update public.duel_runs r
  set question_opened_at = v_now, round_opened_at = coalesce(r.round_opened_at, v_now)
  where r.duel_id = p_duel_id and r.player_id = v_player_id;

  if v_question_id is not null then
    insert into public.seen_questions (player_id, question_id, last_seen_at)
    select v_player_id, q.id, v_now
    from public.questions q where q.id = v_question_id
    on conflict (player_id, question_id) do update
      set last_seen_at = greatest(public.seen_questions.last_seen_at, excluded.last_seen_at);
  end if;

  return quiz_private.duel_payload(v_duel, v_player_id);
end
$$;

create function public.submit_round(
  p_duel_id uuid,
  p_round integer,
  p_position integer,
  p_answer jsonb
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_received_at timestamptz := clock_timestamp();
  v_player_id uuid := quiz_private.require_player();
  v_duel public.duels%rowtype := quiz_private.lock_player_duel(p_duel_id, v_player_id);
  v_now timestamptz := clock_timestamp();
  v_status text := quiz_private.duel_status(v_duel, v_now);
  v_run public.duel_runs%rowtype;
  v_question public.duel_questions%rowtype;
  v_round public.duel_rounds%rowtype;
  v_deadline timestamptz;
  v_grace interval;
  v_timed_out boolean;
  v_answer_type text := jsonb_typeof(p_answer);
  v_option integer;
  v_value numeric;
  v_boolean boolean;
  v_correct boolean := false;
  v_points numeric := 0;
  v_elapsed_ms integer;
  v_last_in_round boolean;
  v_completed boolean;
begin
  select q.* into v_question from public.duel_questions q
  where q.duel_id = p_duel_id and q.round_number = p_round and q.position = p_position;
  if not found then
    raise exception 'INVALID_POSITION';
  end if;
  if v_status in ('expired', 'forfeit') then
    raise exception 'DUEL_CLOSED';
  end if;
  if v_status in ('completed', 'waiting') then
    return quiz_private.duel_payload(v_duel, v_player_id);
  end if;

  select r.* into v_run from public.duel_runs r
  where r.duel_id = p_duel_id and r.player_id = v_player_id;
  v_run := quiz_private.close_duel_rapid(v_run, v_received_at);

  if (p_round, p_position) > (v_run.round_number, v_run.position) then
    raise exception 'INVALID_POSITION';
  end if;
  if v_run.completed_at is not null or (p_round, p_position) < (v_run.round_number, v_run.position) then
    return quiz_private.duel_payload(v_duel, v_player_id);
  end if;
  if v_run.question_opened_at is null or v_received_at < v_run.question_opened_at then
    raise exception 'QUESTION_NOT_OPEN';
  end if;

  select r.* into v_round from public.duel_rounds r
  where r.duel_id = p_duel_id and r.round_number = p_round;

  v_deadline := quiz_private.duel_deadline(v_round.format, v_run.question_opened_at, v_run.round_opened_at);
  v_grace := case when v_round.format = 'mcq' then interval '200 milliseconds' else interval '0 seconds' end;
  if coalesce(v_answer_type, 'null') = 'null' and v_received_at < v_deadline then
    raise exception 'QUESTION_STILL_OPEN';
  end if;
  v_timed_out := coalesce(v_answer_type, 'null') = 'null' or v_received_at > v_deadline + v_grace;
  v_elapsed_ms := least(
    2147483647, floor(extract(epoch from (v_received_at - v_run.question_opened_at)) * 1000)
  )::integer;

  if not v_timed_out then
    case v_round.format
      when 'mcq' then
        if v_answer_type <> 'number' or length(p_answer::text) > 128 then
          raise exception 'INVALID_ANSWER';
        end if;
        v_value := p_answer::text::numeric;
        if v_value <> trunc(v_value) or v_value not between 0 and 3 then
          raise exception 'INVALID_ANSWER';
        end if;
        v_option := v_value::integer;
        v_value := null;
        v_correct := v_option = v_question.correct_option;
        v_points := quiz_private.score_mcq(v_correct, least(v_elapsed_ms, 15000), v_round.score_multiplier);
      when 'estimate' then
        if v_answer_type <> 'number' or length(p_answer::text) > 128 then
          raise exception 'INVALID_ANSWER';
        end if;
        v_value := trim_scale(p_answer::text::numeric);
        v_correct := v_value = v_question.correct_value;
        v_points := round(quiz_private.score_estimate(v_value, v_question.correct_value, v_question.tolerance), 2);
      when 'rapid' then
        if v_answer_type <> 'boolean' then
          raise exception 'INVALID_ANSWER';
        end if;
        v_boolean := p_answer::text::boolean;
        v_correct := v_boolean = v_question.correct_boolean;
        v_points := case when v_correct then 20 else -10 end;
    end case;
  end if;

  insert into public.duel_answers (
    duel_id, player_id, round_number, position, opened_at, answered_at,
    selected_option, selected_value, selected_boolean, elapsed_ms, points, correct, timed_out
  ) values (
    p_duel_id, v_player_id, p_round, p_position, v_run.question_opened_at, v_received_at,
    v_option, v_value, v_boolean, v_elapsed_ms, v_points, v_correct, v_timed_out
  );

  v_last_in_round := not exists (
    select 1 from public.duel_questions q
    where q.duel_id = p_duel_id and q.round_number = p_round and q.position = p_position + 1
  );
  v_completed := v_last_in_round and p_round = 5;

  if v_round.format = 'rapid' then
    v_points := case when v_last_in_round then
      quiz_private.duel_round_score(p_duel_id, v_player_id, p_round, v_round.format) else 0 end;
  end if;

  update public.duel_runs r
  set round_number = case when v_last_in_round and not v_completed then p_round + 1 else p_round end,
    position = case when v_last_in_round and not v_completed then 1 else p_position + 1 end,
    score = r.score + v_points,
    correct_count = r.correct_count + v_correct::integer,
    round_opened_at = case when v_last_in_round then null else r.round_opened_at end,
    question_opened_at = null,
    completed_at = case when v_completed then v_received_at end
  where r.duel_id = p_duel_id and r.player_id = v_player_id;

  return quiz_private.duel_payload(v_duel, v_player_id);
end
$$;

revoke all on function quiz_private.lock_player_duel(uuid, uuid) from public, anon, authenticated;
revoke all on function quiz_private.duel_status(public.duels, timestamptz) from public, anon, authenticated;
revoke all on function quiz_private.duel_deadline(text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function quiz_private.duel_round_score(uuid, uuid, integer, text) from public, anon, authenticated;
revoke all on function quiz_private.close_duel_rapid(public.duel_runs, timestamptz) from public, anon, authenticated;
revoke all on function quiz_private.duel_result(public.duels, text, public.duel_runs, public.duel_runs, text, text)
  from public, anon, authenticated;
revoke all on function quiz_private.duel_payload(public.duels, uuid, boolean) from public, anon, authenticated;

revoke all on function public.get_duel(uuid) from public, anon, authenticated;
revoke all on function public.list_duels() from public, anon, authenticated;
revoke all on function public.start_round(uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.submit_round(uuid, integer, integer, jsonb) from public, anon, authenticated;

grant execute on function public.get_duel(uuid) to authenticated;
grant execute on function public.list_duels() to authenticated;
grant execute on function public.start_round(uuid, integer, integer) to authenticated;
grant execute on function public.submit_round(uuid, integer, integer, jsonb) to authenticated;
