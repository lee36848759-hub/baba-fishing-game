SET LOCAL lock_timeout='3s';
CREATE TABLE baba_wall.daily_start(
 member_key text NOT NULL, day_kst date NOT NULL, slot smallint NOT NULL CHECK(slot BETWEEN 1 AND 3),
 request_id uuid NOT NULL, id uuid NOT NULL UNIQUE, started_at timestamptz NOT NULL,
 practice boolean NOT NULL, closed boolean NOT NULL DEFAULT false,
 PRIMARY KEY(member_key,day_kst,slot), UNIQUE(member_key,request_id)
);
ALTER TABLE baba_wall.daily_start ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON baba_wall.daily_start FROM PUBLIC,anon,authenticated;
CREATE INDEX daily_practice_live ON baba_wall.daily_start(member_key,started_at) WHERE practice AND NOT closed;
CREATE FUNCTION public.baba_wall_v2(m text,op text,p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
 ts timestamptz; d date; used integer; req uuid; s baba_wall.daily_start; snap jsonb;
 answer jsonb; training boolean; info jsonb;
BEGIN
 IF coalesce(m,'')='' OR p IS NULL THEN RAISE EXCEPTION 'auth'; END IF;
 IF op='prepare' THEN
  SELECT state->'crew'->(state->>'active') INTO snap FROM public.baba_rpg_profiles WHERE member_id=m;
  IF snap->>'hero' IS NULL THEN RAISE EXCEPTION 'hero'; END IF;
  RETURN jsonb_build_object('hero',snap-'bag'-'fish');
 END IF;
 IF op NOT IN ('board','begin') THEN
  IF op='cancel' THEN
   UPDATE baba_wall.daily_start SET closed=true WHERE id=(p->>'id')::uuid AND member_key=m AND practice;
   IF FOUND THEN RETURN '{}'::jsonb; END IF;
  END IF;
  RETURN public.baba_wall_v1(m,op,p);
 END IF;
 IF op='begin' THEN
  PERFORM pg_advisory_xact_lock(481732,hashtext(m));
  SELECT state->'crew'->(state->>'active') INTO snap FROM public.baba_rpg_profiles WHERE member_id=m FOR SHARE;
  IF snap->>'hero' IS NULL OR (snap-'bag'-'fish') IS DISTINCT FROM (p->'hero') THEN RAISE EXCEPTION 'gear changed'; END IF;
 END IF;
 ts:=clock_timestamp(); d:=(ts AT TIME ZONE 'Asia/Seoul')::date;
 SELECT count(*) INTO used FROM baba_wall.daily_start WHERE member_key=m AND day_kst=d;
 info:=jsonb_build_object('wallLeft',3-used,'dayKst',d);
 IF op='board' THEN RETURN public.baba_wall_v1(m,op,p)||info; END IF;
 req:=(p->>'request')::uuid;
 SELECT * INTO s FROM baba_wall.daily_start WHERE member_key=m AND request_id=req;
 IF FOUND THEN
  IF s.closed OR s.started_at<ts-interval '3 seconds' OR s.day_kst<>d THEN RAISE EXCEPTION 'stale'; END IF;
  IF s.practice THEN RETURN info||jsonb_build_object('id',s.id,'practice',true); END IF;
  RETURN public.baba_wall_v1(m,op,p)||info;
 END IF;
 IF used>=3 THEN RETURN info||jsonb_build_object('blocked','limit'); END IF;
 IF EXISTS(SELECT FROM baba_wall.daily_start WHERE member_key=m AND practice AND NOT closed AND started_at>ts-interval '210 seconds')
 OR EXISTS(SELECT FROM baba_wall.attempt WHERE member_key=m AND ((status='active' AND started_at>ts-interval '210 seconds') OR (status='checking' AND received_at>ts-interval '5 minutes'))) THEN
  RETURN info||jsonb_build_object('blocked','active');
 END IF;
 training:=NOT EXISTS(SELECT FROM baba_wall.policy WHERE first_month<=d);
 IF training THEN answer:=jsonb_build_object('id',gen_random_uuid(),'practice',true);
 ELSE
  answer:=public.baba_wall_v1(m,op,p);
  IF answer->'hero' IS DISTINCT FROM p->'hero' THEN RAISE EXCEPTION 'gear'; END IF;
 END IF;
 IF (clock_timestamp() AT TIME ZONE 'Asia/Seoul')::date<>d THEN RAISE EXCEPTION 'retry after midnight'; END IF;
 INSERT INTO baba_wall.daily_start(member_key,day_kst,slot,request_id,id,started_at,practice)
  VALUES(m,d,used+1,req,(answer->>'id')::uuid,ts,training);
 RETURN answer||jsonb_build_object('wallLeft',2-used,'dayKst',d);
END $$;
REVOKE ALL ON FUNCTION public.baba_wall_v2(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.baba_wall_v2(text,text,jsonb) TO service_role;
