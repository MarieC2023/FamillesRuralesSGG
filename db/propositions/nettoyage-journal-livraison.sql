-- Cible attestée, sous le propriétaire d'app_auth (rôle de migration).
-- Le propriétaire de la base prépare fr_recette_journal_purge sans privilèges
-- et délègue seulement sa validation. Aucun secret dans ce fichier.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
  IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
     OR session_user <> current_user OR NOT EXISTS (
       SELECT FROM pg_namespace WHERE nspname = 'app_auth' AND nspowner = current_user::regrole
     ) OR NOT EXISTS (
       SELECT FROM pg_roles WHERE rolname = 'fr_recette_journal_purge' AND NOT rolsuper
       AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication AND NOT rolbypassrls AND NOT rolinherit
     ) OR EXISTS (
       SELECT FROM pg_auth_members WHERE member = 'fr_recette_journal_purge'::regrole
     ) THEN RAISE EXCEPTION 'Contexte purge du journal inattendu'; END IF;
END;
$controle$;

CREATE FUNCTION app_auth.nettoyer_journal_livraison(p_borne timestamptz, p_revision text)
RETURNS TABLE(revision text, eligibles integer, supprimes integer, suite boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $fonction$
DECLARE
  ids uuid[];
  borne_reelle timestamptz := statement_timestamp();
BEGIN
  IF p_borne IS NULL OR NOT isfinite(p_borne) OR p_borne > borne_reelle + interval '5 seconds'
     OR p_borne < borne_reelle - interval '5 minutes 10 seconds'
     OR (p_revision IS NOT NULL AND p_revision !~ '^[a-f0-9]{64}$') THEN
    RAISE EXCEPTION 'Borne du journal invalide';
  END IF;
  IF p_revision IS NOT NULL AND NOT pg_try_advisory_xact_lock(46821, 90) THEN
    RAISE EXCEPTION 'Journal occupé';
  END IF;
  SELECT ARRAY(SELECT j.id FROM app_auth.journal_securite j
               WHERE (j.enregistre_le AT TIME ZONE 'UTC') + interval '3 months'
                     <= (least(p_borne, borne_reelle) AT TIME ZONE 'UTC')
               ORDER BY j.enregistre_le, j.id LIMIT 101) INTO ids;
  suite := cardinality(ids) > 100;
  ids := ids[1:100];
  eligibles := cardinality(ids);
  revision := encode(sha256(convert_to(array_to_string(ids, ','), 'UTF8')), 'hex');
  supprimes := 0;
  IF p_revision IS NOT NULL THEN
    IF revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Aperçu du journal périmé'; END IF;
    DELETE FROM app_auth.journal_securite WHERE id = ANY(ids);
    GET DIAGNOSTICS supprimes = ROW_COUNT;
    IF supprimes <> eligibles THEN RAISE EXCEPTION 'Journal modifié'; END IF;
  END IF;
  RETURN NEXT;
END;
$fonction$;

REVOKE ALL ON FUNCTION app_auth.nettoyer_journal_livraison(timestamptz,text) FROM PUBLIC;
GRANT USAGE ON SCHEMA app_auth TO fr_recette_journal_purge;
GRANT EXECUTE ON FUNCTION app_auth.nettoyer_journal_livraison(timestamptz,text) TO fr_recette_journal_purge;
COMMIT;
