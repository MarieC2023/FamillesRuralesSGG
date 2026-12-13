-- Contrôle en lecture seule après 001 à 007, sur une cible de qualification approuvée.
BEGIN READ ONLY;
SET LOCAL search_path TO pg_catalog, pg_temp;
SET LOCAL statement_timeout TO '8s';

DO $controle$
DECLARE
    ecart record;
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user OR current_setting('server_version_num')::integer / 10000 <> 18
    THEN RAISE EXCEPTION 'CONTEXTE_NEON_B_INATTENDU'; END IF;

    SELECT attendu.nom INTO ecart
    FROM (VALUES ('fr_recette_service'), ('fr_recette_preparation'), ('fr_recette_alertes')) AS attendu(nom)
    LEFT JOIN pg_roles AS r ON r.rolname = attendu.nom
    WHERE r.oid IS NULL
       OR NOT r.rolcanlogin OR r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls
       OR EXISTS (SELECT 1 FROM pg_auth_members AS m WHERE m.member = r.oid)
       OR NOT has_database_privilege(r.oid, current_database(), 'CONNECT')
       OR has_database_privilege(r.oid, current_database(), 'CREATE, TEMPORARY, CONNECT WITH GRANT OPTION')
       OR EXISTS (SELECT 1 FROM pg_namespace AS n WHERE has_schema_privilege(r.oid, n.oid, 'CREATE'))
    LIMIT 1;
    IF FOUND THEN RAISE EXCEPTION 'ROLE_NEON_B_INATTENDU %', ecart.nom; END IF;

    WITH espaces(nom, lecteur) AS (VALUES ('app_auth', 'fr_recette_service'),
        ('app_preparation', 'fr_recette_preparation'), ('app_alertes', 'fr_recette_alertes')
    ), roles AS (SELECT r.oid, r.rolname FROM pg_roles AS r WHERE r.rolname IN (SELECT lecteur FROM espaces))
    SELECT e.nom, r.rolname INTO ecart
    FROM espaces AS e
    CROSS JOIN roles AS r
    LEFT JOIN pg_namespace AS n ON n.nspname = e.nom
    WHERE n.oid IS NULL OR n.nspowner <> current_user::regrole
       OR has_schema_privilege(r.oid, n.oid, 'USAGE') IS DISTINCT FROM (r.rolname = e.lecteur)
       OR has_schema_privilege(r.oid, n.oid, 'USAGE WITH GRANT OPTION')
       OR EXISTS (SELECT 1 FROM aclexplode(n.nspacl) AS a WHERE a.grantee = 0)
    LIMIT 1;
    IF FOUND THEN RAISE EXCEPTION 'SCHEMA_NEON_B_INATTENDU % %', ecart.nom, ecart.rolname; END IF;

    IF (SELECT count(*) FROM pg_class AS c JOIN pg_namespace AS n ON n.oid = c.relnamespace
        WHERE c.relkind IN ('r','p') AND n.nspname IN ('app_auth','app_preparation','app_alertes')) <> 16
    THEN RAISE EXCEPTION 'INVENTAIRE_TABLES_NEON_B_INATTENDU'; END IF;

    WITH espaces(nom, lecteur) AS (VALUES ('app_auth', 'fr_recette_service'),
        ('app_preparation', 'fr_recette_preparation'), ('app_alertes', 'fr_recette_alertes')
    ), roles AS (SELECT r.oid, r.rolname FROM pg_roles AS r WHERE r.rolname IN (SELECT lecteur FROM espaces)),
    droits(schema, nom, table_acl, colonnes_modifiables) AS (VALUES
        ('app_auth', 'user', ARRAY['SELECT','INSERT','UPDATE'], ARRAY[]::text[]),
        ('app_auth', 'account', ARRAY['SELECT','INSERT','UPDATE'], ARRAY[]::text[]),
        ('app_auth', 'session', ARRAY['SELECT','INSERT','UPDATE','DELETE'], ARRAY[]::text[]),
        ('app_auth', 'twoFactor', ARRAY['SELECT','INSERT','UPDATE','DELETE'], ARRAY[]::text[]),
        ('app_auth', 'verification', ARRAY['SELECT','INSERT','DELETE'], ARRAY[]::text[]),
        ('app_auth', 'profil_securite', ARRAY['SELECT','INSERT'], ARRAY['role','etat','enrollement_requis','revision_acces']),
        ('app_auth', 'preuve_session', ARRAY['SELECT','INSERT'], ARRAY['usage','totp_verifie_le','mot_de_passe_verifie_le']),
        ('app_auth', 'defi_totp', ARRAY['SELECT','INSERT','DELETE'], ARRAY[]::text[]),
        ('app_auth', 'jeton_recuperation', ARRAY['SELECT','INSERT'], ARRAY['consomme_le','revoque_le']),
        ('app_auth', 'compteur_connexion', ARRAY['SELECT','INSERT','DELETE'], ARRAY['tentatives','expire_le']),
        ('app_auth', 'journal_securite', ARRAY['INSERT'], ARRAY[]::text[]),
        ('app_auth', 'code_activation', ARRAY['SELECT','INSERT'], ARRAY['consomme_le','revoque_le']),
        ('app_auth', 'reauthentification_totp', ARRAY['SELECT','INSERT','DELETE'], ARRAY[]::text[]),
        ('app_preparation', 'dossier', ARRAY['SELECT','INSERT','DELETE'], ARRAY['expiration','revision','etat','finalisation']),
        ('app_preparation', 'piece', ARRAY['SELECT','INSERT'], ARRAY[]::text[]),
        ('app_alertes', 'remise', ARRAY['SELECT','INSERT','DELETE'], ARRAY['prochaine_le','tentative','bail','bail_expire_le','remis_le','resultat'])
    )
    SELECT d.schema, d.nom, r.rolname INTO ecart
    FROM droits AS d
    JOIN espaces AS e ON e.nom = d.schema
    CROSS JOIN roles AS r
    LEFT JOIN pg_class AS c ON c.oid = to_regclass(format('%I.%I', d.schema, d.nom))
    WHERE c.oid IS NULL OR c.relkind <> 'r' OR c.relowner <> current_user::regrole
       OR EXISTS (SELECT 1 FROM aclexplode(c.relacl) AS a WHERE a.grantee = 0)
       OR EXISTS (
           SELECT 1 FROM unnest(d.colonnes_modifiables) AS attendue(nom)
           WHERE NOT EXISTS (SELECT 1 FROM pg_attribute AS a WHERE a.attrelid = c.oid
               AND a.attname = attendue.nom AND a.attnum > 0 AND NOT a.attisdropped)
       )
       OR EXISTS (
           SELECT 1 FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) AS p(action)
           WHERE has_table_privilege(r.oid, c.oid, p.action) IS DISTINCT FROM (r.rolname = e.lecteur AND p.action = ANY(d.table_acl))
              OR has_table_privilege(r.oid, c.oid, p.action || ' WITH GRANT OPTION')
       )
       OR EXISTS (
           SELECT 1 FROM pg_attribute AS a
           CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','REFERENCES']) AS p(action)
           WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
             AND (has_column_privilege(r.oid, c.oid, a.attnum, p.action) IS DISTINCT FROM (
                    r.rolname = e.lecteur AND (p.action = ANY(d.table_acl) OR
                    (p.action = 'UPDATE' AND a.attname = ANY(d.colonnes_modifiables))))
                OR has_column_privilege(r.oid, c.oid, a.attnum, p.action || ' WITH GRANT OPTION')
                OR EXISTS (SELECT 1 FROM aclexplode(a.attacl) AS acl WHERE acl.grantee = 0))
       )
    LIMIT 1;
    IF FOUND THEN RAISE EXCEPTION 'PERMISSIONS_NEON_B_INATTENDUES %.% %', ecart.schema, ecart.nom, ecart.rolname; END IF;
END;
$controle$;

SELECT 'MATRICE_NEON_B_OK' AS resultat;
ROLLBACK;
