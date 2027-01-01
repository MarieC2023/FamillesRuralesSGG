-- Proposition à exécuter seulement sur cible de qualification attestée.
-- Le rôle fonctionnel lit l’admission. L’opérateur garde les droits de modification.
BEGIN;
CREATE SCHEMA app_preview;
REVOKE ALL ON SCHEMA app_preview FROM PUBLIC;
CREATE TABLE app_preview.admission (
    singleton boolean PRIMARY KEY CHECK (singleton),
    ouvert boolean NOT NULL DEFAULT false,
    revision text CHECK (revision ~ '^[0-9a-f]{40}$'),
    deploiement text CHECK (deploiement ~ '^dpl_[A-Za-z0-9]{1,80}$'),
    CHECK (NOT ouvert OR (revision IS NOT NULL AND deploiement IS NOT NULL))
);
INSERT INTO app_preview.admission (singleton) VALUES (true);
REVOKE ALL ON TABLE app_preview.admission FROM PUBLIC;
GRANT USAGE ON SCHEMA app_preview TO fr_recette_service;
GRANT SELECT ON app_preview.admission TO fr_recette_service;
COMMIT;
