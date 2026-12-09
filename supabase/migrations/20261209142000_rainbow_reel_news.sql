DO $$
DECLARE original text:=pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
BEGIN
 IF position('''rainbowReel''' in original)>0 THEN RETURN; END IF;
 IF position('''deepSeaRod''' in original)=0 THEN RAISE EXCEPTION 'Missing dream island drop announcement'; END IF;
 EXECUTE replace(original,'''deepSeaRod''','''deepSeaRod'',''rainbowReel''');
END $$;
