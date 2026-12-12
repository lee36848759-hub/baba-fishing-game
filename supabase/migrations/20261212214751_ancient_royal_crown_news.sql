DO $$
DECLARE original text := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
BEGIN
 IF position('''ancientRoyalCrown''' in original)>0 THEN RETURN; END IF;
 IF position('''bladeNecklace''' in original)=0 THEN RAISE EXCEPTION 'Kingdom necklace announcement missing'; END IF;
 EXECUTE replace(original,'''bladeNecklace''','''bladeNecklace'',''ancientRoyalCrown''');
END $$;
