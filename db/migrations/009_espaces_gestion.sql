-- Changement additif. Appliquer sur une cible persistante seulement après accord.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_auth' AND nspowner = current_user::regrole
       ) THEN RAISE EXCEPTION 'Contexte de migration des permissions inattendu';
    END IF;
END;
$controle$;

ALTER TABLE app_auth.profil_securite ADD COLUMN espaces_gestion text[] NOT NULL DEFAULT '{}';
UPDATE app_auth.profil_securite SET espaces_gestion = ARRAY['restauration'] WHERE role = 'MANAGER';
ALTER TABLE app_auth.profil_securite ADD CONSTRAINT espaces_gestion_valides CHECK (
    array_position(espaces_gestion, NULL) IS NULL
    AND espaces_gestion <@ ARRAY['restauration','loisirs','administratif','equipe']::text[]
    AND cardinality(espaces_gestion) = (
        ('restauration' = ANY(espaces_gestion))::integer + ('loisirs' = ANY(espaces_gestion))::integer
        + ('administratif' = ANY(espaces_gestion))::integer + ('equipe' = ANY(espaces_gestion))::integer
    )
    AND (role = 'MANAGER' AND cardinality(espaces_gestion) BETWEEN 1 AND 4
         OR role <> 'MANAGER' AND cardinality(espaces_gestion) = 0)
);
GRANT UPDATE (espaces_gestion) ON app_auth.profil_securite TO fr_recette_service;
-- Renommage de metadonnee PostgreSQL. Aucun profil ni facteur n'est supprime.
-- Une ancienne requete qui relit la colonne role echoue avant l'autorisation.
ALTER TABLE app_auth.profil_securite RENAME COLUMN role TO role_metier;
-- Les preuves precedentes cessent de correspondre, sans supprimer les sessions.
UPDATE app_auth.profil_securite SET revision_acces = revision_acces + 1;
COMMIT;
