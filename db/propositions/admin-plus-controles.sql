-- Assertions à préparer. Aucune exécution à cette étape.
BEGIN READ ONLY;
SET LOCAL search_path TO pg_catalog, pg_temp;
DO $acl$
DECLARE
    f oid;
    op oid := 'fr_recette_operateur'::pg_catalog.regrole;
    proprio oid := 'fr_recette_operateur_owner'::pg_catalog.regrole;
    svc oid := 'fr_recette_service'::pg_catalog.regrole;
BEGIN
    IF pg_catalog.current_database() <> 'neondb'
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE oid = proprio AND
           (rolcanlogin OR rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication))
       OR EXISTS (
           SELECT 1 FROM pg_catalog.pg_auth_members
           WHERE member IN (op, proprio)
              OR (roleid IN (op, proprio) AND NOT
                   (member = 'neondb_owner'::pg_catalog.regrole AND admin_option AND NOT set_option AND NOT inherit_option))
       )
       OR pg_catalog.pg_has_role('neondb_owner', proprio, 'SET')
       OR pg_catalog.pg_has_role('neondb_owner', proprio, 'USAGE')
       OR pg_catalog.pg_has_role(op, proprio, 'SET')
       OR pg_catalog.pg_has_role(svc, proprio, 'SET')
       OR NOT pg_catalog.has_schema_privilege(op, 'app_operateur', 'USAGE')
       OR pg_catalog.has_schema_privilege(op, 'app_operateur', 'CREATE, USAGE WITH GRANT OPTION')
       OR pg_catalog.has_schema_privilege(svc, 'app_operateur', 'USAGE, CREATE')
       OR pg_catalog.has_schema_privilege(proprio, 'app_operateur', 'CREATE')
       OR EXISTS (
           SELECT 1 FROM pg_catalog.pg_default_acl da
           JOIN pg_catalog.pg_namespace n ON n.nspname = 'app_operateur'
           WHERE da.defaclrole IN (n.nspowner, proprio) AND da.defaclnamespace IN (0, n.oid)
       )
       OR pg_catalog.has_table_privilege(proprio, 'app_operateur.ancrage', 'DELETE, TRUNCATE')
       OR pg_catalog.has_any_column_privilege(proprio, 'app_operateur.ancrage', 'UPDATE')
       OR pg_catalog.has_table_privilege(proprio, 'app_operateur.operation', 'DELETE, TRUNCATE')
       OR pg_catalog.has_any_column_privilege(proprio, 'app_operateur.operation', 'UPDATE')
       OR pg_catalog.has_any_column_privilege(svc, 'app_operateur.ancrage', 'SELECT, INSERT, UPDATE')
       OR pg_catalog.has_any_column_privilege(svc, 'app_operateur.operation', 'SELECT, INSERT, UPDATE')
       OR pg_catalog.has_any_column_privilege(svc, 'app_operateur.code_technique', 'SELECT, INSERT, UPDATE')
       OR pg_catalog.has_table_privilege(svc, 'app_operateur.code_technique', 'DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
       OR pg_catalog.has_table_privilege(proprio, 'app_operateur.code_technique', 'DELETE, TRUNCATE')
       OR pg_catalog.has_column_privilege(proprio, 'app_operateur.code_technique', 'empreinte', 'UPDATE')
       OR pg_catalog.has_column_privilege(proprio, 'app_operateur.code_technique', 'revision', 'UPDATE')
       OR NOT pg_catalog.has_column_privilege(proprio, 'app_operateur.code_technique', 'revision', 'SELECT')
       OR NOT pg_catalog.has_column_privilege(proprio, 'app_operateur.code_technique', 'empreinte', 'SELECT')
       OR NOT pg_catalog.has_column_privilege(proprio, 'app_operateur.code_technique', 'consomme_le', 'SELECT')
       OR NOT pg_catalog.has_column_privilege(proprio, 'app_operateur.code_technique', 'consomme_le', 'UPDATE')
    THEN RAISE EXCEPTION 'Frontière des rôles inattendue'; END IF;

    FOREACH f IN ARRAY ARRAY[
        'app_operateur.amorcer(uuid,text,text,text,bytea)'::pg_catalog.regprocedure::oid,
        'app_operateur.secourir(uuid,bytea,bytea,text)'::pg_catalog.regprocedure::oid,
        'app_operateur.issue(uuid)'::pg_catalog.regprocedure::oid
    ] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE oid = f AND proowner = proprio AND prosecdef
              AND proconfig = ARRAY['search_path=pg_catalog, pg_temp'])
           OR NOT pg_catalog.has_function_privilege(op, f, 'EXECUTE')
           OR pg_catalog.has_function_privilege(op, f, 'EXECUTE WITH GRANT OPTION')
           OR pg_catalog.has_function_privilege(svc, f, 'EXECUTE')
           OR EXISTS (
               SELECT 1 FROM pg_catalog.pg_proc p
               CROSS JOIN LATERAL pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) acl
               WHERE p.oid = f AND acl.grantee NOT IN (op, proprio)
           )
        THEN RAISE EXCEPTION 'ACL ou configuration de fonction inattendue'; END IF;
    END LOOP;

    IF EXISTS (
        WITH droits(table_cible, lecture, insertion, modification) AS (VALUES
            ('app_operateur.ancrage'::pg_catalog.regclass, ARRAY['singleton','titulaire_id'], ARRAY['singleton','titulaire_id'], ARRAY[]::text[]),
            ('app_operateur.code_technique'::pg_catalog.regclass, ARRAY['revision','empreinte','consomme_le'], ARRAY['revision','empreinte'], ARRAY['consomme_le']),
            ('app_operateur.operation'::pg_catalog.regclass, ARRAY['operation_id','cible_id','action','enregistre_le'], ARRAY['operation_id','cible_id','action'], ARRAY[]::text[])
        )
        SELECT 1 FROM droits d JOIN pg_catalog.pg_attribute a ON a.attrelid = d.table_cible
        WHERE a.attnum > 0 AND NOT a.attisdropped AND (
            pg_catalog.has_column_privilege(proprio, a.attrelid, a.attnum, 'SELECT') IS DISTINCT FROM (a.attname::text = ANY(d.lecture))
            OR pg_catalog.has_column_privilege(proprio, a.attrelid, a.attnum, 'INSERT') IS DISTINCT FROM (a.attname::text = ANY(d.insertion))
            OR pg_catalog.has_column_privilege(proprio, a.attrelid, a.attnum, 'UPDATE') IS DISTINCT FROM (a.attname::text = ANY(d.modification))
            OR pg_catalog.has_column_privilege(proprio, a.attrelid, a.attnum,
                'SELECT WITH GRANT OPTION, INSERT WITH GRANT OPTION, UPDATE WITH GRANT OPTION, REFERENCES')
            OR pg_catalog.has_table_privilege(proprio, a.attrelid, 'DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
            OR pg_catalog.has_column_privilege(svc, a.attrelid, a.attnum, 'SELECT, INSERT, UPDATE, REFERENCES')
            OR pg_catalog.has_table_privilege(svc, a.attrelid, 'DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
        )
    ) THEN RAISE EXCEPTION 'Droits effectifs inattendus sur les tables privées'; END IF;

    IF EXISTS (
        SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname IN ('app_auth', 'app_operateur') AND c.relkind IN ('r', 'v', 'm', 'p')
          AND (pg_catalog.has_table_privilege(op, c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
            OR pg_catalog.has_any_column_privilege(op, c.oid, 'SELECT, INSERT, UPDATE, REFERENCES'))
    ) THEN RAISE EXCEPTION 'L’opérateur a un accès direct'; END IF;
END;
$acl$;
ROLLBACK;
