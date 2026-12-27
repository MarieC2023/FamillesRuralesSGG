-- Proposition de recette. Ne fait pas partie des migrations de production.
BEGIN;
CREATE SCHEMA app_pdf_qualification;
REVOKE ALL ON SCHEMA app_pdf_qualification FROM PUBLIC;

CREATE TABLE app_pdf_qualification.creneau (
  singleton boolean PRIMARY KEY CHECK (singleton),
  revision text,
  deploiement text,
  ouvert boolean NOT NULL DEFAULT false,
  reservation uuid,
  echeance timestamptz,
  CHECK ((reservation IS NULL) = (echeance IS NULL)),
  CHECK (NOT ouvert OR (revision IS NOT NULL AND deploiement IS NOT NULL))
);
INSERT INTO app_pdf_qualification.creneau(singleton) VALUES (true);
CREATE TABLE app_pdf_qualification.appel (
  deploiement text NOT NULL,
  action text NOT NULL,
  horodatage timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (deploiement, action)
);

CREATE FUNCTION app_pdf_qualification.reserver(p_revision text, p_deploiement text,
    p_action text, p_reservation uuid, p_expiration timestamptz) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  etat app_pdf_qualification.creneau;
  maintenant timestamptz;
BEGIN
  IF p_revision IS NULL OR p_revision !~ '^[a-f0-9]{40}$'
     OR p_deploiement IS NULL OR p_deploiement !~ '^dpl_[a-zA-Z0-9]{10,64}$'
     OR p_action IS NULL OR p_action NOT IN ('court', 'distinct', 'volume', 'duree')
     OR p_reservation IS NULL OR p_expiration IS NULL THEN
    RETURN false;
  END IF;
  SELECT * INTO etat FROM app_pdf_qualification.creneau WHERE singleton FOR UPDATE NOWAIT;
  maintenant := clock_timestamp();
  IF NOT FOUND OR NOT etat.ouvert OR etat.revision <> p_revision
     OR etat.deploiement <> p_deploiement OR etat.reservation IS NOT NULL
     OR p_expiration < maintenant + interval '60 seconds'
     OR p_expiration > maintenant + interval '120 seconds' THEN
    RETURN false;
  END IF;
  INSERT INTO app_pdf_qualification.appel(deploiement, action) VALUES (p_deploiement, p_action)
    ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE app_pdf_qualification.creneau SET reservation = p_reservation,
    echeance = maintenant + interval '75 seconds' WHERE singleton;
  RETURN true;
EXCEPTION WHEN lock_not_available THEN
  RETURN false;
END;
$$;

CREATE FUNCTION app_pdf_qualification.liberer(p_revision text, p_deploiement text,
    p_reservation uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH liberee AS (
    UPDATE app_pdf_qualification.creneau SET reservation = NULL, echeance = NULL
    WHERE singleton AND revision = p_revision AND deploiement = p_deploiement
      AND reservation = p_reservation RETURNING true
  )
  SELECT EXISTS (SELECT FROM liberee);
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA app_pdf_qualification FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app_pdf_qualification FROM PUBLIC;
-- L'opérateur crée ce rôle de connexion sur la cible de recette uniquement.
GRANT USAGE ON SCHEMA app_pdf_qualification TO fr_recette_pdf;
GRANT EXECUTE ON FUNCTION app_pdf_qualification.reserver(text,text,text,uuid,timestamptz),
  app_pdf_qualification.liberer(text,text,uuid) TO fr_recette_pdf;
COMMIT;
