-- Cible attestée, sous neondb_owner. Aucune valeur de connexion dans ce fichier.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;
DO $controle$
DECLARE
  brut oid := (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
               WHERE n.nspname='app_auth' AND c.relname='journal_securite');
BEGIN
  IF current_database() <> 'neondb' OR current_user <> 'neondb_owner'
     OR session_user <> current_user OR NOT EXISTS (
       SELECT FROM pg_roles WHERE rolname = 'fr_recette_journal_lecteur' AND NOT rolcanlogin AND NOT rolinherit
       AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls
     ) THEN RAISE EXCEPTION 'Contexte du lecteur inattendu'; END IF;
  IF brut IS NULL OR NOT has_schema_privilege('fr_recette_journal_lecteur', 'app_journal', 'USAGE')
     OR NOT has_table_privilege('fr_recette_journal_lecteur', 'app_journal.comptes', 'SELECT')
     OR has_table_privilege('fr_recette_journal_lecteur', 'app_journal.comptes', 'INSERT,UPDATE,DELETE,TRUNCATE,SELECT WITH GRANT OPTION')
     OR has_any_column_privilege('fr_recette_journal_lecteur', brut, 'SELECT,INSERT,UPDATE')
     OR has_table_privilege('fr_recette_journal_lecteur', brut, 'DELETE')
     OR has_any_column_privilege('fr_recette_service', 'app_journal.comptes', 'SELECT')
     OR EXISTS (SELECT FROM pg_auth_members WHERE member = 'fr_recette_journal_lecteur'::regrole)
  THEN RAISE EXCEPTION 'Privilèges du lecteur inattendus'; END IF;
END;
$controle$;
ALTER ROLE fr_recette_journal_lecteur LOGIN;
COMMIT;
