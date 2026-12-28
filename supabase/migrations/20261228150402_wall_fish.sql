-- BABA wall-fish ranking. Practice through December 2026 (KST).
-- Backend-owned session subject from the existing authenticated member lookup.
BEGIN;
SET LOCAL lock_timeout='3s';
CREATE SCHEMA baba_wall;
REVOKE ALL ON SCHEMA baba_wall FROM PUBLIC;
CREATE TABLE baba_wall.attempt (
 id uuid PRIMARY KEY, member_key text NOT NULL, request_id uuid NOT NULL,
 started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 ruleset integer NOT NULL, seed bigint NOT NULL, gear_snapshot jsonb NOT NULL,
 status text NOT NULL CHECK(status IN ('active','checking','cancel','expired','failed','won')),
 received_at timestamptz, arrival bigint UNIQUE, controls bytea, elapsed_ms integer,
 UNIQUE(member_key,request_id),
 CHECK ((status='won')=(elapsed_ms IS NOT NULL)),
 CHECK (status<>'won' OR (received_at IS NOT NULL AND arrival IS NOT NULL
   AND controls IS NOT NULL AND elapsed_ms BETWEEN 20 AND 180000
   AND elapsed_ms%20=0 AND octet_length(controls)=150+elapsed_ms/20))
);
CREATE SEQUENCE baba_wall.arrival_seq;
CREATE UNIQUE INDEX one_active ON baba_wall.attempt(member_key)
 WHERE status IN ('active','checking');
CREATE INDEX winning_times ON baba_wall.attempt(received_at,member_key,elapsed_ms)
 WHERE status='won';
ALTER TABLE baba_wall.attempt ENABLE ROW LEVEL SECURITY;
CREATE VIEW baba_wall.standings AS
 WITH firsts AS (
  SELECT id, date_trunc('month', received_at AT TIME ZONE 'Asia/Seoul') AS season,
   member_key,elapsed_ms,received_at,arrival,
   row_number() OVER (PARTITION BY date_trunc('month', received_at AT TIME ZONE 'Asia/Seoul'),member_key
    ORDER BY elapsed_ms,received_at,arrival) AS personal
  FROM baba_wall.attempt WHERE status='won')
 SELECT id,season,member_key,elapsed_ms,
 row_number() OVER (PARTITION BY season ORDER BY elapsed_ms,received_at,arrival) AS place
 FROM firsts WHERE personal=1;
REVOKE ALL ON ALL TABLES IN SCHEMA baba_wall FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA baba_wall FROM PUBLIC;
CREATE TABLE baba_wall.policy(singleton boolean PRIMARY KEY CHECK(singleton), first_month date NOT NULL CHECK(extract(day from first_month)=1));
INSERT INTO baba_wall.policy VALUES(true,date '2027-01-01');
ALTER TABLE baba_wall.policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON baba_wall.policy FROM PUBLIC;
CREATE TABLE baba_wall.closure (
 season date PRIMARY KEY REFERENCES public.baba_rank_closings(month_start),
 status text NOT NULL CHECK(status IN ('pending','paid')), paid_at timestamptz,
 error_code text, CHECK((status='paid')=(paid_at IS NOT NULL)));
CREATE TABLE baba_wall.podium (
 season date REFERENCES baba_wall.closure(season), place integer CHECK(place BETWEEN 1 AND 5),
 member_key text NOT NULL, run_id uuid UNIQUE NOT NULL REFERENCES baba_wall.attempt(id),
 ms integer NOT NULL CHECK(ms>0), receipt uuid NOT NULL UNIQUE, coins integer NOT NULL CHECK(coins>0),
 received_at timestamptz NOT NULL, arrival bigint NOT NULL,
 PRIMARY KEY(season,place),UNIQUE(season,member_key));
ALTER TABLE baba_wall.closure ENABLE ROW LEVEL SECURITY;
ALTER TABLE baba_wall.podium ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON baba_wall.closure,baba_wall.podium FROM PUBLIC;

-- Serialize transitions to checking/won with the settlement snapshot.
ALTER TABLE baba_wall.attempt ADD COLUMN committed bytea NOT NULL DEFAULT ''::bytea;
CREATE FUNCTION baba_wall.checkpoint(uid text,rid uuid,log_bytes bytea) RETURNS void
 LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE r baba_wall.attempt; n int:=octet_length(log_bytes);
