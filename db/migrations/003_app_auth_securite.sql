-- Lot 04. Proposition de schéma et de droits minimaux à vérifier en recette.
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
       OR to_regclass('app_auth.app_account_credential_par_user') IS NULL
       OR NOT has_schema_privilege('fr_recette_service', 'app_auth', 'USAGE')
       OR has_schema_privilege('fr_recette_service', 'app_auth', 'CREATE, USAGE WITH GRANT OPTION')
       OR EXISTS (
           SELECT 1 FROM pg_roles r
           WHERE r.rolname = 'fr_recette_service'
             AND (NOT r.rolcanlogin OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb
               OR r.rolreplication OR r.rolbypassrls
               OR EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid))
       )
       OR EXISTS (
           SELECT 1 FROM pg_default_acl
           WHERE defaclrole = current_user::regrole
             AND defaclnamespace IN (0, 'app_auth'::regnamespace)
       ) THEN
        RAISE EXCEPTION 'Contexte ou ACL par défaut non conformes';
    END IF;
END;
$controle$;

CREATE TABLE app_auth.profil_securite (
    user_id uuid PRIMARY KEY REFERENCES app_auth."user" (id),
    role text NOT NULL CHECK (role IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER')),
    etat text NOT NULL CHECK (etat IN ('invite', 'actif', 'desactive')),
    enrollement_requis boolean NOT NULL DEFAULT false,
    revision_acces integer NOT NULL DEFAULT 0 CHECK (revision_acces >= 0),
    CHECK (NOT enrollement_requis OR role = 'SUPER_ADMIN')
);

CREATE TABLE app_auth.preuve_session (
    session_id uuid PRIMARY KEY REFERENCES app_auth.session (id) ON DELETE CASCADE,
    revision_acces integer NOT NULL,
    usage text NOT NULL CHECK (usage IN ('metier', 'enrollement')),
    totp_verifie_le timestamptz,
    CHECK (usage <> 'enrollement' OR totp_verifie_le IS NULL)
);

CREATE TABLE app_auth.defi_totp (
    empreinte bytea PRIMARY KEY CHECK (octet_length(empreinte) = 32),
    user_id uuid NOT NULL REFERENCES app_auth.profil_securite (user_id),
    revision_acces integer NOT NULL,
    expire_le timestamptz NOT NULL
);
CREATE INDEX defi_totp_echeance ON app_auth.defi_totp (expire_le);

CREATE TABLE app_auth.jeton_recuperation (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    titulaire_id uuid NOT NULL REFERENCES app_auth.profil_securite (user_id),
    initiateur_id uuid NOT NULL REFERENCES app_auth.profil_securite (user_id),
    but text NOT NULL CHECK (but IN ('invitation', 'recuperation')),
    empreinte bytea NOT NULL UNIQUE CHECK (octet_length(empreinte) = 32),
    emis_le timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expire_le timestamptz NOT NULL,
    consomme_le timestamptz,
    revoque_le timestamptz,
    CHECK (expire_le > emis_le),
    CHECK (consomme_le IS NULL OR revoque_le IS NULL)
);
CREATE UNIQUE INDEX jeton_recuperation_non_clos
    ON app_auth.jeton_recuperation (titulaire_id, but)
    WHERE consomme_le IS NULL AND revoque_le IS NULL;
CREATE INDEX jeton_recuperation_echeance ON app_auth.jeton_recuperation (expire_le);

CREATE TABLE app_auth.compteur_connexion (
    dimension text NOT NULL CHECK (dimension IN (
        'connexion_ip', 'connexion_identifiant', 'totp_ip', 'totp_compte', 'recuperation_ip'
    )),
    empreinte bytea NOT NULL CHECK (octet_length(empreinte) = 32),
    tentatives timestamptz[] NOT NULL,
    expire_le timestamptz NOT NULL,
    PRIMARY KEY (dimension, empreinte),
    CHECK (cardinality(tentatives) <= 100)
);
CREATE INDEX compteur_connexion_echeance ON app_auth.compteur_connexion (expire_le);

CREATE TABLE app_auth.journal_securite (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    operation_id uuid NOT NULL UNIQUE,
    acteur_id uuid REFERENCES app_auth.profil_securite (user_id),
    cible_id uuid REFERENCES app_auth.profil_securite (user_id),
    action text NOT NULL,
    resultat text NOT NULL,
    enregistre_le timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX journal_securite_date ON app_auth.journal_securite (enregistre_le);

REVOKE ALL ON app_auth.profil_securite, app_auth.preuve_session, app_auth.defi_totp,
    app_auth.jeton_recuperation, app_auth.compteur_connexion, app_auth.journal_securite FROM PUBLIC;
GRANT SELECT, INSERT ON app_auth.profil_securite TO fr_recette_service;
GRANT UPDATE (role, etat, enrollement_requis, revision_acces) ON app_auth.profil_securite TO fr_recette_service;
GRANT SELECT, INSERT ON app_auth.preuve_session TO fr_recette_service;
GRANT UPDATE (usage, totp_verifie_le) ON app_auth.preuve_session TO fr_recette_service;
GRANT SELECT, INSERT, DELETE ON app_auth.defi_totp TO fr_recette_service;
GRANT SELECT, INSERT ON app_auth.jeton_recuperation TO fr_recette_service;
GRANT UPDATE (consomme_le, revoque_le) ON app_auth.jeton_recuperation TO fr_recette_service;
GRANT SELECT, INSERT, DELETE ON app_auth.compteur_connexion TO fr_recette_service;
GRANT UPDATE (tentatives, expire_le) ON app_auth.compteur_connexion TO fr_recette_service;
GRANT INSERT ON app_auth.journal_securite TO fr_recette_service;

DO $controle_droits$
BEGIN
    IF EXISTS (
        WITH droits(table_cible, autorises) AS (VALUES
            ('app_auth.profil_securite', ARRAY['SELECT', 'INSERT']),
            ('app_auth.preuve_session', ARRAY['SELECT', 'INSERT']),
            ('app_auth.defi_totp', ARRAY['SELECT', 'INSERT', 'DELETE']),
            ('app_auth.jeton_recuperation', ARRAY['SELECT', 'INSERT']),
            ('app_auth.compteur_connexion', ARRAY['SELECT', 'INSERT', 'DELETE']),
            ('app_auth.journal_securite', ARRAY['INSERT'])
        )
        SELECT 1 FROM droits
        CROSS JOIN unnest(ARRAY[
            'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN'
        ]) AS action(nom)
        WHERE has_table_privilege('fr_recette_service', table_cible, action.nom)
                  IS DISTINCT FROM (action.nom = ANY(autorises))
           OR has_table_privilege('fr_recette_service', table_cible, action.nom || ' WITH GRANT OPTION')
    ) OR EXISTS (
        WITH droits(table_cible, modifiables) AS (VALUES
            ('app_auth.profil_securite'::regclass, ARRAY['role', 'etat', 'enrollement_requis', 'revision_acces']),
            ('app_auth.jeton_recuperation'::regclass, ARRAY['consomme_le', 'revoque_le']),
            ('app_auth.compteur_connexion'::regclass, ARRAY['tentatives', 'expire_le']),
            ('app_auth.preuve_session'::regclass, ARRAY['usage', 'totp_verifie_le']),
            ('app_auth.defi_totp'::regclass, ARRAY[]::text[]),
            ('app_auth.journal_securite'::regclass, ARRAY[]::text[])
        )
        SELECT 1 FROM droits JOIN pg_attribute a ON a.attrelid = table_cible
        WHERE a.attnum > 0 AND NOT a.attisdropped
          AND (
            has_column_privilege('fr_recette_service', a.attrelid, a.attnum, 'UPDATE')
                IS DISTINCT FROM (a.attname::text = ANY(modifiables))
            OR has_column_privilege('fr_recette_service', a.attrelid, a.attnum, 'UPDATE WITH GRANT OPTION')
            OR has_column_privilege('fr_recette_service', a.attrelid, a.attnum, 'REFERENCES')
          )
    ) OR has_schema_privilege('fr_recette_service', 'app_auth', 'CREATE')
      OR has_database_privilege('fr_recette_service', current_database(), 'CREATE, TEMPORARY')
      OR has_table_privilege('fr_recette_service', 'app_auth."user"', 'DELETE')
      OR has_table_privilege('fr_recette_service', 'app_auth.account', 'DELETE')
      OR has_any_column_privilege('fr_recette_service', 'app_auth.verification', 'UPDATE')
      OR has_schema_privilege('fr_recette_service', 'public', 'CREATE')
    THEN
        RAISE EXCEPTION 'Droits effectifs du service incompatibles avec le lot 04';
    END IF;
END;
$controle_droits$;

COMMIT;
