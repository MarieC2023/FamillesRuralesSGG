-- Candidat Neon B. Exiger une session directe attestée hors bande et le jalon d'exécution.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;
SET LOCAL statement_timeout TO '15s';

DO $controle$
BEGIN
    IF current_setting('fr.neon_b_projet_atteste', true) IS DISTINCT FROM 'odd-king-71032936'
       OR current_database() <> 'neondb'
       OR current_user <> 'neondb_owner' OR session_user <> current_user
       OR current_setting('server_version_num')::integer / 10000 <> 18
       OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN (
            'fr_recette_migration','fr_recette_service','fr_recette_preparation','fr_recette_alertes'
       ))
       OR EXISTS (SELECT 1 FROM pg_namespace WHERE nspname IN ('app_auth','app_preparation','app_alertes','app_operateur','app_journal'))
       OR EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p','v','m','f'))
    THEN RAISE EXCEPTION 'CONTEXTE_AMORCAGE_NEON_B_REFUSE'; END IF;
END;
$controle$;

CREATE ROLE fr_recette_migration LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE fr_recette_service LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE fr_recette_preparation LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE fr_recette_alertes LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;

-- L'autorité conserve l'administration des rôles et peut transférer la propriété à la migration.
-- Aucun des quatre rôles ne devient membre de l'autorité ni d'un autre rôle de recette.
GRANT fr_recette_migration TO neondb_owner WITH SET TRUE, INHERIT FALSE;
REVOKE ALL ON DATABASE neondb FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE neondb TO fr_recette_migration, fr_recette_service, fr_recette_preparation, fr_recette_alertes;
CREATE SCHEMA app_auth AUTHORIZATION fr_recette_migration;
ALTER ROLE fr_recette_service IN DATABASE neondb SET search_path TO app_auth, pg_catalog;

-- Aucun mot de passe n'est créé ici. Sa remise relève de la procédure masquée approuvée.
COMMIT;
