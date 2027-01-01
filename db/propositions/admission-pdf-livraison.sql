-- Sur une cible livrée attestée, sous le propriétaire de la base. Le rôle de service
-- exécute deux routines bornées et ne détient aucun privilège sur les tables.
BEGIN;
CREATE SCHEMA app_pdf_livraison;
REVOKE ALL ON SCHEMA app_pdf_livraison FROM PUBLIC;

CREATE TABLE app_pdf_livraison.creneau (
  singleton boolean PRIMARY KEY CHECK (singleton),
  reservation uuid,
  deploiement text,
  depuis timestamptz,
  CHECK ((reservation IS NULL AND deploiement IS NULL AND depuis IS NULL)
      OR (reservation IS NOT NULL AND deploiement IS NOT NULL AND deploiement ~ '^dpl_[a-zA-Z0-9]{10,64}$' AND depuis IS NOT NULL))
);
INSERT INTO app_pdf_livraison.creneau (singleton) VALUES (true);

CREATE TABLE app_pdf_livraison.mesure_court (
  deploiement text PRIMARY KEY
);

CREATE FUNCTION app_pdf_livraison.reserver(p_deploiement text, p_reservation uuid, p_court boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  courante uuid;
BEGIN
  IF p_deploiement IS NULL OR p_deploiement !~ '^dpl_[a-zA-Z0-9]{10,64}$'
     OR p_reservation IS NULL OR p_court IS NULL THEN
    RETURN false;
  END IF;
  SELECT reservation INTO courante FROM app_pdf_livraison.creneau WHERE singleton FOR UPDATE NOWAIT;
  IF NOT FOUND OR courante IS NOT NULL THEN RETURN false; END IF;
  IF p_court THEN
    INSERT INTO app_pdf_livraison.mesure_court VALUES (p_deploiement) ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN RETURN false; END IF;
  END IF;
  UPDATE app_pdf_livraison.creneau SET reservation = p_reservation, deploiement = p_deploiement,
    depuis = clock_timestamp() WHERE singleton;
  RETURN true;
EXCEPTION WHEN lock_not_available THEN
  RETURN false;
END;
$$;

CREATE FUNCTION app_pdf_livraison.liberer(p_deploiement text, p_reservation uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH liberee AS (
    UPDATE app_pdf_livraison.creneau SET reservation = NULL, deploiement = NULL, depuis = NULL
    WHERE singleton AND deploiement = p_deploiement AND reservation = p_reservation RETURNING true
  )
  SELECT EXISTS (SELECT FROM liberee);
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA app_pdf_livraison FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app_pdf_livraison FROM PUBLIC;
GRANT USAGE ON SCHEMA app_pdf_livraison TO fr_recette_service;
GRANT EXECUTE ON FUNCTION app_pdf_livraison.reserver(text,uuid,boolean),
  app_pdf_livraison.liberer(text,uuid) TO fr_recette_service;
COMMIT;
