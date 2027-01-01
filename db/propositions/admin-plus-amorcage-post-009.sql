-- Maintenance exclusivement sur la branche Neon B attestee hors SQL.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '8s';
DO $controle$
BEGIN
  IF current_database() <> 'neondb' OR current_user <> 'neondb_owner' OR session_user <> current_user
     OR EXISTS (
       SELECT FROM pg_catalog.pg_auth_members
       WHERE roleid = 'fr_recette_operateur_owner'::pg_catalog.regrole
         AND member = 'fr_recette_migration'::pg_catalog.regrole
     )
     OR pg_catalog.pg_has_role(current_user, 'fr_recette_operateur_owner', 'SET')
     OR pg_catalog.has_schema_privilege('fr_recette_operateur_owner', 'app_operateur', 'CREATE')
     OR NOT pg_catalog.pg_has_role(current_user, 'fr_recette_migration', 'SET')
     OR NOT EXISTS (
       SELECT FROM pg_catalog.pg_namespace
       WHERE nspname = 'app_operateur' AND nspowner = 'fr_recette_migration'::pg_catalog.regrole
     )
  THEN
    RAISE EXCEPTION 'CONTEXTE_MAINTENANCE_AMORCAGE_REFUSE';
  END IF;
END
$controle$;
GRANT fr_recette_operateur_owner TO fr_recette_migration WITH SET TRUE, INHERIT FALSE, ADMIN FALSE;
SET LOCAL ROLE fr_recette_migration;
GRANT CREATE ON SCHEMA app_operateur TO fr_recette_operateur_owner;
SET LOCAL ROLE fr_recette_operateur_owner;
-- Proposition locale, non appliquee a Neon.
-- Appliquer uniquement dans la transaction de maintenance autorisee,
-- en tant que fr_recette_operateur_owner, sur la branche de recette attestee.
DO $prevol$
BEGIN
  IF current_database() <> 'neondb'
     OR current_user <> 'fr_recette_operateur_owner'
     OR NOT EXISTS (
       SELECT FROM pg_catalog.pg_proc AS p
       WHERE p.oid = 'app_operateur.amorcer(uuid,text,text,text,bytea)'::pg_catalog.regprocedure
         AND p.proowner = current_user::pg_catalog.regrole
         AND p.prosecdef
         AND pg_catalog.md5(p.prosrc) = 'efd35a1f288a83235ef2f38323d3f4d6'
     )
     OR NOT EXISTS (
       SELECT FROM pg_catalog.pg_attribute
       WHERE attrelid = 'app_auth.profil_securite'::pg_catalog.regclass
         AND attname = 'role_metier' AND NOT attisdropped
     )
     OR EXISTS (
       SELECT FROM pg_catalog.pg_attribute
       WHERE attrelid = 'app_auth.profil_securite'::pg_catalog.regclass
         AND attname = 'role' AND NOT attisdropped
     )
  THEN
    RAISE EXCEPTION 'CONTEXTE_REPRISE_AMORCAGE_REFUSE';
  END IF;
END
$prevol$;

CREATE OR REPLACE FUNCTION app_operateur.amorcer(p_operation uuid, p_nom text, p_identifiant text,
    p_hachage text, p_empreinte bytea)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    cible uuid := pg_catalog.gen_random_uuid();
BEGIN
    IF p_operation IS NULL OR p_identifiant IS NULL OR p_identifiant !~ '^[a-z0-9_.]{3,30}$'
       OR p_nom IS NULL OR pg_catalog.length(pg_catalog.btrim(p_nom)) NOT BETWEEN 1 AND 120
       OR p_hachage IS NULL OR p_hachage !~ '^[0-9a-f]{32}:[0-9a-f]{128}$'
       OR p_empreinte IS NULL OR pg_catalog.octet_length(p_empreinte) <> 32
    THEN RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Paramètres opérateur invalides'; END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(46821, 41);
    IF EXISTS (SELECT 1 FROM app_operateur.ancrage WHERE singleton)
       OR EXISTS (SELECT 1 FROM app_auth.profil_securite WHERE role_metier = 'SUPER_ADMIN')
    THEN RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Amorçage indisponible'; END IF;

    INSERT INTO app_auth."user" (id, name, email, "emailVerified", username, "displayUsername", "twoFactorEnabled")
        VALUES (cible, pg_catalog.btrim(p_nom), cible::text || '@comptes.invalid', false, p_identifiant, p_identifiant, false);
    INSERT INTO app_auth.account ("accountId", "providerId", "userId", password, "updatedAt")
        VALUES (cible::text, 'credential', cible, p_hachage, pg_catalog.clock_timestamp());
    INSERT INTO app_auth.profil_securite (user_id, role_metier, etat, enrollement_requis)
        VALUES (cible, 'SUPER_ADMIN', 'actif', true);
    INSERT INTO app_operateur.ancrage (singleton, titulaire_id) VALUES (true, cible);
    INSERT INTO app_operateur.code_technique (revision, empreinte) VALUES (0, p_empreinte);
    INSERT INTO app_operateur.operation (operation_id, cible_id, action)
        VALUES (p_operation, cible, 'operateur_amorcage');
    INSERT INTO app_auth.journal_securite (operation_id, cible_id, action, resultat)
        VALUES (p_operation, cible, 'operateur_amorcage', 'reussi');
    RETURN cible;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Conflit opérateur';
END
$$;

SET LOCAL ROLE fr_recette_migration;
REVOKE CREATE ON SCHEMA app_operateur FROM fr_recette_operateur_owner;
RESET ROLE;
REVOKE fr_recette_operateur_owner FROM fr_recette_migration;
DO $final$
BEGIN
  IF pg_catalog.pg_has_role('fr_recette_migration', 'fr_recette_operateur_owner', 'MEMBER')
     OR pg_catalog.pg_has_role(current_user, 'fr_recette_operateur_owner', 'SET')
     OR pg_catalog.has_schema_privilege('fr_recette_operateur_owner', 'app_operateur', 'CREATE')
     OR pg_catalog.has_function_privilege('fr_recette_service', 'app_operateur.amorcer(uuid,text,text,text,bytea)', 'EXECUTE')
     OR pg_catalog.has_table_privilege('fr_recette_operateur', 'app_auth.profil_securite', 'INSERT')
     OR NOT pg_catalog.has_function_privilege('fr_recette_operateur', 'app_operateur.amorcer(uuid,text,text,text,bytea)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'DROITS_MAINTENANCE_AMORCAGE_NON_RESTITUES';
  END IF;
END
$final$;
COMMIT;
