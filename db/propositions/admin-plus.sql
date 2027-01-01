-- Proposition à relire. Recette directe seulement, après 001, 002 et 003.
-- Les deux rôles et l'habilitation temporaire de l'autorité DDL sont des prérequis distincts.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user
       OR NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_namespace n
           WHERE n.nspname = 'app_operateur' AND n.nspowner = current_user::pg_catalog.regrole
             AND coalesce(n.nspacl, pg_catalog.acldefault('n', n.nspowner)) = pg_catalog.acldefault('n', n.nspowner)
             AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE relnamespace = n.oid)
             AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE pronamespace = n.oid)
       )
       OR NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_roles
           WHERE rolname = 'fr_recette_operateur_owner' AND NOT rolcanlogin AND NOT rolsuper
             AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication
       )
       OR NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_roles
           WHERE rolname = 'fr_recette_operateur' AND NOT rolsuper AND NOT rolbypassrls
             AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication AND NOT rolcanlogin
       )
       OR EXISTS (
           SELECT 1 FROM pg_catalog.pg_auth_members
           WHERE member IN ('fr_recette_operateur'::pg_catalog.regrole, 'fr_recette_operateur_owner'::pg_catalog.regrole)
              OR (roleid IN ('fr_recette_operateur'::pg_catalog.regrole, 'fr_recette_operateur_owner'::pg_catalog.regrole)
                  AND NOT (
                      (member = 'neondb_owner'::pg_catalog.regrole AND admin_option AND NOT set_option AND NOT inherit_option)
                      OR (roleid = 'fr_recette_operateur_owner'::pg_catalog.regrole
                          AND member = current_user::pg_catalog.regrole AND NOT admin_option AND set_option AND NOT inherit_option)
                  ))
       )
       OR EXISTS (
           SELECT 1 FROM pg_catalog.pg_default_acl
           WHERE defaclrole IN (current_user::pg_catalog.regrole, 'fr_recette_operateur_owner'::pg_catalog.regrole)
             AND defaclnamespace IN (0, 'app_operateur'::pg_catalog.regnamespace)
       )
       OR NOT pg_catalog.pg_has_role(current_user, 'fr_recette_operateur_owner', 'SET')
       OR pg_catalog.pg_has_role('fr_recette_service', 'fr_recette_operateur_owner', 'MEMBER')
       OR pg_catalog.has_schema_privilege('fr_recette_operateur', 'app_auth', 'USAGE, CREATE')
    THEN
        RAISE EXCEPTION 'Contexte opérateur non conforme';
    END IF;
END
$controle$;

REVOKE ALL ON SCHEMA app_operateur FROM PUBLIC;
GRANT USAGE ON SCHEMA app_operateur TO fr_recette_operateur, fr_recette_operateur_owner;
GRANT CREATE ON SCHEMA app_operateur TO fr_recette_operateur_owner;

CREATE TABLE app_operateur.ancrage (
    singleton boolean PRIMARY KEY CHECK (singleton),
    titulaire_id uuid NOT NULL UNIQUE REFERENCES app_auth.profil_securite(user_id)
);
CREATE TABLE app_operateur.code_technique (
    revision integer PRIMARY KEY CHECK (revision >= 0),
    empreinte bytea NOT NULL UNIQUE CHECK (pg_catalog.octet_length(empreinte) = 32),
    consomme_le timestamptz
);
CREATE UNIQUE INDEX code_technique_unique_actif
    ON app_operateur.code_technique ((true)) WHERE consomme_le IS NULL;

