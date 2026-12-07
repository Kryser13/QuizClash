create schema quiz_private;
revoke all on schema quiz_private from public;

create function quiz_private.score_mcq(
  p_correct boolean,
  p_elapsed_ms integer,
  p_multiplier integer default 1
) returns integer
language sql immutable
set search_path = ''
as $$
  select case
    when p_correct and p_elapsed_ms between 0 and 15000 and p_multiplier in (1, 2)
    then p_multiplier * (100 + round(50.0 * (15000 - p_elapsed_ms) / 15000)::integer)
    else 0
  end
$$;

create function quiz_private.score_estimate(
  p_answer numeric,
  p_correct numeric,
  p_tolerance numeric
) returns numeric
language sql immutable
set search_path = ''
as $$
  select case
    when p_answer::text not in ('NaN', 'Infinity', '-Infinity')
      and p_correct::text not in ('NaN', 'Infinity', '-Infinity')
      and p_tolerance::text not in ('NaN', 'Infinity', '-Infinity')
      and p_tolerance > 0
    then 100 * greatest(0, 1 - abs(p_answer - p_correct) / p_tolerance)
    else 0
  end
$$;

create function quiz_private.score_rapid(
  p_correct integer,
  p_incorrect integer
) returns integer
language sql immutable
set search_path = ''
as $$
  select case
    when p_correct >= 0 and p_incorrect >= 0
    then least(300, greatest(0, 20 * p_correct::bigint - 10 * p_incorrect::bigint))::integer
    else 0
  end
$$;

revoke all on function quiz_private.score_mcq(boolean, integer, integer) from public;
revoke all on function quiz_private.score_estimate(numeric, numeric, numeric) from public;
revoke all on function quiz_private.score_rapid(integer, integer) from public;
