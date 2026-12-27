#!/bin/sh
set -eu
psqlq() { psql -X -v ON_ERROR_STOP=1 -At "$@"; }
for i in 1 2 3 4 5 6 7 8 9 10; do
  if grep -q 'init process complete' /tmp/pg.log && psqlq -c 'SELECT 1' >/dev/null 2>&1; then break; fi
  sleep 1
done
psqlq -c 'CREATE ROLE fr_recette_pdf LOGIN'
psqlq -f /source/db/propositions/admission-pdf-preview.sql
psqlq -f /source/db/propositions/maintenance-admission-pdf.sql
rev=$(printf '%040d' 1)
dpl=dpl_LocalSynthetique01
un=00000000-0000-4000-8000-000000000001
deux=00000000-0000-4000-8000-000000000002
trois=00000000-0000-4000-8000-000000000003
reserver() {
  psqlq -U fr_recette_pdf -c "SELECT app_pdf_qualification.reserver('$rev','$dpl','$1','$2',clock_timestamp()+interval '100 seconds')"
}
liberer() { psqlq -U fr_recette_pdf -c "SELECT app_pdf_qualification.liberer('$rev','$dpl','$1')"; }
test "$(reserver court "$un")" = f
if psqlq -U fr_recette_pdf -c 'SELECT * FROM app_pdf_qualification.creneau' >/dev/null 2>&1; then exit 13; fi
if psqlq -U fr_recette_pdf -c 'UPDATE app_pdf_qualification.creneau SET ouvert=true' >/dev/null 2>&1; then exit 14; fi
psqlq -c "UPDATE app_pdf_qualification.creneau SET ouvert=true, revision='$rev', deploiement='$dpl'"
reserver court "$un" >/tmp/un &
p1=$!
reserver distinct "$deux" >/tmp/deux &
p2=$!
wait "$p1"
wait "$p2"
case "$(cat /tmp/un /tmp/deux | tr -d '\n')" in
  tf) gagnant=$un; action=court; remplacant=distinct ;;
  ft) gagnant=$deux; action=distinct; remplacant=court ;;
  *) exit 15 ;;
esac
test "$(psqlq -c 'SELECT count(*) FROM app_pdf_qualification.appel')" = 1
test "$(liberer "$trois")" = f
# Le client gagnant a déjà quitté. Une échéance dépassée ne libère rien.
psqlq -c "UPDATE app_pdf_qualification.creneau SET echeance=clock_timestamp()-interval '1 second'"
test "$(reserver volume "$trois")" = f
test "$(psqlq -c 'SELECT reservation IS NOT NULL AND echeance < clock_timestamp() FROM app_pdf_qualification.creneau')" = t
test "$(liberer "$gagnant")" = t
test "$(reserver "$action" "$trois")" = f
test "$(reserver "$remplacant" "$trois")" = t
test "$(liberer "$gagnant")" = f
test "$(liberer "$trois")" = t
test "$(psqlq -c 'SELECT reservation IS NULL FROM app_pdf_qualification.creneau')" = t
# Interruption brutale d'une session après réservation autocommit.
PGAPPNAME=qualification_pdf_interrompue psqlq -U fr_recette_pdf \
  -c "SELECT app_pdf_qualification.reserver('$rev','$dpl','volume','$un',clock_timestamp()+interval '100 seconds')" \
  -c 'SELECT pg_sleep(20)' >/tmp/interrompu 2>&1 &
interrompu=$!
pid=''
for i in 1 2 3 4 5; do
  pid=$(psqlq -c "SELECT pid FROM pg_stat_activity WHERE application_name='qualification_pdf_interrompue' AND query='SELECT pg_sleep(20)'")
  test -n "$pid" && break
  sleep 1
done
test -n "$pid"
test "$(psqlq -c "SELECT pg_terminate_backend($pid)")" = t
if wait "$interrompu"; then exit 16; fi
test "$(psqlq -c "SELECT reservation='$un' FROM app_pdf_qualification.creneau")" = t
test "$(reserver duree "$deux")" = f
if psqlq -U fr_recette_pdf -c 'SELECT app_pdf_qualification.etat_maintenance()' >/dev/null 2>&1; then exit 17; fi
if psqlq -U fr_recette_pdf -c 'SELECT app_pdf_qualification.reconcilier(NULL,NULL,NULL,NULL)' >/dev/null 2>&1; then exit 18; fi
psqlq -c "UPDATE app_pdf_qualification.creneau SET echeance=clock_timestamp()-interval '1 second'"
deadline=$(psqlq -c 'SELECT echeance FROM app_pdf_qualification.creneau')
test "$(psqlq -c 'SELECT app_pdf_qualification.etat_maintenance()')" = FIN_NON_CONFIRMEE
restaurer() { psqlq -c "SELECT app_pdf_qualification.reconcilier('$rev','$dpl','$1','$deadline')"; }
test "$(restaurer "$un")" = f
psqlq -c 'UPDATE app_pdf_qualification.creneau SET ouvert=false'
test "$(restaurer "$deux")" = f
restaurer "$un" >/tmp/rec1 &
r1=$!
restaurer "$un" >/tmp/rec2 &
r2=$!
wait "$r1"
wait "$r2"
case "$(cat /tmp/rec1 /tmp/rec2 | tr -d '\n')" in tf|ft) ;; *) exit 19 ;; esac
test "$(psqlq -c 'SELECT app_pdf_qualification.etat_maintenance()')" = FERME
test "$(reserver duree "$deux")" = f
test "$(psqlq -c "SELECT count(*) FROM app_pdf_qualification.appel WHERE action='volume'")" = 1
echo 'PG_OK interruption fermeture ACL concurrence expiration rejeu liberation conditionnelle'