CREATE TABLE app_operateur.operation (
    operation_id uuid PRIMARY KEY,
    cible_id uuid NOT NULL REFERENCES app_operateur.ancrage(titulaire_id),
    action text NOT NULL CHECK (action IN ('operateur_amorcage', 'operateur_secours')),
    enregistre_le timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON app_operateur.ancrage, app_operateur.code_technique, app_operateur.operation FROM PUBLIC;
GRANT INSERT (operation_id, cible_id, action), SELECT (operation_id, cible_id, action, enregistre_le)
    ON app_operateur.operation TO fr_recette_operateur_owner;
GRANT SELECT (singleton, titulaire_id), INSERT (singleton, titulaire_id)
    ON app_operateur.ancrage TO fr_recette_operateur_owner;
GRANT SELECT (revision, empreinte, consomme_le), INSERT (revision, empreinte), UPDATE (consomme_le)
    ON app_operateur.code_technique TO fr_recette_operateur_owner;

GRANT USAGE ON SCHEMA app_auth TO fr_recette_operateur_owner;
GRANT INSERT (id, name, email, "emailVerified", username, "displayUsername", "twoFactorEnabled"),
    SELECT (id), UPDATE ("twoFactorEnabled", "updatedAt") ON app_auth."user" TO fr_recette_operateur_owner;
GRANT INSERT ("accountId", "providerId", "userId", password, "updatedAt"),
    SELECT ("userId", "providerId"), UPDATE (password, "updatedAt") ON app_auth.account TO fr_recette_operateur_owner;
GRANT INSERT (user_id, role, etat, enrollement_requis),
    SELECT (user_id, role, etat, revision_acces), UPDATE (revision_acces, enrollement_requis)
    ON app_auth.profil_securite TO fr_recette_operateur_owner;
GRANT SELECT ("userId"), DELETE ON app_auth.session, app_auth."twoFactor" TO fr_recette_operateur_owner;
GRANT SELECT (user_id), DELETE ON app_auth.defi_totp TO fr_recette_operateur_owner;
GRANT SELECT (identifier, value), DELETE ON app_auth.verification TO fr_recette_operateur_owner;
GRANT SELECT (titulaire_id, consomme_le, revoque_le), UPDATE (revoque_le)
    ON app_auth.jeton_recuperation TO fr_recette_operateur_owner;
GRANT INSERT (operation_id, cible_id, action, resultat)
    ON app_auth.journal_securite TO fr_recette_operateur_owner;

CREATE FUNCTION app_operateur.amorcer(p_operation uuid, p_nom text, p_identifiant text,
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
       OR EXISTS (SELECT 1 FROM app_auth.profil_securite WHERE role = 'SUPER_ADMIN')
    THEN RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Amorçage indisponible'; END IF;

    INSERT INTO app_auth."user" (id, name, email, "emailVerified", username, "displayUsername", "twoFactorEnabled")
        VALUES (cible, pg_catalog.btrim(p_nom), cible::text || '@comptes.invalid', false, p_identifiant, p_identifiant, false);
    INSERT INTO app_auth.account ("accountId", "providerId", "userId", password, "updatedAt")
        VALUES (cible::text, 'credential', cible, p_hachage, pg_catalog.clock_timestamp());
    INSERT INTO app_auth.profil_securite (user_id, role, etat, enrollement_requis)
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

CREATE FUNCTION app_operateur.secourir(p_operation uuid, p_code bytea,
    p_nouveau_code bytea, p_hachage text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    cible uuid;
    revision_live integer;
    generation_code integer;
    lignes integer;
BEGIN
    IF p_operation IS NULL
       OR p_code IS NULL OR pg_catalog.octet_length(p_code) <> 32
       OR p_nouveau_code IS NULL OR pg_catalog.octet_length(p_nouveau_code) <> 32
       OR p_code = p_nouveau_code OR p_hachage IS NULL OR p_hachage !~ '^[0-9a-f]{32}:[0-9a-f]{128}$'
    THEN RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Paramètres opérateur invalides'; END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(46821, 41);
    SELECT p.user_id, p.revision_acces INTO cible, revision_live
        FROM app_operateur.ancrage a
        JOIN app_auth.profil_securite p ON p.user_id = a.titulaire_id
        WHERE a.singleton AND p.role = 'SUPER_ADMIN' AND p.etat = 'actif'
        FOR UPDATE OF p;
    IF cible IS NULL OR revision_live >= 2147483647
    THEN RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Secours indisponible'; END IF;

    UPDATE app_operateur.code_technique SET consomme_le = pg_catalog.clock_timestamp()
        WHERE empreinte = p_code AND consomme_le IS NULL AND revision < 2147483647
        RETURNING revision INTO generation_code;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Secours indisponible'; END IF;

    UPDATE app_auth.profil_securite SET revision_acces = revision_live + 1, enrollement_requis = true
        WHERE user_id = cible;
    UPDATE app_auth.account SET password = p_hachage, "updatedAt" = pg_catalog.clock_timestamp()
        WHERE "userId" = cible AND "providerId" = 'credential';
    GET DIAGNOSTICS lignes = ROW_COUNT;
    IF lignes <> 1 THEN RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Secours indisponible'; END IF;
    UPDATE app_auth."user" SET "twoFactorEnabled" = false, "updatedAt" = pg_catalog.clock_timestamp()
        WHERE id = cible;
    DELETE FROM app_auth.session WHERE "userId" = cible;
    DELETE FROM app_auth.defi_totp WHERE user_id = cible;
    -- Formats Better Auth 1.7.29, avec storeIdentifier en clair et OTP désactivé.
    WITH defis AS MATERIALIZED (
        SELECT v.identifier
        FROM app_auth.verification v
        WHERE v.value = cible::text AND v.identifier ~ '^2fa-[a-zA-Z0-9_-]{20}$'
    )
    DELETE FROM app_auth.verification v
    WHERE (v.value = cible::text AND v.identifier ~ '^trust-device-[a-zA-Z0-9_-]{32}$')
        OR EXISTS (
            SELECT 1 FROM defis d WHERE v.identifier = d.identifier
                OR v.identifier = '2fa-attempts-' || d.identifier
        );
    DELETE FROM app_auth."twoFactor" WHERE "userId" = cible;
    UPDATE app_auth.jeton_recuperation SET revoque_le = pg_catalog.clock_timestamp()
        WHERE titulaire_id = cible AND consomme_le IS NULL AND revoque_le IS NULL;
    INSERT INTO app_operateur.code_technique (revision, empreinte) VALUES (generation_code + 1, p_nouveau_code);
    INSERT INTO app_operateur.operation (operation_id, cible_id, action)
        VALUES (p_operation, cible, 'operateur_secours');
    INSERT INTO app_auth.journal_securite (operation_id, cible_id, action, resultat)
        VALUES (p_operation, cible, 'operateur_secours', 'reussi');
    RETURN revision_live + 1;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Conflit opérateur';
END
$$;

CREATE FUNCTION app_operateur.issue(p_operation uuid)
RETURNS TABLE(cible_id uuid, action text, resultat text, enregistre_le timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
    SELECT o.cible_id, o.action, 'reussi'::text, o.enregistre_le
    FROM app_operateur.operation o
    JOIN app_operateur.ancrage a ON a.titulaire_id = o.cible_id AND a.singleton
    WHERE o.operation_id = p_operation
$$;

REVOKE ALL ON FUNCTION app_operateur.amorcer(uuid,text,text,text,bytea),
    app_operateur.secourir(uuid,bytea,bytea,text), app_operateur.issue(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_operateur.amorcer(uuid,text,text,text,bytea),
    app_operateur.secourir(uuid,bytea,bytea,text), app_operateur.issue(uuid) TO fr_recette_operateur;
ALTER FUNCTION app_operateur.amorcer(uuid,text,text,text,bytea) OWNER TO fr_recette_operateur_owner;
ALTER FUNCTION app_operateur.secourir(uuid,bytea,bytea,text) OWNER TO fr_recette_operateur_owner;
ALTER FUNCTION app_operateur.issue(uuid) OWNER TO fr_recette_operateur_owner;
REVOKE CREATE ON SCHEMA app_operateur FROM fr_recette_operateur_owner;

COMMIT;
