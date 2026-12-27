-- Proposition locale : seul le proprietaire peut diagnostiquer et reconciler.
-- La preuve externe d'arret est un prealable humain. L'horloge ne l'apporte pas.
BEGIN;
CREATE FUNCTION app_pdf_qualification.etat_maintenance() RETURNS text
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT CASE
    WHEN reservation IS NOT NULL AND echeance <= statement_timestamp() THEN 'FIN_NON_CONFIRMEE'
    WHEN reservation IS NOT NULL THEN 'OCCUPE'
    WHEN NOT ouvert THEN 'FERME'
    ELSE 'DISPONIBLE'
  END
  FROM app_pdf_qualification.creneau WHERE singleton;
$$;

CREATE FUNCTION app_pdf_qualification.reconcilier(
    p_revision text, p_deploiement text, p_reservation uuid, p_echeance timestamptz)
RETURNS boolean
LANGUAGE sql SET search_path = pg_catalog AS $$
  WITH liberee AS (
    UPDATE app_pdf_qualification.creneau SET reservation = NULL, echeance = NULL
    WHERE singleton AND NOT ouvert AND revision = p_revision AND deploiement = p_deploiement
      AND reservation = p_reservation AND echeance = p_echeance RETURNING true
  )
  SELECT EXISTS (SELECT FROM liberee);
$$;
REVOKE ALL ON FUNCTION app_pdf_qualification.etat_maintenance(),
  app_pdf_qualification.reconcilier(text,text,uuid,timestamptz) FROM PUBLIC, fr_recette_pdf;
COMMIT;