BEGIN
 SELECT * INTO STRICT r FROM baba_wall.attempt WHERE member_key=uid AND id=rid AND status='active' FOR UPDATE;
 IF n IS NULL OR n NOT BETWEEN 500 AND 9000 OR n%500<>0
  OR extract(epoch FROM clock_timestamp()-r.started_at)*1000-n*20 NOT BETWEEN 0 AND 5000
  OR EXISTS(SELECT FROM generate_series(0,n-1) i WHERE get_byte(log_bytes,i) NOT IN (0,1,2,4,5,6))
 THEN RAISE EXCEPTION 'invalid checkpoint'; END IF;
 IF log_bytes=r.committed THEN RETURN; END IF;
 IF n<>octet_length(r.committed)+500 OR substring(log_bytes FROM 1 FOR n-500)<>r.committed THEN
  RAISE EXCEPTION 'input changed';
 END IF;
 UPDATE baba_wall.attempt SET committed=log_bytes WHERE id=rid;
END $$;

CREATE FUNCTION baba_wall.guard_run() RETURNS trigger LANGUAGE plpgsql
 SET search_path=pg_catalog AS $$
DECLARE m date;
BEGIN
 IF TG_OP='UPDATE' AND OLD.status='won' THEN RAISE EXCEPTION 'final'; END IF;
 IF NEW.status IN ('checking','won') THEN
  IF NEW.controls IS NULL OR octet_length(NEW.controls) NOT BETWEEN 151 AND 9150
    OR octet_length(NEW.controls)-octet_length(NEW.committed) NOT BETWEEN 0 AND 500
    OR substring(NEW.controls FROM 1 FOR octet_length(NEW.committed))<>NEW.committed
    THEN RAISE EXCEPTION 'incomplete input'; END IF;
  IF NEW.received_at IS NULL THEN RAISE EXCEPTION 'missing receipt'; END IF;
  m:=date_trunc('month',NEW.received_at AT TIME ZONE 'Asia/Seoul')::date;
  PERFORM pg_advisory_xact_lock_shared(481731,m-date '2000-01-01');
  IF EXISTS(SELECT FROM baba_wall.closure WHERE season=m)
    AND NOT (TG_OP='UPDATE' AND OLD.status='checking' AND NEW.received_at=OLD.received_at
      AND NEW.arrival=OLD.arrival AND NEW.member_key=OLD.member_key
      AND EXISTS(SELECT FROM baba_wall.closure WHERE season=m AND status='pending'))
  THEN RAISE EXCEPTION 'closed'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_run BEFORE INSERT OR UPDATE ON baba_wall.attempt
 FOR EACH ROW EXECUTE FUNCTION baba_wall.guard_run();

CREATE FUNCTION baba_wall.settle(m date) RETURNS void LANGUAGE plpgsql
 SET search_path=pg_catalog AS $$
DECLARE w record; amount integer; ref uuid;
BEGIN
 IF NOT EXISTS(SELECT FROM baba_wall.policy WHERE first_month<=m) THEN RETURN; END IF;
 IF m>=date_trunc('month',clock_timestamp() AT TIME ZONE 'Asia/Seoul')::date
   OR m<>date_trunc('month',m::timestamp)::date THEN RAISE EXCEPTION 'invalid season'; END IF;
 PERFORM pg_advisory_xact_lock(481731,m-date '2000-01-01');
 IF NOT EXISTS(SELECT FROM baba_wall.closure WHERE season=m AND status='pending' FOR UPDATE) THEN RETURN; END IF;
 IF EXISTS(SELECT FROM baba_wall.attempt WHERE status='checking' AND received_at>=m::timestamp AT TIME ZONE 'Asia/Seoul'
   AND received_at<(m+interval '1 month') AT TIME ZONE 'Asia/Seoul') THEN
  UPDATE baba_wall.closure SET error_code='checking' WHERE season=m; RETURN;
 END IF;
 FOR w IN SELECT s.*,a.received_at,a.arrival,coalesce(nullif(a.gear_snapshot->>'nickname',''),'회원') AS nickname
  FROM baba_wall.standings s JOIN baba_wall.attempt a USING(id)
  WHERE s.season=m AND s.place<=5 ORDER BY s.member_key
 LOOP
  amount:=baba_raid.rank_coins(false,w.place::integer);
  ref:=gen_random_uuid();
  INSERT INTO baba_wall.podium VALUES(m,w.place,w.member_key,w.id,w.elapsed_ms,ref,amount,w.received_at,w.arrival);
  INSERT INTO public.baba_rpg_member_names(member_id,nickname) VALUES(w.member_key,w.nickname) ON CONFLICT(member_id) DO NOTHING;
  PERFORM public.baba_rpg_member_grant('monthly-wallFish',ref,w.member_key,
   (clock_timestamp() AT TIME ZONE 'Asia/Seoul')::date,0,amount);
 END LOOP;
 UPDATE baba_wall.closure SET status='paid',paid_at=clock_timestamp(),error_code=NULL WHERE season=m;
