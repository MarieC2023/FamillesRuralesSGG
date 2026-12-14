-- Prévol sans écriture sur la future branche jetable dérivée de Neon B.
-- L'hôte direct de cette branche doit être épinglé par le lanceur avant connexion.
BEGIN READ ONLY;
SET LOCAL search_path TO pg_catalog, pg_temp;
SET LOCAL statement_timeout TO '8s';
DO $frontiere$
BEGIN
    IF current_database() <> 'neondb'
       OR current_user <> 'fr_recette_migration' OR session_user <> current_user
       OR current_setting('server_version_num')::integer / 10000 <> 18
       OR to_regclass('app_operateur.ancrage') IS NULL OR to_regclass('app_journal.comptes') IS NULL
       OR (SELECT count(*) FROM pg_roles WHERE rolname IN
          ('fr_recette_operateur', 'fr_recette_operateur_owner', 'fr_recette_journal_lecteur', 'fr_recette_journal_owner')
          AND NOT rolcanlogin AND NOT rolinherit AND NOT rolsuper AND NOT rolcreaterole
          AND NOT rolcreatedb AND NOT rolreplication AND NOT rolbypassrls) <> 4
       OR pg_has_role(current_user, 'fr_recette_operateur_owner', 'SET')
       OR pg_has_role(current_user, 'fr_recette_journal_owner', 'SET')
       OR pg_has_role('fr_recette_service', 'fr_recette_operateur_owner', 'SET')
       OR pg_has_role('fr_recette_service', 'fr_recette_journal_owner', 'SET')
       OR has_any_column_privilege('fr_recette_service', 'app_journal.comptes', 'SELECT')
       OR NOT has_table_privilege('fr_recette_journal_lecteur', 'app_journal.comptes', 'SELECT')
    THEN RAISE EXCEPTION 'FRONTIERE_PARCOURS_REFUSEE'; END IF;
END;
$frontiere$;
SELECT NOT EXISTS (SELECT 1 FROM app_operateur.ancrage)
   AND NOT EXISTS (SELECT 1 FROM app_auth.profil_securite WHERE role = 'SUPER_ADMIN') AS admin_plus_disponible,
   NOT EXISTS (SELECT 1 FROM app_auth.journal_securite) AS journal_vide;
ROLLBACK;
