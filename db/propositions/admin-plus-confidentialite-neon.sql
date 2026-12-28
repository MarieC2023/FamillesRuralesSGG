-- Proposition distincte. Installer apres admin-plus-amorcage-post-009.sql.
-- Le proprietaire du registre constate la politique de logs de cette session.
-- La routine ne divulgue qu'un booleen au role operateur et ne lit aucune donnee metier.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '8s';
DO $controle$
BEGIN
  IF current_database() <> 'neondb' OR current_user <> 'neondb_owner' OR session_user <> current_user
     OR NOT pg_catalog.pg_has_role(current_user, 'fr_recette_migration', 'SET')
     OR NOT EXISTS (
       SELECT FROM pg_catalog.pg_namespace
       WHERE nspname = 'app_operateur' AND nspowner = 'fr_recette_migration'::pg_catalog.regrole
     )
     OR pg_catalog.to_regprocedure('app_operateur.confidentialite_amorcage_neon()') IS NOT NULL
     OR NOT EXISTS (
       SELECT FROM pg_catalog.pg_proc AS p
       WHERE p.oid = pg_catalog.to_regprocedure('app_operateur.amorcer(uuid,text,text,text,bytea)')
         AND pg_catalog.md5(p.prosrc) = '0baf453aed9dc83d838bdffc44f36888'
     )
  THEN
    RAISE EXCEPTION 'CONTEXTE_CONFIDENTIALITE_AMORCAGE_REFUSE';
  END IF;
END
$controle$;
SET LOCAL ROLE fr_recette_migration;
GRANT CREATE ON SCHEMA app_operateur TO neondb_owner;
RESET ROLE;
CREATE FUNCTION app_operateur.confidentialite_amorcage_neon()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $preuve$
  SELECT pg_catalog.current_setting('log_statement') = 'none'
     AND pg_catalog.current_setting('log_duration') = 'off'
     AND pg_catalog.current_setting('log_min_duration_statement') = '-1'
     AND pg_catalog.current_setting('log_min_duration_sample') = '-1'
     AND pg_catalog.current_setting('log_transaction_sample_rate') = '0'
     AND pg_catalog.current_setting('log_parameter_max_length_on_error') = '0'
     AND pg_catalog.current_setting('log_error_verbosity') = 'terse'
     AND pg_catalog.current_setting('log_min_error_statement') = 'panic'
     AND pg_catalog.current_setting('debug_print_parse') = 'off'
     AND pg_catalog.current_setting('debug_print_rewritten') = 'off'
     AND pg_catalog.current_setting('debug_print_plan') = 'off'
     AND pg_catalog.current_setting('log_statement_stats') = 'off'
     AND pg_catalog.current_setting('log_parser_stats') = 'off'
     AND pg_catalog.current_setting('log_planner_stats') = 'off'
     AND pg_catalog.current_setting('log_executor_stats') = 'off'
     AND pg_catalog.current_setting('session_preload_libraries') = ''
     AND pg_catalog.current_setting('local_preload_libraries') = ''
     AND pg_catalog.current_setting('auto_explain.log_min_duration', true) IS NULL
     AND pg_catalog.current_setting('pgaudit.log', true) IS NULL
     AND pg_catalog.current_setting('shared_preload_libraries')
       = 'neon,pg_stat_statements,timescaledb,pg_cron,pg_partman_bgw,rag_bge_small_en_v15,rag_jina_reranker_v1_tiny_en,lakebase_vector,lakebase_text'
     AND session_user = 'fr_recette_operateur' AND pg_catalog.current_setting('role') = 'none'
     AND EXISTS (
       SELECT FROM pg_catalog.pg_proc AS p
       WHERE p.oid = pg_catalog.to_regprocedure('app_operateur.amorcer(uuid,text,text,text,bytea)')
         AND p.prosecdef
         AND p.proowner = pg_catalog.to_regrole('fr_recette_operateur_owner')
         AND p.proconfig = ARRAY['search_path=pg_catalog, pg_temp']
         AND pg_catalog.md5(p.prosrc) = '0baf453aed9dc83d838bdffc44f36888'
         AND pg_catalog.has_function_privilege(session_user, p.oid, 'EXECUTE')
     ) AS protege
$preuve$;
REVOKE ALL ON FUNCTION app_operateur.confidentialite_amorcage_neon() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_operateur.confidentialite_amorcage_neon() TO fr_recette_operateur;
SET LOCAL ROLE fr_recette_migration;
REVOKE CREATE ON SCHEMA app_operateur FROM neondb_owner;
RESET ROLE;
DO $final$
BEGIN
  IF pg_catalog.has_schema_privilege(current_user, 'app_operateur', 'CREATE')
     OR pg_catalog.has_function_privilege('fr_recette_service', 'app_operateur.confidentialite_amorcage_neon()', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('fr_recette_operateur', 'app_operateur.confidentialite_amorcage_neon()', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'DROITS_CONFIDENTIALITE_AMORCAGE_NON_CONFORMES';
  END IF;
END
$final$;
COMMIT;
