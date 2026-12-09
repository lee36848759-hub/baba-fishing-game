DO $$
DECLARE original text:=pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
BEGIN
 IF position('''blackKnightSpearTip''' in original)>0 THEN RETURN; END IF;
 IF position('''blackKnightReel''' in original)=0 THEN RAISE EXCEPTION 'Missing black knight announcement'; END IF;
 EXECUTE replace(original,'''blackKnightReel''','''blackKnightReel'',''blackKnightSpearTip''');
END $$;
