-- Lot 04. Diagnostic de recette en lecture seule, avant 002 ou après 003.
-- Confirmer la cible Neon et la politique TLS/SCRAM du client séparément.
-- psql -X -v ON_ERROR_STOP=1 -f db/controles/lot04_auth.sql sur connexion de recette autorisée.
BEGIN READ ONLY;
SET LOCAL search_path TO pg_catalog;
SET LOCAL statement_timeout TO '8s';

DO $controle$
BEGIN
    IF current_database() <> 'neondb'
       OR current_user NOT IN ('fr_recette_migration', 'fr_recette_service')
       OR current_user <> session_user
       OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_auth' AND nspowner = 'fr_recette_migration'::regrole
       )
       OR to_regclass('app_auth."user"') IS NULL
       OR to_regclass('app_auth.account') IS NULL
       OR to_regclass('app_auth."twoFactor"') IS NULL
    THEN
        RAISE EXCEPTION 'Contexte de contrôle lot 04 inattendu';
    END IF;
END;
$controle$;

SELECT current_database() AS base, current_user AS role,
       current_setting('server_version_num') AS version,
       current_setting('transaction_read_only') AS lecture_seule,
       has_schema_privilege('fr_recette_service', 'app_auth', 'USAGE') AS service_usage,
       has_schema_privilege('fr_recette_service', 'app_auth', 'CREATE, USAGE WITH GRANT OPTION') AS service_schema_interdit,
       has_database_privilege('fr_recette_service', current_database(), 'CREATE, TEMPORARY') AS service_base_interdite;

SELECT
    (SELECT count(*) FROM app_auth."user"
     WHERE username IS NULL OR username COLLATE "C" !~ '^[a-z0-9_.]{3,30}$') AS identifiants_incompatibles,
    (SELECT count(*) FROM (
        SELECT 1 FROM app_auth.account WHERE "providerId" = 'credential'
        GROUP BY "userId" HAVING count(*) > 1
     ) AS doublons) AS credentials_doubles,
    (SELECT count(*) FROM (
        SELECT 1 FROM app_auth."twoFactor" GROUP BY "userId" HAVING count(*) > 1
     ) AS doublons) AS facteurs_doubles;

SELECT a.attnotnull AS username_obligatoire,
       to_regclass('app_auth.app_account_credential_par_user') IS NOT NULL AS index_credential_present,
       EXISTS (
           SELECT 1 FROM pg_constraint
           WHERE conrelid = 'app_auth."twoFactor"'::regclass
             AND conname = 'app_two_factor_par_user' AND contype = 'u' AND convalidated
       ) AS contrainte_facteur_presente
FROM pg_attribute AS a
WHERE a.attrelid = 'app_auth."user"'::regclass AND a.attname = 'username';

WITH attendu(nom, droits, maj) AS (VALUES
    ('profil_securite', ARRAY['SELECT', 'INSERT'], ARRAY['role', 'etat', 'enrollement_requis', 'revision_acces']),
    ('preuve_session', ARRAY['SELECT', 'INSERT'], ARRAY['usage', 'totp_verifie_le']),
    ('defi_totp', ARRAY['SELECT', 'INSERT', 'DELETE'], ARRAY[]::text[]),
    ('jeton_recuperation', ARRAY['SELECT', 'INSERT'], ARRAY['consomme_le', 'revoque_le']),
    ('compteur_connexion', ARRAY['SELECT', 'INSERT', 'DELETE'], ARRAY['tentatives', 'expire_le']),
    ('journal_securite', ARRAY['INSERT'], ARRAY[]::text[])
), objets AS (
    SELECT *, to_regclass(format('app_auth.%I', nom)) AS table_id FROM attendu
)
SELECT o.nom, o.table_id IS NOT NULL AS table_presente,
       c.relowner = 'fr_recette_migration'::regrole AS proprietaire_attendu,
       CASE WHEN o.table_id IS NOT NULL THEN (
           SELECT count(*) FROM unnest(ARRAY[
               'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN'
           ]) AS action(nom)
           WHERE has_table_privilege('fr_recette_service', o.table_id, action.nom)
               IS DISTINCT FROM (action.nom = ANY(o.droits))
              OR has_table_privilege('fr_recette_service', o.table_id, action.nom || ' WITH GRANT OPTION')
       ) END AS ecarts_table,
       CASE WHEN o.table_id IS NOT NULL THEN (
           SELECT count(*) FROM pg_attribute AS a
           WHERE a.attrelid = o.table_id AND a.attnum > 0 AND NOT a.attisdropped
             AND (
                 has_column_privilege('fr_recette_service', o.table_id, a.attnum, 'UPDATE')
                     IS DISTINCT FROM (a.attname::text = ANY(o.maj))
                 OR has_column_privilege('fr_recette_service', o.table_id, a.attnum, 'UPDATE WITH GRANT OPTION')
                 OR has_column_privilege('fr_recette_service', o.table_id, a.attnum, 'REFERENCES')
             )
       ) END AS ecarts_colonnes
FROM objets AS o LEFT JOIN pg_class AS c ON c.oid = o.table_id
ORDER BY o.nom;

ROLLBACK;
