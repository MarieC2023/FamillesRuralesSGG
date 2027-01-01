-- Elargir le catalogue des permissions sans attribuer le nouvel espace.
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
ALTER TABLE app_auth.profil_securite DROP CONSTRAINT espaces_gestion_valides;
ALTER TABLE app_auth.profil_securite ADD CONSTRAINT espaces_gestion_valides CHECK (
    array_position(espaces_gestion, NULL) IS NULL
    AND espaces_gestion <@ ARRAY['restauration','loisirs','administratif','equipe','benevoles']::text[]
    AND cardinality(espaces_gestion) = (
        ('restauration' = ANY(espaces_gestion))::integer + ('loisirs' = ANY(espaces_gestion))::integer
        + ('administratif' = ANY(espaces_gestion))::integer + ('equipe' = ANY(espaces_gestion))::integer
        + ('benevoles' = ANY(espaces_gestion))::integer
    )
    AND (role_metier = 'MANAGER' AND cardinality(espaces_gestion) BETWEEN 1 AND 5
         OR role_metier <> 'MANAGER' AND cardinality(espaces_gestion) = 0)
);
COMMIT;
