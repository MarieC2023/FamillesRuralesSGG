-- Lot 04. Proposition prête pour une revue puis un essai en recette.
-- Appliquer uniquement dans la recette vérifiée, via le rôle de migration.
BEGIN;
SET LOCAL search_path TO pg_catalog;

DO $controle$
BEGIN
    IF current_database() <> 'neondb'
       OR current_user <> 'fr_recette_migration'
       OR session_user <> current_user
       OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_auth' AND nspowner = current_user::regrole
       )
       OR NOT has_schema_privilege('fr_recette_service', 'app_auth', 'USAGE')
       OR has_schema_privilege('fr_recette_service', 'app_auth', 'CREATE, USAGE WITH GRANT OPTION')
       OR has_database_privilege('fr_recette_service', current_database(), 'CREATE, TEMPORARY')
    THEN
        RAISE EXCEPTION 'Contexte de migration app_auth non conforme';
    END IF;

    IF EXISTS (
        SELECT 1 FROM app_auth."user"
        WHERE username IS NULL OR username COLLATE "C" !~ '^[a-z0-9_.]{3,30}$'
    ) OR EXISTS (
        SELECT 1 FROM app_auth.account WHERE "providerId" = 'credential'
        GROUP BY "userId" HAVING count(*) > 1
    ) OR EXISTS (
        SELECT 1 FROM app_auth."twoFactor" GROUP BY "userId" HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Données incompatibles à réconcilier avant migration';
    END IF;
END;
$controle$;

ALTER TABLE app_auth."user" ALTER COLUMN username SET NOT NULL;
ALTER TABLE app_auth."user"
    ADD CONSTRAINT app_user_username_canonique CHECK (username COLLATE "C" ~ '^[a-z0-9_.]{3,30}$');

CREATE UNIQUE INDEX app_account_credential_par_user
    ON app_auth.account ("userId") WHERE "providerId" = 'credential';

ALTER TABLE app_auth."twoFactor"
    ADD CONSTRAINT app_two_factor_par_user UNIQUE ("userId");

COMMIT;
