-- Fixture jetable exclusivement, connexion administrative. Les insertions sont annulees.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;
DO $acl$
DECLARE
    lecteur oid := 'fr_recette_journal_lecteur'::pg_catalog.regrole;
    proprio oid := 'fr_recette_journal_owner'::pg_catalog.regrole;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE oid IN (lecteur, proprio)
               AND (rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members WHERE member IN (lecteur, proprio)
           OR (roleid IN (lecteur, proprio) AND NOT
               (member = 'neondb_owner'::pg_catalog.regrole AND admin_option AND NOT set_option AND NOT inherit_option)))
       OR pg_catalog.pg_has_role('neondb_owner', proprio, 'SET')
       OR pg_catalog.pg_has_role('neondb_owner', proprio, 'USAGE')
       OR pg_catalog.has_schema_privilege(lecteur, 'app_auth', 'USAGE,CREATE')
       OR pg_catalog.has_schema_privilege(lecteur, 'app_journal', 'CREATE, USAGE WITH GRANT OPTION')
       OR pg_catalog.has_schema_privilege(proprio, 'app_journal', 'CREATE')
       OR pg_catalog.has_any_column_privilege(lecteur, 'app_auth.journal_securite', 'SELECT,INSERT,UPDATE,REFERENCES')
       OR pg_catalog.has_table_privilege(lecteur, 'app_auth.journal_securite', 'DELETE,TRUNCATE,TRIGGER,MAINTAIN')
       OR pg_catalog.has_table_privilege(lecteur, 'app_journal.comptes', 'SELECT WITH GRANT OPTION,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
       OR NOT pg_catalog.has_table_privilege(lecteur, 'app_journal.comptes', 'SELECT')
       OR pg_catalog.has_table_privilege('fr_recette_service', 'app_journal.comptes', 'SELECT')
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE oid = 'app_journal.comptes'::pg_catalog.regclass
                  AND (relowner <> proprio OR NOT (reloptions @> ARRAY['security_barrier=true','security_invoker=false'])))
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_class c
                  CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) acl
                  WHERE c.oid = 'app_journal.comptes'::pg_catalog.regclass AND acl.grantee NOT IN (lecteur, proprio))
       OR pg_catalog.has_column_privilege(proprio, 'app_auth.journal_securite', 'resultat', 'SELECT')
    THEN RAISE EXCEPTION 'Frontiere effective inattendue'; END IF;
END;
$acl$;

INSERT INTO app_auth.journal_securite (operation_id, action, resultat, enregistre_le)
SELECT pg_catalog.gen_random_uuid(), event.action, 'fixture', event.instant
FROM (VALUES
 ('compte_cree', pg_catalog.now() - interval '1 minute'),
 ('compte_active', pg_catalog.now() - interval '1 minute'),
 ('role_modifie', pg_catalog.now() - interval '1 minute'),
 ('compte_desactive', pg_catalog.now() - interval '1 minute'),
 ('acces_recupere', pg_catalog.now() - interval '1 minute'),
 ('jeton_emis', pg_catalog.now() - interval '1 minute'),
 ('operateur_secours', pg_catalog.now() - interval '1 minute'),
 ('mot_de_passe_modifie', pg_catalog.now() - interval '1 minute'),
 ('compte_cree', pg_catalog.now() - interval '4 months'),
 ('compte_cree', (((pg_catalog.now() AT TIME ZONE 'UTC') - interval '3 months') AT TIME ZONE 'UTC') - interval '1 second'),
 ('compte_cree', (((pg_catalog.now() AT TIME ZONE 'UTC') - interval '3 months') AT TIME ZONE 'UTC') + interval '10 seconds'),
 ('compte_cree', pg_catalog.now() + interval '1 day')
) AS event(action, instant);

SET LOCAL ROLE fr_recette_journal_lecteur;
SET LOCAL timezone TO 'Pacific/Auckland';
DO $lecture$
BEGIN
    IF (SELECT count(*) FROM app_journal.comptes) <> 6
       OR (SELECT count(*) FROM app_journal.comptes WHERE action = 'compte_cree') <> 2
    THEN RAISE EXCEPTION 'Filtre des evenements ou des dates incorrect'; END IF;

    BEGIN
        PERFORM action FROM app_auth.journal_securite;
        RAISE EXCEPTION 'Lecture directe autorisee';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN
        UPDATE app_journal.comptes SET action = 'compte_active';
        RAISE EXCEPTION 'Ecriture autorisee';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$lecture$;
RESET ROLE;

SET LOCAL ROLE fr_recette_service;
DO $refus$
BEGIN
    BEGIN
        PERFORM action FROM app_journal.comptes;
        RAISE EXCEPTION 'Lecture du journal par le service autorisee';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$refus$;
ROLLBACK;
