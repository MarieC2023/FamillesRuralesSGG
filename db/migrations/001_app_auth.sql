-- Lot 03. Better Auth 1.7.29, PostgreSQL 18, UUID, username et twoFactor.
-- Cible approuvable : recette / neondb, connexion directe de fr_recette_migration.
-- Le schéma app_auth doit avoir été créé par l’amorçage administratif.
-- Appliquer avec arrêt sur erreur côté client, après vérification de la cible.

BEGIN;

DO $preflight$
BEGIN
    IF current_database() <> 'neondb'
       OR current_user <> 'fr_recette_migration'
       OR session_user <> current_user
       OR NOT EXISTS (
           SELECT 1
           FROM pg_catalog.pg_namespace
           WHERE nspname = 'app_auth'
             AND nspowner = current_user::regrole
       )
       OR EXISTS (
           SELECT 1
           FROM pg_catalog.pg_class AS c
           JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
           WHERE n.nspname = 'app_auth'
       )
    THEN
        RAISE EXCEPTION 'Preconditions de la migration app_auth non satisfaites';
    END IF;
END;
$preflight$;

-- Reprendre les contrôles d'habilitation dans la session qui applique le SQL.
SET LOCAL search_path TO pg_catalog;

DO $check_before$
DECLARE
    migration_oid oid := 'fr_recette_migration'::regrole;
    service_oid oid := 'fr_recette_service'::regrole;
    schema_oid oid := 'app_auth'::regnamespace;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_roles AS r
        WHERE r.oid IN (migration_oid, service_oid)
          AND (NOT r.rolcanlogin OR NOT r.rolinherit OR r.rolsuper
               OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication
               OR r.rolbypassrls OR r.rolvaliduntil <= now()
               OR r.rolconnlimit <> -1
               OR NOT has_database_privilege(r.oid, current_database(), 'CONNECT')
               OR has_database_privilege(r.oid, current_database(), 'CONNECT WITH GRANT OPTION')
               OR has_database_privilege(r.oid, current_database(), 'CREATE, TEMPORARY')
               OR EXISTS (SELECT 1 FROM pg_auth_members AS m WHERE m.member = r.oid)
               OR EXISTS (
                   SELECT 1 FROM pg_namespace AS n
                   WHERE n.oid <> schema_oid AND has_schema_privilege(r.oid, n.oid, 'CREATE')
               ))
    ) THEN
        RAISE EXCEPTION 'Attributs, appartenances ou droits de recette inattendus';
    END IF;

    IF EXISTS (
        SELECT 1 FROM pg_default_acl
        WHERE defaclrole IN (migration_oid, service_oid)
          AND defaclnamespace IN (0, schema_oid)
    ) THEN
        RAISE EXCEPTION 'ACL par defaut inattendues';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_namespace
        WHERE oid = schema_oid AND
              coalesce(nspacl, acldefault('n', migration_oid)) = acldefault('n', migration_oid)
    ) OR EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace = schema_oid)
      OR EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = schema_oid)
      OR EXISTS (SELECT 1 FROM pg_constraint WHERE connamespace = schema_oid)
      OR has_schema_privilege(service_oid, schema_oid, 'USAGE, CREATE')
    THEN
        RAISE EXCEPTION 'Objets ou droits preexistants dans app_auth';
    END IF;
END;
$check_before$;

create table "app_auth"."user" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null, "username" text unique, "displayUsername" text, "twoFactorEnabled" boolean);

create table "app_auth"."session" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" uuid not null references "app_auth"."user" ("id") on delete cascade);

create table "app_auth"."account" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "accountId" text not null, "providerId" text not null, "userId" uuid not null references "app_auth"."user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

create table "app_auth"."verification" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create table "app_auth"."twoFactor" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "secret" text not null, "backupCodes" text not null, "userId" uuid not null references "app_auth"."user" ("id") on delete cascade, "verified" boolean, "failedVerificationCount" integer, "lockedUntil" timestamptz);

create index "session_userId_idx" on "app_auth"."session" ("userId");

create index "account_userId_idx" on "app_auth"."account" ("userId");

create index "verification_identifier_idx" on "app_auth"."verification" ("identifier");

create index "twoFactor_secret_idx" on "app_auth"."twoFactor" ("secret");

create index "twoFactor_userId_idx" on "app_auth"."twoFactor" ("userId");

