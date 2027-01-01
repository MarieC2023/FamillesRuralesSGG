-- Cible attestée, sous gel, avec le rôle propriétaire de la migration 004.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';

DO $controle$
BEGIN
  IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
     OR session_user <> current_user OR NOT EXISTS (
       SELECT FROM pg_constraint WHERE conrelid = 'app_preparation.piece'::regclass
         AND conname = 'piece_original_check' AND contype = 'c' AND convalidated
         AND pg_get_constraintdef(oid) LIKE '%octet_length(original)%4000000%'
     ) THEN RAISE EXCEPTION 'Contrainte de préparation initiale non attestée'; END IF;
END;
$controle$;

ALTER TABLE app_preparation.piece
  ADD CONSTRAINT piece_original_livraison_check CHECK (
    octet_length(original) BETWEEN 1 AND CASE WHEN type = 'application/pdf' THEN 16000000 ELSE 4000000 END
  ) NOT VALID;
ALTER TABLE app_preparation.piece VALIDATE CONSTRAINT piece_original_livraison_check;
ALTER TABLE app_preparation.piece DROP CONSTRAINT piece_original_check;
COMMIT;
