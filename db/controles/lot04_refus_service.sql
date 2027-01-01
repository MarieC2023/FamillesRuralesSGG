-- Lot 04. Contrôle de droits sous le rôle de service, après 002/003.
-- Les requêtes d’exercice ciblent un ensemble vide; la transaction est toujours annulée.
-- Confirmer la cible réelle hors bande avant une exécution autorisée.
BEGIN;
SET LOCAL search_path TO pg_catalog;
SET LOCAL statement_timeout TO '8s';

DO $controle$
DECLARE
    instruction text;
BEGIN
    IF current_database() <> 'neondb'
       OR current_user <> 'fr_recette_service'
       OR current_user <> session_user
       OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_auth' AND nspowner = 'fr_recette_migration'::regrole
       )
       OR to_regclass('app_auth.journal_securite') IS NULL
    THEN
        RAISE EXCEPTION 'Contexte de contrôle des refus non conforme';
    END IF;

    -- Gestes autorisés avec contrôle SQL effectif, sans ligne cible.
    UPDATE app_auth.profil_securite SET revision_acces = 0 WHERE false;
    UPDATE app_auth.preuve_session SET totp_verifie_le = NULL WHERE false;
    UPDATE app_auth.jeton_recuperation SET revoque_le = NULL WHERE false;
    DELETE FROM app_auth.defi_totp WHERE false;

    FOREACH instruction IN ARRAY ARRAY[
        'SELECT 1 FROM app_auth.journal_securite WHERE false',
        'UPDATE app_auth.journal_securite SET action = NULL WHERE false',
        'DELETE FROM app_auth.journal_securite WHERE false',
        'UPDATE app_auth.profil_securite SET user_id = NULL WHERE false',
        'UPDATE app_auth.preuve_session SET revision_acces = 0 WHERE false',
        'UPDATE app_auth.jeton_recuperation SET expire_le = NULL WHERE false',
        'UPDATE app_auth.verification SET value = NULL WHERE false',
        'DELETE FROM app_auth."user" WHERE false',
        'DELETE FROM app_auth.account WHERE false'
    ] LOOP
        BEGIN
            EXECUTE instruction;
            RAISE EXCEPTION 'Un refus de permission attendu ne s’est pas produit';
        EXCEPTION WHEN insufficient_privilege THEN
            -- 42501 est le seul SQLSTATE accepté.
            NULL;
        END;
    END LOOP;

    IF has_database_privilege(current_user, current_database(), 'CREATE, TEMPORARY')
       OR has_schema_privilege(current_user, 'app_auth', 'CREATE, USAGE WITH GRANT OPTION')
       OR has_schema_privilege(current_user, 'public', 'CREATE')
       OR has_table_privilege(current_user, 'app_auth.journal_securite', 'INSERT WITH GRANT OPTION')
    THEN
        RAISE EXCEPTION 'Droits de création ou de délégation inattendus';
    END IF;
END;
$controle$;

ROLLBACK;