REVOKE ALL ON SCHEMA app_auth FROM PUBLIC;

GRANT USAGE ON SCHEMA app_auth TO fr_recette_service;

GRANT SELECT, INSERT, UPDATE
    ON app_auth."user", app_auth."account" TO fr_recette_service;

GRANT SELECT, INSERT, UPDATE, DELETE
    ON app_auth."session", app_auth."twoFactor" TO fr_recette_service;

GRANT SELECT, INSERT, DELETE
    ON app_auth."verification" TO fr_recette_service;

-- Contrôler le catalogue avant de rendre la migration visible.
DO $check_after$
DECLARE
    migration_oid oid := 'fr_recette_migration'::regrole;
    service_oid oid := 'fr_recette_service'::regrole;
    schema_oid oid := 'app_auth'::regnamespace;
    actual_names text[];
    expected_names text[];
    expected record;
    table_oid oid;
    privilege text;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_namespace
        WHERE oid = schema_oid AND nspowner = migration_oid
          AND nspacl @> acldefault('n', migration_oid)
          AND cardinality(nspacl) = cardinality(acldefault('n', migration_oid)) + 1
          AND EXISTS (
              SELECT 1 FROM aclexplode(nspacl) AS a
              WHERE a.grantor = migration_oid AND a.grantee = service_oid
                AND a.privilege_type = 'USAGE' AND NOT a.is_grantable
          )
    ) OR NOT has_schema_privilege(service_oid, schema_oid, 'USAGE')
      OR has_schema_privilege(service_oid, schema_oid, 'CREATE, USAGE WITH GRANT OPTION')
    THEN
        RAISE EXCEPTION 'Proprietaire ou ACL inattendus sur app_auth';
    END IF;

    IF (SELECT count(*) FROM pg_class WHERE relnamespace = schema_oid) <> 18
       OR EXISTS (
           SELECT 1 FROM pg_class WHERE relnamespace = schema_oid
             AND (relowner <> migration_oid OR relkind NOT IN ('r', 'i') OR relpersistence <> 'p')
       )
    THEN
        RAISE EXCEPTION 'Inventaire ou proprietaires inattendus dans app_auth';
    END IF;

    FOR expected IN
        SELECT * FROM (VALUES
            ('account',      'id,accountId,providerId,userId,createdAt,updatedAt', 'account_userId_idx',                   null,             true,  false),
            ('session',      'id,expiresAt,token,createdAt,updatedAt,userId',       'session_userId_idx',                   'token',          true,  true),
            ('twoFactor',    'id,secret,backupCodes,userId',                      'twoFactor_secret_idx,twoFactor_userId_idx', null,          true,  true),
            ('user',         'id,name,email,emailVerified,createdAt,updatedAt',  '',                                      'email,username', true,  false),
            ('verification', 'id,identifier,value,expiresAt,createdAt,updatedAt', 'verification_identifier_idx',           null,             false, true)
        ) AS specs(table_name, required_columns, explicit_indexes, unique_columns, can_update, can_delete)
    LOOP
        SELECT oid INTO STRICT table_oid FROM pg_class
        WHERE relnamespace = schema_oid AND relname = expected.table_name AND relkind = 'r';

        -- Une signature par contrainte, avec la cible et l'action de chaque FK.
        SELECT array_agg(signature ORDER BY signature) INTO expected_names
        FROM (
            SELECT 'n:' || col AS signature FROM unnest(string_to_array(expected.required_columns, ',')) AS col
            UNION ALL SELECT 'p:id'
            UNION ALL SELECT 'u:' || col FROM unnest(string_to_array(expected.unique_columns, ',')) AS col
            UNION ALL SELECT 'f:userId' WHERE expected.table_name IN ('account', 'session', 'twoFactor')
        ) AS signatures;

        SELECT array_agg(signature ORDER BY signature) INTO actual_names
        FROM (
            SELECT c.contype::text || ':' || coalesce(a.attname::text, '?') AS signature
            FROM pg_constraint AS c
            LEFT JOIN pg_attribute AS a ON a.attrelid = table_oid AND a.attnum = c.conkey[1]
            WHERE c.conrelid = table_oid
              AND cardinality(c.conkey) = 1 AND c.convalidated AND c.conenforced
              AND NOT c.condeferrable AND NOT c.condeferred
              AND (c.contype <> 'n' OR a.attnotnull)
              AND (c.contype <> 'f' OR (
                  c.confrelid = 'app_auth."user"'::regclass
                  AND c.confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = c.confrelid AND attname = 'id')]
                  AND c.confdeltype = 'c' AND c.confupdtype = 'a' AND c.confmatchtype = 's'
              ))
        ) AS signatures;
        IF actual_names IS DISTINCT FROM expected_names
           OR (SELECT count(*) FROM pg_constraint WHERE conrelid = table_oid) <> cardinality(expected_names)
        THEN
            RAISE EXCEPTION 'Contraintes inattendues sur %', expected.table_name;
        END IF;

        SELECT array_agg(index_name ORDER BY index_name) INTO expected_names
        FROM (
            SELECT expected.table_name || '_pkey:id' AS index_name
            UNION ALL
            SELECT expected.table_name || '_' || col || '_key:' || col
            FROM unnest(string_to_array(expected.unique_columns, ',')) AS col
            UNION ALL
            SELECT idx || ':' || CASE idx
                WHEN 'verification_identifier_idx' THEN 'identifier'
                WHEN 'twoFactor_secret_idx' THEN 'secret'
                ELSE 'userId'
            END
            FROM unnest(string_to_array(expected.explicit_indexes, ',')) AS idx
        ) AS indexes;

        SELECT array_agg(signature ORDER BY signature) INTO actual_names
        FROM (
            SELECT i.relname || ':' || a.attname AS signature
            FROM pg_index AS x
            JOIN pg_class AS i ON i.oid = x.indexrelid
            JOIN pg_am AS am ON am.oid = i.relam
            JOIN pg_attribute AS a ON a.attrelid = table_oid AND a.attnum = x.indkey[0]
            WHERE x.indrelid = table_oid
              AND x.indisvalid AND x.indisready AND x.indislive
              AND x.indnkeyatts = 1 AND x.indnatts = 1
              AND x.indpred IS NULL AND x.indexprs IS NULL AND am.amname = 'btree'
              AND x.indisprimary = (i.relname = expected.table_name || '_pkey')
              AND x.indisunique = EXISTS (
                  SELECT 1 FROM pg_constraint AS c
                  WHERE c.conrelid = table_oid AND c.conindid = i.oid AND c.contype IN ('p', 'u')
              )
        ) AS indexes;
        IF actual_names IS DISTINCT FROM expected_names
           OR (SELECT count(*) FROM pg_index WHERE indrelid = table_oid) <> cardinality(expected_names)
        THEN
            RAISE EXCEPTION 'Index inattendus sur %', expected.table_name;
        END IF;

        IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = table_oid AND attacl IS NOT NULL)
           OR NOT EXISTS (
               SELECT 1 FROM pg_class
               WHERE oid = table_oid AND relacl @> acldefault('r', migration_oid)
                 AND cardinality(relacl) = cardinality(acldefault('r', migration_oid)) + 1
                 AND (
                     SELECT array_agg(a.privilege_type ORDER BY a.privilege_type)
                     FROM aclexplode(relacl) AS a
                     WHERE a.grantee = service_oid AND a.grantor = migration_oid AND NOT a.is_grantable
                 ) = array_remove(ARRAY[
                     CASE WHEN expected.can_delete THEN 'DELETE' END, 'INSERT', 'SELECT',
                     CASE WHEN expected.can_update THEN 'UPDATE' END
                 ], NULL)
           )
        THEN
            RAISE EXCEPTION 'ACL inattendues sur %', expected.table_name;
        END IF;

        FOR privilege IN SELECT privilege_type FROM aclexplode(acldefault('r', migration_oid))
        LOOP
            IF has_table_privilege(service_oid, table_oid, privilege) IS DISTINCT FROM (
                privilege IN ('SELECT', 'INSERT')
                OR (privilege = 'UPDATE' AND expected.can_update)
                OR (privilege = 'DELETE' AND expected.can_delete)
            ) OR has_table_privilege(service_oid, table_oid, privilege || ' WITH GRANT OPTION')
            THEN
                RAISE EXCEPTION 'Droit effectif inattendu sur % (%)', expected.table_name, privilege;
            END IF;
        END LOOP;
    END LOOP;
END;
$check_after$;

COMMIT;
