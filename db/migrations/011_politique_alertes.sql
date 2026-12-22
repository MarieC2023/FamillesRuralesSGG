BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user OR NOT EXISTS (
           SELECT FROM pg_namespace WHERE nspname = 'app_alertes' AND nspowner = current_user::regrole
       ) THEN RAISE EXCEPTION 'Contexte de migration alertes inattendu';
    END IF;
END;
$controle$;

ALTER TABLE app_alertes.remise DROP CONSTRAINT remise_resultat_check;
ALTER TABLE app_alertes.remise ADD CONSTRAINT remise_resultat_check CHECK
    (resultat IN ('remis', 'transport_incertain', 'temporaire', 'rejet_definitif', 'quota_atteint'));
-- Préserver le compteur historique et ne pas convertir d’anciennes remises en nouveaux envois.
CREATE TABLE app_alertes.politique (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    revision integer NOT NULL DEFAULT 0,
    suspendu boolean NOT NULL DEFAULT true,
    jour integer NOT NULL DEFAULT 10 CHECK (jour BETWEEN 1 AND 100000),
    mois integer NOT NULL DEFAULT 100 CHECK (mois BETWEEN 1 AND 100000),
    essais integer NOT NULL DEFAULT 3 CHECK (essais BETWEEN 1 AND 3),
    fournisseur_jour integer CHECK (fournisseur_jour BETWEEN 1 AND 100000),
    fournisseur_mois integer CHECK (fournisseur_mois BETWEEN 1 AND 100000),
    fournisseur_essais integer CHECK (fournisseur_essais BETWEEN 1 AND 3),
    atteste_jusqua timestamptz,
    reprise_le timestamptz,
    CHECK (jour <= mois)
);
INSERT INTO app_alertes.politique DEFAULT VALUES;

CREATE TABLE app_alertes.tentative (
    id uuid PRIMARY KEY,
    remise_id text NOT NULL,
    reservee_le timestamptz NOT NULL,
    statut text NOT NULL CHECK (statut IN
        ('transport_incertain','remis','temporaire','rejet_definitif','quota_atteint','annulee'))
);
CREATE INDEX tentative_budget ON app_alertes.tentative (reservee_le);
CREATE TABLE app_alertes.decision (
    revision integer PRIMARY KEY,
    acteur uuid NOT NULL,
    decidee_le timestamptz NOT NULL DEFAULT clock_timestamp(),
    suspendu boolean NOT NULL,
    jour integer NOT NULL,
    mois integer NOT NULL,
    essais integer NOT NULL
);
REVOKE ALL ON app_alertes.politique, app_alertes.tentative, app_alertes.decision FROM PUBLIC;
GRANT USAGE ON SCHEMA app_alertes TO fr_recette_service;
GRANT SELECT ON app_alertes.politique TO fr_recette_service, fr_recette_alertes;
GRANT UPDATE (revision, suspendu, jour, mois, essais, reprise_le) ON app_alertes.politique TO fr_recette_service;
-- FOR UPDATE exige au moins une colonne modifiable. Le rôle de file ne peut modifier que
-- sa propre colonne de verrou, jamais la suspension ni les limites attestées.
ALTER TABLE app_alertes.politique ADD COLUMN garde boolean NOT NULL DEFAULT false CHECK (NOT garde);
GRANT UPDATE (garde) ON app_alertes.politique TO fr_recette_alertes;
GRANT SELECT, INSERT, UPDATE (statut) ON app_alertes.tentative TO fr_recette_alertes;
GRANT SELECT (reservee_le, statut) ON app_alertes.tentative TO fr_recette_service;
GRANT INSERT ON app_alertes.decision TO fr_recette_service;
GRANT SELECT (decidee_le, suspendu, jour, mois, essais) ON app_alertes.decision TO fr_recette_service;
COMMIT;
