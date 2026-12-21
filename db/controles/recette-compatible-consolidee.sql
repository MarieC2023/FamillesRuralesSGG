-- Prévol local de démarrage. Lecture seule et résultat booléen.
SELECT to_regclass('app_auth.parametres_maintenance') IS NOT NULL
   AND to_regclass('app_auth.controles_maintenance') IS NOT NULL
   AND EXISTS (
       SELECT 1 FROM pg_catalog.pg_attribute
       WHERE attrelid = to_regclass('app_auth.profil_securite')
         AND attname = 'role_metier' AND NOT attisdropped
   )
   AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_attribute
       WHERE attrelid = to_regclass('app_auth.profil_securite')
         AND attname = 'role' AND NOT attisdropped
   )
   AND EXISTS (
       SELECT 1 FROM pg_catalog.pg_constraint
       WHERE conrelid = to_regclass('app_auth.profil_securite')
         AND conname = 'espaces_gestion_valides' AND convalidated
         AND pg_catalog.pg_get_constraintdef(oid) LIKE '%benevoles%'
   );
