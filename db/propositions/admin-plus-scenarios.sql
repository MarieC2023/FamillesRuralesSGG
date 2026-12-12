-- Cible jetable explicitement autorisée, avec schéma vide et rôle opérateur activé.
-- Vérifier l'absence de profil Admin+ par une lecture séparée avant de lancer ce test.
-- psql -X -v ON_ERROR_STOP=1 -f admin-plus-scenarios.sql
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '5s';

DO $test$
DECLARE
    op0 uuid := pg_catalog.gen_random_uuid();
    op1 uuid := pg_catalog.gen_random_uuid();
    candidat uuid;
    revision_apres integer;
    ancien bytea := pg_catalog.decode(pg_catalog.repeat('01', 32), 'hex');
    nouveau bytea := pg_catalog.decode(pg_catalog.repeat('02', 32), 'hex');
    mauvais bytea := pg_catalog.decode(pg_catalog.repeat('03', 32), 'hex');
    hachage text := pg_catalog.repeat('a', 32) || ':' || pg_catalog.repeat('b', 128);
BEGIN
    IF pg_catalog.current_database() <> 'neondb' OR current_user <> 'fr_recette_operateur'
       OR current_user <> session_user THEN RAISE EXCEPTION 'Contexte de test inattendu'; END IF;
    BEGIN
        PERFORM 1 FROM app_operateur.code_technique;
        RAISE EXCEPTION 'Lecture directe autorisée à tort';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    candidat := app_operateur.amorcer(op0, 'Fixture de recette', 'fixture.adminplus', hachage, ancien);
    IF NOT EXISTS (SELECT 1 FROM app_operateur.issue(op0) i WHERE i.cible_id = candidat AND i.action = 'operateur_amorcage')
    THEN RAISE EXCEPTION 'Le journal ne couvre pas l’amorçage'; END IF;

    BEGIN
        PERFORM app_operateur.amorcer(pg_catalog.gen_random_uuid(), 'Autre fixture', 'fixture.second', hachage, mauvais);
        RAISE EXCEPTION 'Deuxième amorçage autorisé à tort';
    EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;
    END;
    BEGIN
        PERFORM app_operateur.secourir(op1, mauvais, nouveau, hachage);
        RAISE EXCEPTION 'Mauvais code accepté';
    EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;
    END;
    IF EXISTS (SELECT 1 FROM app_operateur.issue(op1)) THEN RAISE EXCEPTION 'Un échec a été journalisé comme succès'; END IF;
    BEGIN
        -- La collision de référence est évaluée à l’écriture de l’audit, après les mutations.
        PERFORM app_operateur.secourir(op0, ancien, nouveau, hachage);
        RAISE EXCEPTION 'Référence déjà utilisée acceptée';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    revision_apres := app_operateur.secourir(op1, ancien, nouveau, hachage);
    IF revision_apres <> 1
       OR NOT EXISTS (SELECT 1 FROM app_operateur.issue(op1) i WHERE i.cible_id = candidat AND i.action = 'operateur_secours')
    THEN RAISE EXCEPTION 'La collision précédente n’a pas préservé les invariants'; END IF;

    BEGIN
        PERFORM app_operateur.secourir(pg_catalog.gen_random_uuid(), ancien, mauvais, hachage);
        RAISE EXCEPTION 'Ancien code rejoué';
    EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;
    END;
END;
$test$;
ROLLBACK;
