-- Controle du point de reprise Neon B, avant 001. A executer en role migration direct.
-- L'hote, TLS et SCRAM-PLUS sont controles par le lanceur avant cette requete.
BEGIN READ ONLY;
SET LOCAL search_path TO pg_catalog, pg_temp;
SET LOCAL statement_timeout TO '8s';

DO $controle$
DECLARE
    auth_oid oid;
    migration_oid oid;
BEGIN
    IF current_database() <> 'neondb'
       OR current_user <> 'fr_recette_migration' OR current_user <> session_user
       OR current_setting('server_version_num')::integer / 10000 <> 18
       OR pg_is_in_recovery()
    THEN
        RAISE EXCEPTION 'CONTEXTE_AVANT_MIGRATIONS_REFUSE';
    END IF;

    SELECT oid INTO migration_oid FROM pg_roles WHERE rolname = current_user;
    SELECT oid INTO auth_oid FROM pg_namespace
      WHERE nspname = 'app_auth' AND nspowner = migration_oid;

    IF auth_oid IS NULL
       OR EXISTS (SELECT 1 FROM pg_namespace
            WHERE nspname NOT IN ('pg_catalog', 'pg_toast', 'public', 'information_schema', 'app_auth'))
       OR EXISTS (SELECT 1 FROM pg_class WHERE relnamespace IN (auth_oid, 'public'::regnamespace))
       OR EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace IN (auth_oid, 'public'::regnamespace))
       OR EXISTS (SELECT 1 FROM pg_type WHERE typnamespace IN (auth_oid, 'public'::regnamespace))
       OR EXISTS (SELECT 1 FROM pg_default_acl WHERE defaclrole = migration_oid)
       OR EXISTS (SELECT 1 FROM pg_extension WHERE extname <> 'plpgsql')
       OR EXISTS (SELECT 1 FROM pg_event_trigger)
       OR EXISTS (SELECT 1 FROM pg_largeobject_metadata)
    THEN
        RAISE EXCEPTION 'SCHEMA_AVANT_MIGRATIONS_REFUSE';
    END IF;

    IF (SELECT count(*) FROM pg_roles WHERE rolname IN
            ('fr_recette_migration','fr_recette_service','fr_recette_preparation','fr_recette_alertes')) <> 4
       OR EXISTS (
           SELECT 1 FROM pg_roles r
           WHERE r.rolname IN ('fr_recette_migration','fr_recette_service','fr_recette_preparation','fr_recette_alertes')
             AND (
                 NOT r.rolcanlogin OR NOT r.rolinherit OR r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
                 OR r.rolreplication OR r.rolbypassrls
                 OR EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid)
                 OR NOT has_database_privilege(r.oid, current_database(), 'CONNECT')
                 OR has_database_privilege(r.oid, current_database(), 'CREATE, TEMPORARY, CONNECT WITH GRANT OPTION')
                 OR has_schema_privilege(r.oid, auth_oid, 'USAGE') IS DISTINCT FROM (r.oid = migration_oid)
                 OR EXISTS (SELECT 1 FROM pg_namespace n WHERE has_schema_privilege(r.oid, n.oid, 'CREATE')
                         AND NOT (r.oid = migration_oid AND n.oid = auth_oid))
             )
       )
       OR NOT has_schema_privilege(migration_oid, auth_oid, 'CREATE')
       OR EXISTS (SELECT 1 FROM pg_database d
           CROSS JOIN LATERAL aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
           WHERE d.datname = current_database() AND a.grantee = 0)
       OR EXISTS (SELECT 1 FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
           WHERE n.oid = auth_oid AND a.grantee <> migration_oid)
    THEN
        RAISE EXCEPTION 'DROITS_AVANT_MIGRATIONS_REFUSES';
    END IF;
END;
$controle$;

SELECT 'NEON_B_AVANT_001_OK';
COMMIT;
