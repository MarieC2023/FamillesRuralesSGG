-- Proposition Lot 04. Connexion directe fr_recette_migration après préparation distincte par neondb_owner.
-- Valider d'abord exclusivement sur une fixture jetable neondb.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF pg_catalog.current_database() <> 'neondb'
       OR current_user <> 'fr_recette_migration' OR session_user <> current_user
       OR current_setting('server_version_num')::integer / 10000 <> 18
       OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_namespace n WHERE n.nspname = 'app_journal'
           AND n.nspowner = current_user::regrole AND n.nspacl IS NULL
           AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE relnamespace = n.oid)
           AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE pronamespace = n.oid))
       OR (SELECT count(*) FROM pg_catalog.pg_roles WHERE rolname IN
            ('fr_recette_journal_owner','fr_recette_journal_lecteur') AND NOT rolcanlogin AND NOT rolinherit
            AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication AND NOT rolbypassrls) <> 2
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members m
           WHERE m.member IN ('fr_recette_journal_owner'::regrole,'fr_recette_journal_lecteur'::regrole)
              OR (m.roleid IN ('fr_recette_journal_owner'::regrole,'fr_recette_journal_lecteur'::regrole) AND NOT (
                  (m.member = 'neondb_owner'::regrole AND m.admin_option AND NOT m.set_option AND NOT m.inherit_option)
                  OR (m.roleid = 'fr_recette_journal_owner'::regrole AND m.member = current_user::regrole
                      AND NOT m.admin_option AND m.set_option AND NOT m.inherit_option))))
       OR NOT pg_catalog.pg_has_role(current_user,'fr_recette_journal_owner','SET')
       OR pg_catalog.to_regclass('app_auth.journal_securite') IS NULL
       OR pg_catalog.has_database_privilege('fr_recette_service', 'neondb', 'CREATE')
       OR pg_catalog.has_table_privilege('fr_recette_service', 'app_auth.journal_securite', 'SELECT')
       OR pg_catalog.has_any_column_privilege('fr_recette_service', 'app_auth.journal_securite', 'SELECT')
    THEN RAISE EXCEPTION 'Preconditions du journal des comptes non satisfaites'; END IF;
END;
$controle$;

REVOKE ALL ON SCHEMA app_journal FROM PUBLIC;
GRANT USAGE ON SCHEMA app_auth TO fr_recette_journal_owner;
GRANT SELECT (operation_id, acteur_id, cible_id, action, enregistre_le)
    ON app_auth.journal_securite TO fr_recette_journal_owner;

GRANT USAGE, CREATE ON SCHEMA app_journal TO fr_recette_journal_owner;
SET LOCAL ROLE fr_recette_journal_owner;
CREATE VIEW app_journal.comptes WITH (security_barrier = true, security_invoker = false) AS
SELECT operation_id AS id, enregistre_le AS at, action, acteur_id AS acteur, cible_id AS cible
FROM app_auth.journal_securite
WHERE action IN ('compte_cree', 'compte_active', 'role_modifie', 'compte_desactive', 'acces_recupere')
  AND enregistre_le <= pg_catalog.statement_timestamp()
  AND (enregistre_le AT TIME ZONE 'UTC') + interval '3 months'
      > pg_catalog.statement_timestamp() AT TIME ZONE 'UTC';
REVOKE ALL ON app_journal.comptes FROM PUBLIC;
GRANT SELECT ON app_journal.comptes TO fr_recette_journal_lecteur;
RESET ROLE;
REVOKE CREATE ON SCHEMA app_journal FROM fr_recette_journal_owner;
GRANT USAGE ON SCHEMA app_journal TO fr_recette_journal_lecteur;
COMMIT;