END $$;
CREATE FUNCTION baba_wall.on_close() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM baba_wall.policy WHERE first_month<=NEW.month_start) THEN RETURN NEW; END IF;
 INSERT INTO baba_wall.closure(season,status) VALUES(NEW.month_start,'pending') ON CONFLICT DO NOTHING;
 BEGIN
  PERFORM baba_wall.settle(NEW.month_start);
 EXCEPTION WHEN OTHERS THEN
  UPDATE baba_wall.closure SET error_code=SQLSTATE WHERE season=NEW.month_start AND status='pending';
  RAISE WARNING 'wall payment pending % %',NEW.month_start,SQLSTATE;
 END;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN
 RAISE WARNING 'wall closure needs reconciliation % %',NEW.month_start,SQLSTATE;
 RETURN NEW;
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA baba_wall FROM PUBLIC;
CREATE TRIGGER baba_pay_wall_prizes AFTER INSERT ON public.baba_rank_closings
 FOR EACH ROW EXECUTE FUNCTION baba_wall.on_close();
-- Private tables, one trusted server entry point. No execution rights for players.
CREATE FUNCTION public.baba_wall_v1(m text,op text,p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
 ts timestamptz:=clock_timestamp(); this_month date:=date_trunc('month',ts AT TIME ZONE 'Asia/Seoul')::date;
 r baba_wall.attempt; snap jsonb; rid uuid; buf bytea; req uuid; result jsonb;
BEGIN
 IF coalesce(m,'')='' OR p IS NULL THEN RAISE EXCEPTION 'auth'; END IF;
 IF NOT EXISTS(SELECT FROM baba_wall.policy WHERE first_month<=this_month) THEN
  RETURN jsonb_build_object('practice',true,'month',to_char(this_month,'YYYY-MM'),'top','[]'::jsonb);
 END IF;
 IF op='board' THEN
  WITH ranked AS (
   SELECT s.place,s.elapsed_ms ms,coalesce(nullif(a.gear_snapshot->>'nickname',''),'회원') AS name,s.member_key
    FROM baba_wall.standings s JOIN baba_wall.attempt a USING(id)
    WHERE s.season=this_month::timestamp AND (s.place<=100 OR s.member_key=m))
  SELECT jsonb_build_object('month',to_char(this_month,'YYYY-MM'),
   'top',coalesce(jsonb_agg(to_jsonb(x)-'member_key' ORDER BY x.place) FILTER(WHERE x.place<=100),'[]'::jsonb),
   'mine',(SELECT to_jsonb(y)-'member_key' FROM ranked y WHERE y.member_key=m))
   INTO result FROM ranked x;
  RETURN result;
 END IF;
 PERFORM pg_advisory_xact_lock(481732,hashtext(m));
 IF op='begin' THEN
  req:=(p->>'request')::uuid;
  UPDATE baba_wall.attempt SET status='expired' WHERE member_key=m AND ((status='active' AND started_at<ts-interval '210 seconds') OR (status='checking' AND received_at<ts-interval '5 minutes'));
  SELECT * INTO r FROM baba_wall.attempt WHERE member_key=m AND request_id=req;
  IF FOUND THEN
   IF r.status<>'active' OR r.started_at<ts-interval '3 seconds' THEN RAISE EXCEPTION 'expired'; END IF;
  ELSE
   IF EXISTS(SELECT FROM baba_wall.attempt WHERE member_key=m AND started_at>ts-interval '3 seconds') THEN RAISE EXCEPTION 'slow down'; END IF;
   SELECT state->'crew'->(state->>'active') INTO snap FROM public.baba_rpg_profiles WHERE member_id=m FOR SHARE;
   IF snap IS NULL OR snap->>'hero' IS NULL THEN RAISE EXCEPTION 'no hero'; END IF;
   INSERT INTO baba_wall.attempt(id,member_key,request_id,started_at,ruleset,seed,gear_snapshot,status)
    VALUES(gen_random_uuid(),m,req,clock_timestamp(),1,floor(random()*4294967296)::bigint,
     jsonb_build_object('nickname',left(p->>'nickname',50),'hero',snap-'bag'-'fish'),'active') RETURNING * INTO r;
  END IF;
  RETURN jsonb_build_object('id',r.id,'seed',r.seed,'hero',r.gear_snapshot->'hero');
 END IF;
 rid:=(p->>'id')::uuid;
 SELECT * INTO STRICT r FROM baba_wall.attempt WHERE id=rid AND member_key=m AND ruleset=1 FOR UPDATE;
 IF op='cancel' AND r.status IN ('active','cancel') THEN
  UPDATE baba_wall.attempt SET status='cancel' WHERE id=rid; RETURN '{}'::jsonb;
 END IF;
 IF op IN ('checkpoint','claim') THEN
  buf:=decode(p->>'hex','hex');
  IF op='checkpoint' THEN PERFORM baba_wall.checkpoint(m,rid,buf); RETURN '{}'::jsonb; END IF;
  IF r.status='won' AND r.controls=buf THEN RETURN jsonb_build_object('ms',r.elapsed_ms); END IF;
  IF r.status<>'active' OR extract(epoch FROM ts-r.started_at)*1000-octet_length(buf)*20 NOT BETWEEN 0 AND 5000
    THEN RAISE EXCEPTION 'bad timing'; END IF;
  UPDATE baba_wall.attempt SET status='checking',received_at=ts,arrival=nextval('baba_wall.arrival_seq'),controls=buf WHERE id=rid;
  RETURN jsonb_build_object('seed',r.seed,'hero',r.gear_snapshot->'hero');
 END IF;
 IF op='resolve' AND r.status='checking' THEN
  UPDATE baba_wall.attempt SET status=CASE WHEN (p->>'success')::boolean THEN 'won' ELSE 'failed' END,
    elapsed_ms=CASE WHEN (p->>'success')::boolean THEN (octet_length(controls)-150)*20 END WHERE id=rid RETURNING * INTO r;
  RETURN jsonb_build_object('ms',r.elapsed_ms);
 END IF;
 RAISE EXCEPTION 'invalid state';
END $$;
REVOKE ALL ON FUNCTION public.baba_wall_v1(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.baba_wall_v1(text,text,jsonb) TO service_role;
CREATE INDEX wall_rate ON baba_wall.attempt(member_key,started_at);

-- Retry only this contest, independently of all existing closings.
CREATE FUNCTION baba_wall.reconcile() RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE m date; first_day date;
BEGIN
 SELECT first_month INTO first_day FROM baba_wall.policy;
 IF first_day IS NULL OR clock_timestamp()<first_day::timestamp AT TIME ZONE 'Asia/Seoul' THEN RETURN; END IF;
 UPDATE baba_wall.attempt SET status='expired' WHERE status='active' AND started_at<clock_timestamp()-interval '210 seconds';
 UPDATE baba_wall.attempt SET status='failed' WHERE status='checking' AND received_at<clock_timestamp()-interval '5 minutes';
 INSERT INTO baba_wall.closure(season,status)
 SELECT month_start,'pending' FROM public.baba_rank_closings WHERE month_start>=first_day ON CONFLICT DO NOTHING;
 FOR m IN SELECT season FROM baba_wall.closure WHERE status='pending' AND season>=first_day ORDER BY season LOOP
  BEGIN
   PERFORM baba_wall.settle(m);
  EXCEPTION WHEN OTHERS THEN
   UPDATE baba_wall.closure SET error_code=SQLSTATE WHERE season=m AND status='pending';
   RAISE WARNING 'wall reconcile pending % %',m,SQLSTATE;
  END;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION baba_wall.reconcile() FROM PUBLIC,anon,authenticated,service_role;
SELECT cron.schedule('baba-wall-recovery-v1','6 * * * *','select baba_wall.reconcile()');

COMMIT;
