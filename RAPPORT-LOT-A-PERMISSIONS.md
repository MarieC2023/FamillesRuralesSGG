# Lot A — Permissions personnalisables

## Périmètre et état

Le candidat de recette Équipe salariée et Maintenance Admin+ reste distinct du worktree isolé. Le worktree de développement est détaché au commit `30a9b7af194e0836000c8264c31cf1fce6f0e444`. La recette manuelle des deux lots existants reste ouverte. La demande relative à Aiox provenait d’une erreur de transcription. Le lot Bénévoles suit la qualification du lot A.

## Choix et matrice de contrôle

| Capacité | Admin+ | Direction | Gestionnaire |
| --- | --- | --- | --- |
| Restauration scolaire | Oui | Oui | Selon permission. Menus, allergènes et fermetures comme avant pour les comptes repris. |
| Centre de loisirs | Oui | Oui | Selon permission |
| Documents administratifs | Oui | Oui | Selon permission |
| Équipe salariée | Oui | Oui | Selon permission |
| Utilisateurs | Gestion selon la hiérarchie existante | Gestion des Gestionnaires | Aucun accès |
| Maintenance technique | Autorisations et fraîcheur existantes | Aucun accès | Aucun accès |
| Corbeille et restauration | Toutes catégories | Toutes catégories | Catégories et ressources autorisées |
| Suppression définitive | Règles existantes | Règles existantes | Refus |
| Journal | Comptes et documents selon règles existantes | Comptes et documents selon règles existantes | Événements documentaires du périmètre accordé |

Le rôle technique `MANAGER` reste stable. L’interface l’affiche comme Gestionnaire dès présence de la migration. Les deux raccourcis de saisie couvrent la restauration historique et l’ensemble des espaces actuellement disponibles. L’ensemble des espaces ne donne aucun droit sur les utilisateurs ou la maintenance. Une nouvelle permission doit être explicitement attribuée.

La validation technique locale du lot A a depuis été acceptée. Le lot B a complété la migration 009 par un refus des anciens backends et une invalidation des anciennes preuves à la migration. Ce changement est détaillé dans le [rapport Bénévoles](RAPPORT-LOT-B-BENEVOLES.md).

Le document est contrôlé d’après sa catégorie propriétaire. Les mutations touchant les emplacements vérifient également les destinations explicites. Les liens du bloc administratif historique demeurent indépendants des rattachements du catalogue. Les écrans, raccourcis et compteurs utilisent les autorisations du serveur. L’indicateur de stockage physique et les opérations de maintenance restent soumis aux droits techniques existants.

## Migration, sessions et secours

La migration `009_espaces_gestion.sql` ajoute une colonne à `app_auth.profil_securite` et initialise les comptes MANAGER à `restauration`. Les identifiants, mots de passe, révisions et TOTP existants restent en place à l’application de la migration. Après un changement de permission, la modification et la révocation des preuves et sessions se font dans la même transaction, avec vérification de la révision du compte et journalisation du delta. Le titulaire se reconnecte pour obtenir les nouveaux droits.

Avant application sur une cible persistante, vérifier le rôle de migration, geler les écritures, sauvegarder et vérifier une restauration vers une autre cible. Appliquer avec autorisation explicite. Après personnalisation d’un compte, un ancien backend administratif peut interpréter MANAGER comme un accès restauration par défaut. Le retour à cet ancien backend exige donc un blocage de ses routes d’administration. Conserver la diffusion publique et le gel pendant l’enquête. Préférer un backend de secours compatible avec les permissions pour reprendre les écritures. Restaurer une sauvegarde antérieure impliquerait de rejouer les modifications légitimes intervenues depuis la copie et de réconcilier les révocations avant toute réouverture.

## Recette à préparer

- Direction et Admin+ ouvrent les comptes, sélectionnent un préréglage, personnalisent les cases et vérifient le résumé affiché.
- Tester un Gestionnaire avec restauration seule, loisirs et équipe, puis tous les espaces. Vérifier le refus des utilisateurs, de la maintenance et de la suppression définitive dans chaque cas.
- Sur deux fenêtres, ouvrir une session Gestionnaire, révoquer un droit depuis Direction et vérifier le refus de la prochaine requête privilégiée, puis le menu après reconnexion.
- Tester un document partagé entre loisirs et documents administratifs depuis chacun des accès séparés et depuis un profil disposant des deux droits. Vérifier le maintien de la diffusion publique et du coupon administratif.
- Garder les validations des comptes, du TOTP, des codes temporaires, du journal, de la corbeille et des tableaux de bord dans la recette transversale.

## Consolidation proposée

1. Figer les modifications locales du candidat après les recettes manuelles Équipe et Maintenance. Vérifier références, état et écart à nouveau.
2. Préparer les sélections Équipe, Maintenance, qualification technique, permissions et enfin Bénévoles sur un environnement distinct. Départager chaque fichier divergent ligne par ligne et contrôler les versions du lanceur historique avec leurs empreintes.
3. Rejouer ensemble la suite, les navigateurs et le banc PostgreSQL jetable, y compris les migrations ordonnées 008 puis 009. Recueillir une autorisation séparée avant le volume persistant, les opérations Git de consolidation et chaque opération distante.
4. Qualifier les Functions et le PDF dans une Preview protégée et isolée. Compléter les preuves distantes Blob, fournisseurs, nettoyage des notifications et restauration avant production. Les envois réels, la purge réelle et la modification des réglages ne font pas partie de cette recette locale.

### Inventaire à la comparaison initiale

Les fichiers sont comparés en normalisant les fins de ligne. L’état Git du candidat a été lu sans verrous facultatifs. Les quatre groupes sont les fichiers modifiés dans les deux copies et identiques, les fichiers modifiés dans les deux copies et divergents, les modifications propres au candidat puis celles propres au worktree isolé. Ce relevé est antérieur à la création du présent rapport.

```text
identiques 59
AGENTS.md
DEMARRER-RECETTE-LOCALE.md
QUALIFICATION-RETOUR-BACKEND.md
RECETTE-ADMINISTRATION-MAQUETTES.md
config/vercel.preview.json
scripts/recette/lancer-candidat-persistant.ps1
scripts/recette/marquer-preview.mjs
scripts/recette/servir-candidat-persistant.mjs
scripts/recette/verifier-build.mjs
server/documents/catalogue.js
server/documents/conservation-documentaire.js
server/documents/indicateurs-stockage.js
server/documents/politique-maintenance.js
server/documents/rapport-maintenance.js
server/documents/referentiel.js
server/vercel/preview.js
src/admin/ArchivesMaintenance.jsx
src/admin/CadreAdministration.jsx
src/admin/Connexion.jsx
src/admin/MaintenanceAdmin.jsx
src/admin/ModaleGestion.jsx
src/admin/ModifierMotDePasse.jsx
src/admin/documents/Corbeille.jsx
src/admin/documents/EcranRubriques.jsx
src/admin/documents/EditeurDocuments.jsx
src/admin/documents/OrdreDocuments.jsx
src/components/partials/PlanningCarrousel.jsx
src/components/partials/TeamCard.jsx
src/pages/TeamAnim.jsx
tests/integration/approfondissement-preview.test.mjs
tests/integration/candidat-postgres-local.mjs
tests/integration/hote-documentaire.mjs
tests/integration/lancer-recette-locale.mjs
tests/integration/navigateur-local.mjs
tests/integration/preview-vercel.test.mjs
tests/integration/verification-connexion-navigateurs.mjs
tests/integration/verification-contenus-metier-chrome.mjs
RAPPORT-EQUIPE-SALARIEE.md
RAPPORT-INTEGRATION-MAINTENANCE-EQUIPE.md
RAPPORT-MAINTENANCE-ADMIN-PLUS.md
RECETTE-CORRECTIFS-CLAVIER-MODALES.md
db/migrations/008_parametres_maintenance.sql
scripts/documents/portraits-equipe-locaux.mjs
server/documents/equipe.js
server/documents/nettoyage-maintenance.js
server/documents/parametres-maintenance.js
server/documents/sauvegarde-maintenance.js
shared/parametres-maintenance.js
src/admin/ParametresMaintenance.jsx
src/admin/equipe/clientEquipe.js
src/admin/equipe/equipe.css
src/admin/maintenance-admin.css
src/admin/rapportMaintenance.js
src/admin/useFermetureModale.js
tests/documents/equipe.test.mjs
tests/integration/verification-equipe-maintenance-postgres.mjs
tests/integration/verification-equipe-navigateurs.mjs
tests/integration/verification-fermeture-modales-navigateurs.mjs
tests/integration/verification-maintenance-navigateurs.mjs
divergents 13
ROADMAP.md
scripts/recette/lancer-auth-neon-b.ps1
scripts/recette/qualifier-retour-backend-local.ps1
server/auth/documentaire.js
server/documents/montage.js
src/admin/Administration.jsx
src/admin/GestionComptes.jsx
src/admin/GestionDocumentaire.jsx
server/documents/controles-maintenance.js
server/documents/equipe-http.js
server/documents/maintenance-http.js
src/admin/equipe/GestionEquipe.jsx
tests/documents/maintenance-admin-plus.test.mjs
candidat 0

isole 10
server/auth/comptes.js
server/auth/http.js
server/auth/permissions.js
server/auth/sessions.js
server/documents/operations.js
server/documents/rubriques.js
RAPPORT-REPRISE-TECHNIQUE-ISOLEE.md
db/migrations/009_espaces_gestion.sql
shared/espaces-administrables.js
tests/integration/verification-permissions-postgres.mjs
```

## Vérifications et traçabilité

- Le premier passage de référence donne **261 réussites sur 261**. Le vérificateur de build confirme neuf PDF historiques identiques.
- Le premier banc valide le passage de la migration, les refus d’accès, la révocation et la copie logique, avec **12 tests réussis** au total. Le test supplémentaire de partage a ensuite trouvé une donnée synthétique invalide avant le contrôle d’accès. Une catégorie administrative ne peut pas être créée directement dans une rubrique de loisirs. Le test a été corrigé pour exercer le contrôle d’accès et le rattachement via les routes métier.
- Les différences des empreintes historiques ont été vérifiées sur les octets normalisés. Quatre anciennes valeurs correspondent à HEAD. Celle de `server/auth/documentaire.js` correspond au candidat. Le nouveau module commun est couvert par le lanceur. Aucun prévol distant lancé.
- PowerShell refuse `npm.ps1`. Le lint exécuté avec `npm.cmd run lint` a réussi. Le premier essai de comparaison Git a été refusé pour propriétaire différent. La reprise utilise `safe.directory` limité à la seule commande locale.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 3
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-permissions-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions
```

```powershell
npm.cmd run lint
git -c core.safecrlf=false diff --check
git worktree list --porcelain
git rev-parse --short HEAD
git status --short --branch
```

## Résultats définitifs de la qualification locale du lot A

- **263 tests réussis sur 263**, dont les 261 de référence et deux nouveaux tests unitaires. Aucun saut.
- **13 tests réussis sur PostgreSQL jetable**. Neuf couvrent l’intégration Équipe/Maintenance, les navigateurs et le gel. Deux couvrent le lot A et sa modale Chrome. Deux couvrent le transport fictif des notifications. La restauration logique des profils, des sessions, du journal, du catalogue et des objets a également réussi.
- Build public, vérificateur Preview statique, ESLint et `git diff --check` réussis. Le candidat persistant a répondu HTTP 200 après les vérifications. Aucune migration 009 sur son volume.
- Captures Chrome inspectées à [1440 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-15c3ebf6b48f4505b88414bdcb3a4752/captures-integration/chrome-permissions-direction-1440.png>) et [390 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-15c3ebf6b48f4505b88414bdcb3a4752/captures-integration/chrome-permissions-direction-390.png>). Le texte, les cases et les actions de la modale restent accessibles aux deux tailles.
- Les échecs intermédiaires de la fixture navigateur venaient d’une promesse de connexion évaluée sans attente et d’un sélecteur qui cherchait un attribut ARIA explicite au lieu du `dialog` natif. Le test unitaire initial omettait l’usage `metier` de la preuve. Ces fixtures ont été corrigées. Le premier essai d’écriture a été refusé par le bac à sable en lecture seule. La reprise a utilisé les demandes d’écriture limitées au worktree isolé. Un motif de modification et l’encodage de la transmission d’un script ont également été corrigés. Un premier ajout du relevé complet a échoué avec la limite Windows 206 sur la longueur de la commande.

### Empreintes du lanceur historique

| Fichier | Ancienne SHA-256 | Nouvelle SHA-256 |
| --- | --- | --- |
| `server/auth/comptes.js` | `614D850B74E3F4B3146FC99F6C94BBABA858763B0154DBFC43DDD66EAECF827A` | `A4F34F37B37CAA8EC41B2E77ADFE3CCF46D1A8022EE0302BD348C71E868F41F8` |
| `server/auth/documentaire.js` | `8B6A8C9809EE92BA50C2F5054872C0255E40CA3841DBCBCACADAFBC1AF980912` | `D5D8A40168DA15DFC0ECA1F0B77CFE6F662C025899B7F3C0DF900361F19BE6AE` |
| `server/auth/http.js` | `0CF0426A251C22A4426FCC76FCDF46350A339590060A40211983EC14F82FD4E6` | `43956098A3CB2521E7267AE08C5C78247DA1E9469573513DBF5789D85D06A537` |
| `server/auth/permissions.js` | `572AE1D0AB365BB3D61DBFABD03F16EA87354CD1C610D27797252B62C8C4DFAE` | `370CF0EFC2C606D91E1FEB969BDF76D4970846079E5A2F804A188ABF461BD19A` |
| `server/auth/sessions.js` | `F7C2C0A6810BD88841A5139DA31EF5C76D8D251D289B7743A163AA09B17C01DD` | `1A05D30F43C17FE1F38EEAE929D4C404C117A1A56A48B897D6BA97E06CF80371` |
| `shared/espaces-administrables.js` | Ajout | `004C058990CE00A11EC8A86BE8803AC8A7875755F9B40FBC1897A73EF9FC68F7` |

```powershell
node --test tests/auth/espaces-gestion.test.mjs
(Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:4188/' -TimeoutSec 5).StatusCode
```

La création des comptes du banc, la migration SQL, les requêtes locales de catalogue et de gestion, le dump et la restauration sont reproductibles par le lanceur et [le scénario des permissions](tests/integration/verification-permissions-postgres.mjs). Aucun appel externe. Les premières commandes de lecture exploratoire de la session antérieure ne sont plus toutes disponibles dans leur forme exacte.

### Relevé des scripts de reprise

Les commandes ci-dessous sont le relevé des modifications et vérifications reproductibles. Elles sont consignées comme preuve et leur réexécution n'est pas nécessaire sur la copie déjà modifiée.

```powershell
@'
const fs=require('node:fs');const edits={"src/admin/GestionDocumentaire.jsx":[["import GestionEquipe","import { peutVoirCategorie, peutVoirEspace } from '../../shared/espaces-administrables.js'\nimport GestionEquipe"],["vue, changerVue, role, libelleRole","vue, changerVue, role, espaces, libelleRole"],["  const categorieAutorisee = id => !id.startsWith('restauration.') ||\n    ['restauration.menus', 'restauration.allergenes', 'restauration.fermetures'].includes(id)","  const permissionsPersonnalisees = Array.isArray(espaces)\n  const journalAutorise = role !== 'MANAGER' || permissionsPersonnalisees\n  const equipeAutorisee = peutVoirEspace(role, espaces, 'equipe')\n  const categorieAutorisee = id => peutVoirCategorie(role, espaces, id) &&\n    (!id.startsWith('restauration.') || ['restauration.menus', 'restauration.allergenes', 'restauration.fermetures'].includes(id))"],["role === 'MANAGER' ? Promise.resolve(null) : sourceDocuments.journal()","journalAutorise ? sourceDocuments.journal() : Promise.resolve(null)"],["}, [role, vue, relecture])","}, [journalAutorise, vue, relecture])",1],["Object.keys(titresVisuels).filter(id => role !== 'MANAGER' || id.startsWith('restauration.'))","Object.keys(titresVisuels).filter(id => peutVoirCategorie(role, espaces, id))"],["}, [role, vue, relecture])","}, [role, espaces, vue, relecture])"],["<GestionComptes role={role} />","<GestionComptes role={role} permissionsPersonnalisees={permissionsPersonnalisees} />"],["vue === '\u00c9quipe salari\u00e9e' && role !== 'MANAGER' ? <GestionEquipe role={role} />","vue === '\u00c9quipe salari\u00e9e' && equipeAutorisee ? <GestionEquipe autorise={equipeAutorisee} />"],["role !== 'MANAGER' && <EquipeCorbeille role={role}","equipeAutorisee && <EquipeCorbeille autorise={equipeAutorisee} direction={role !== 'MANAGER'}"],["vue === 'Centre de loisirs' && role !== 'MANAGER' &&","vue === 'Centre de loisirs' &&"],["{role !== 'MANAGER' && <section className=\"gestion-carte\">","{journalAutorise && <section className=\"gestion-carte\">"]],"src/admin/equipe/GestionEquipe.jsx":[["const rolesEquipe = new Set(['ADMIN', 'SUPER_ADMIN'])\n\n",""],["useEquipe(role)","useEquipe(autorise)","all"],["!rolesEquipe.has(role)","!autorise","all"],["}, [role, compteur])","}, [autorise, compteur])"],["GestionEquipe({ role })","GestionEquipe({ autorise })"],["EquipeCorbeille({ role, actualiser })","EquipeCorbeille({ autorise, direction, actualiser })"],[{"regex":"<button type=\"button\" onClick=\\{\\(\\) => setDialogue\\(\\{ membre, action: 'purger' \\}\\)\\}>Supprimer d\u00e9finitivement<\\/button>"},"{direction && <button type=\"button\" onClick={() => setDialogue({ membre, action: 'purger' })}>Supprimer d\u00e9finitivement</button>}"]]};const sorties=[];for(const [f,editions] of Object.entries(edits)){let s=fs.readFileSync(f,'utf8');const crlf=s.includes('\r\n');s=s.replaceAll('\r\n','\n');for(let [cle,val,nb] of editions){if(typeof cle==='object')cle=new RegExp(cle.regex);if(typeof cle==='string'?!s.includes(cle):!cle.test(s))throw Error(f+' '+cle);s=nb==='all'?s.replaceAll(cle,val):s.replace(cle,val)}sorties.push([f,crlf?s.replaceAll('\n','\r\n'):s])}for(const [f,s] of sorties)fs.writeFileSync(f,s)
'@ | node
```

```powershell
@'
const fs=require('node:fs');const f='src/admin/GestionComptes.jsx';let s=fs.readFileSync(f,'utf8');const crlf=s.includes('\r\n');s=s.replaceAll('\r\n','\n');for(const [a,b] of [["import { identifiantCanonique","import { espacesAdministrables, restaurationHistorique } from '../../shared/espaces-administrables.js'\nimport { identifiantCanonique"],["const titresActions = {","const titresActions = { permissions: 'Modifier les espaces autoris\u00e9s',"],["export default function GestionComptes({ role }) {","function OptionsEspaces({ selection, choisir }) {\n  return <fieldset className=\"mt-3 mb-3\">\n    <legend className=\"h6\">Espaces autoris\u00e9s</legend>\n    <div className=\"d-flex flex-wrap gap-2 mb-2\">\n      <button type=\"button\" className=\"gestion-neutre\" onClick={() => choisir(restaurationHistorique)}>Restauration uniquement</button>\n      <button type=\"button\" className=\"gestion-neutre\" onClick={() => choisir(Object.keys(espacesAdministrables))}>Tous les espaces</button>\n    </div>\n    {Object.entries(espacesAdministrables).map(([id, libelle]) =>\n      <label key={id} className=\"d-block mb-1\">\n        <input type=\"checkbox\" className=\"form-check-input me-2\" value={id} checked={selection.includes(id)}\n          onChange={event => choisir(event.target.checked ? [...selection, id] : selection.filter(espace => espace !== id))} />\n        {libelle}\n      </label>)}\n    <p className=\"small mb-0\">S\u00e9lectionnez au moins un espace.</p>\n  </fieldset>\n}\n\nexport default function GestionComptes({ role, permissionsPersonnalisees }) {\n  const [roleInvitation, setRoleInvitation] = useState('MANAGER')\n  const [espacesInvitation, setEspacesInvitation] = useState(restaurationHistorique)\n  const [espacesEdition, setEspacesEdition] = useState(restaurationHistorique)\n  const libelleRole = profil => profil === 'MANAGER' && permissionsPersonnalisees ? 'Gestionnaire' : libellesRoles[profil]"],["    agir('', { identifiant, nom, role: valeurs.get('role') })","    const espaces = permissionsPersonnalisees && roleInvitation === 'MANAGER' ? espacesInvitation : undefined\n    if (espaces && !espaces.length) return setMessage('S\u00e9lectionnez au moins un espace.')\n    agir('', { identifiant, nom, role: valeurs.get('role'), espaces })"],["setMessage(''); setInvitation(true)","setMessage(''); setRoleInvitation('MANAGER'); setEspacesInvitation(restaurationHistorique); setInvitation(true)"],["id=\"role-compte\" name=\"role\">","id=\"role-compte\" name=\"role\" value={roleInvitation} onChange={event => setRoleInvitation(event.target.value)}>"],["<option value=\"MANAGER\">Responsable restauration</option>","<option value=\"MANAGER\">{libelleRole('MANAGER')}</option>"],["          <p className=\"gestion-note\">Le code","          {permissionsPersonnalisees && roleInvitation === 'MANAGER' &&\n            <OptionsEspaces selection={espacesInvitation} choisir={setEspacesInvitation} />}\n          <p className=\"gestion-note\">Le code"],["Object.entries(libellesRoles).map(([id, libelle]) => <option value={id} key={id}>{libelle}</option>)","Object.keys(libellesRoles).map(id => <option value={id} key={id}>{libelleRole(id)}</option>)"],["<td>{libellesRoles[compte.role]}</td>","<td>{libelleRole(compte.role)}\n                {permissionsPersonnalisees && compte.role === 'MANAGER' &&\n                  <small className=\"d-block\">{compte.espaces?.map(id => espacesAdministrables[id]).join(', ')}</small>}\n              </td>"],["                {compte.etat","                {permissionsPersonnalisees && compte.role === 'MANAGER' &&\n                  <button type=\"button\" className=\"gestion-neutre\" disabled={verrou} onClick={() => {\n                    setEspacesEdition(compte.espaces)\n                    setDemande({ compte, action: 'permissions' })\n                  }}>Modifier les espaces</button>}\n                {compte.etat"],["onClick={() => setDemande({ compte, action: 'role' })}","onClick={() => { setEspacesEdition(restaurationHistorique); setDemande({ compte, action: 'role' }) }}"],["libellesRoles[demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN']","libelleRole(demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN')"],["        <form onSubmit={event => {","        {demande.action === 'permissions' && <p>Les sessions du compte seront r\u00e9voqu\u00e9es apr\u00e8s enregistrement.</p>}\n        <form onSubmit={event => {"],["          else if (demande.action === 'role') agir(route, { role: demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN', revision }, 'PATCH')","          else if (demande.action === 'permissions' || demande.action === 'role') {\n            const role = demande.action === 'role' ? (demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN') : undefined\n            const espaces = permissionsPersonnalisees && role !== 'ADMIN' ? espacesEdition : undefined\n            if (espaces && !espaces.length) return setMessage('S\u00e9lectionnez au moins un espace.')\n            agir(route, { role, espaces, revision }, 'PATCH')\n          }"],["          {demande.action === 'nom' && <>","          {permissionsPersonnalisees && (demande.action === 'permissions' || demande.action === 'role' && demande.compte.role === 'ADMIN') &&\n            <OptionsEspaces selection={espacesEdition} choisir={setEspacesEdition} />}\n          {demande.action === 'nom' && <>"],["['nom', 'role'].includes(demande.action)","['nom', 'role', 'permissions'].includes(demande.action)"]]){if(!s.includes(a))throw Error(a);s=s.replace(a,b)}fs.writeFileSync(f,crlf?s.replaceAll('\n','\r\n'):s)
'@ | node
```

```powershell
@'
const fs=require('node:fs');const sorties=[];for(const [f,editions] of Object.entries({"server/documents/rubriques.js":[["          await verifierDocument(catalogue.documents[association.document], association.emplacements)\n          associer(catalogue.documents[association.document],","          const document = catalogue.documents[association.document]\n          await verifierDocument(document, [...(document ? emplacementsDocument(document) : []), ...association.emplacements])\n          associer(document,"],["      const rubriques = catalogue.rubriques ??= {}","      async function verifierDocumentsTouches(espacesSupprimes, rattachements) {\n        if (!espacesSupprimes.size) return\n        for (const [id, document] of Object.entries(catalogue.documents)) {\n          if (rattachements.has(id) || Object.keys(document.rangsRubriques ?? {}).some(espace => espacesSupprimes.has(espace))) {\n            await verifierDocument(document)\n          }\n        }\n      }\n      const rubriques = catalogue.rubriques ??= {}"],["for (const documentId of rattachements) await verifierDocument(catalogue.documents[documentId])","await verifierDocumentsTouches(espacesSupprimes, rattachements)"],["for (const documentId of releverRattachements(catalogue, espacesSupprimes)) await verifierDocument(catalogue.documents[documentId])","await verifierDocumentsTouches(espacesSupprimes, releverRattachements(catalogue, espacesSupprimes))"],["...(document?.emplacements ?? []), ...intention.emplacements","...(document ? emplacementsDocument(document) : []), ...intention.emplacements"]],"server/auth/documentaire.js":[["    async autoriser({ categorie, action, slot }) {","    async sessionValide() {\n      return Boolean(await relirePreuveCourante())\n    },\n    async autoriser({ categorie, action, slot }) {"]],"server/documents/montage.js":[["'role_modifie', 'compte_desactive'","'role_modifie', 'permissions_modifiees', 'compte_desactive'"],["    if (direction && !await contexte.autoriserDirection()) return erreur(403, 'ACCES_REFUSE')\n",""],["    return json(200, { journal, documents:","    if (!await contexte.sessionValide()) return erreur(403, 'ACCES_REFUSE')\n    return json(200, { journal, documents:"]],"ROADMAP.md":[["Les sp\u00e9cifications Aiox et B\u00e9n\u00e9voles doivent \u00eatre fournies avant r\u00e9alisation.","L\u2019administration de la page B\u00e9n\u00e9voles suit le lot de permissions personnalisables."]]})){let s=fs.readFileSync(f,'utf8');const crlf=s.includes('\r\n');s=s.replaceAll('\r\n','\n');for(const [a,b] of editions){if(!s.includes(a))throw Error(f+' '+a);s=s.replace(a,b)}sorties.push([f,crlf?s.replaceAll('\n','\r\n'):s])}for(const [f,s] of sorties)fs.writeFileSync(f,s)
'@ | node
```

```powershell
@'
const fs=require('node:fs');const {execFileSync}=require('node:child_process');const h=s=>require('node:crypto').createHash('sha256').update(s.replaceAll('\r\n','\n')).digest('hex').toUpperCase();for(const n of fs.readdirSync('scripts/recette').filter(n=>n.includes('neon-b')&&n.endsWith('.ps1'))){const f='scripts/recette/'+n;const source=fs.readFileSync(f,'utf8');for(const [,p,a] of source.matchAll(/^\s*'([^']+)'\s*=\s*'([0-9A-F]{64})'/gm)){if(!fs.existsSync(p))continue;const b=h(fs.readFileSync(p,'utf8'));if(a===b)continue;const head=h(execFileSync('git',['show','HEAD:'+p],{encoding:'utf8'}));const path='D:/Marie/FamillesRurales-candidat-consolide/'+p;const candidat=fs.existsSync(path)?h(fs.readFileSync(path,'utf8')):'';console.log(f,p,a,b,a===head?'HEAD':a===candidat?'candidat':'inexplique')}}
'@ | node
```

```powershell
@'
const fs=require('node:fs');const h=p=>require('node:crypto').createHash('sha256').update(fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')).digest('hex').toUpperCase();const f='scripts/recette/lancer-auth-neon-b.ps1';let source=fs.readFileSync(f,'utf8');const cibles=['comptes.js','documentaire.js','http.js','permissions.js','sessions.js'];for(const nom of cibles){const p='server/auth/'+nom;const motif=new RegExp("('"+p.replace('.','\\.')+"' = ')[0-9A-F]{64}(')");if(!motif.test(source))throw Error(p);source=source.replace(motif,(_,a,b)=>a+h(p)+b)}const p='shared/espaces-administrables.js';if(source.includes("'"+p+"'"))throw Error(p);source=source.replace(/(    'server\/auth\/transaction\.js' = '[0-9A-F]{64}')(\r?\n)/,(_,ligne,fin)=>ligne+fin+"    '"+p+"' = '"+h(p)+"'"+fin);fs.writeFileSync(f,source)
'@ | node
```

```powershell
@'
const fs=require('node:fs');const f='scripts/recette/qualifier-retour-backend-local.ps1';let s=fs.readFileSync(f,'utf8');const fin=s.includes('\r\n')?'\r\n':'\n';s=s.replaceAll('\r\n','\n');const param='[switch]$IntegrationEquipe, [switch]$BancIsole)';if(!s.includes(param))throw Error('param');s=s.replace(param,'[switch]$IntegrationEquipe, [switch]$BancIsole, [switch]$Permissions)');const garde="$ErrorActionPreference = 'Stop'";s=s.replace(garde,garde+"\nif ($Permissions -and (-not $BancIsole -or -not $IntegrationEquipe)) { throw 'Les permissions exigent le banc isole equipe' }");const dump='docker exec $frId pg_dump';if(!s.includes(dump))throw Error('dump');s=s.replace(dump,"if ($Permissions) {\n  SqlCloture fr_recette_migration (Get-Content -Raw -LiteralPath 'db/migrations/009_espaces_gestion.sql')\n  node --test tests/integration/verification-permissions-postgres.mjs\n  if ($LASTEXITCODE -ne 0) { throw 'Qualification locale des permissions en echec' }\n}\n\n"+dump);fs.writeFileSync('tests/integration/verification-permissions-postgres.mjs',"import assert from 'node:assert/strict'\nimport { test } from 'node:test'\nimport { password } from '../auth/fixture-integration.mjs'\nimport { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'\n\ntest('Migration additive et revocation des espaces de gestion sur PostgreSQL jetable', { timeout: 60_000 }, async t => {\n  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)\n  assert(Number.isInteger(port) && port > 1024 && port !== 59002)\n  assert.equal(process.env.FR_FIXTURE_RETOUR_BACKEND, 'postgres-jetable-verifie')\n  const serveur = await lancerCandidatPostgresLocal({\n    config: configCandidat(), racineStatique: process.env.FR_CANDIDAT_DIST, persistant: true\n  })\n  t.after(() => serveur.fermer())\n  const comptes = '/api/admin/comptes'\n  const equipe = '/api/admin/equipe'\n  const rubriques = '/api/admin/rubriques'\n  const options = cookie => ({ cookie, origin: serveur.origine, 'content-type': 'application/json' })\n  async function appeler(chemin, { cookie = '', corps, methode, statut = 200 } = {}) {\n    const reponse = await fetch(serveur.origine + chemin, {\n      method: methode ?? (corps ? 'POST' : 'GET'), headers: options(cookie),\n      body: corps ? JSON.stringify(corps) : undefined\n    })\n    assert.equal(reponse.status, statut, chemin)\n    return reponse\n  }\n  async function session(username) {\n    const connexion = await appeler('/api/auth/sign-in/username', { corps: { username, password } })\n    return connexion.headers.getSetCookie().map(ligne => ligne.split(';', 1)[0]).join('; ')\n  }\n\n  const direction = await session('fixture_direction')\n  const ancienGestionnaire = await session('fixture_restauration')\n  const lireGestionnaire = async () => {\n    const resultat = await (await appeler(comptes, { cookie: direction })).json()\n    return resultat.comptes.find(compte => compte.identifiant === 'fixture_restauration')\n  }\n  const historique = await lireGestionnaire()\n  assert.deepEqual(historique.espaces, ['restauration'])\n  await appeler(equipe, { cookie: ancienGestionnaire, statut: 403 })\n  await appeler(rubriques, { cookie: ancienGestionnaire, statut: 403 })\n  const chemin = comptes + '/' + historique.id\n  const modifier = (espaces, revision, statut) =>\n    appeler(chemin, { cookie: direction, methode: 'PATCH', corps: { espaces, revision }, statut })\n  await modifier([], historique.revision, 403)\n  await modifier(['equipe', 'equipe'], historique.revision, 403)\n  await modifier(['benevoles'], historique.revision, 403)\n  await modifier(['equipe', 'loisirs'], historique.revision, 200)\n  await modifier(['restauration'], historique.revision, 409)\n  await appeler(equipe, { cookie: ancienGestionnaire, statut: 403 })\n\n  const gestionnaire = await session('fixture_restauration')\n  const actualise = await lireGestionnaire()\n  assert.deepEqual(actualise.espaces, ['loisirs', 'equipe'])\n  await appeler(equipe, { cookie: gestionnaire })\n  await appeler(rubriques, { cookie: gestionnaire })\n  const { journal } = await (await appeler('/api/admin/journal', { cookie: gestionnaire })).json()\n  assert(journal.every(event => event.source === 'documents' &&\n    (event.categorie === 'equipe' || event.categorie.startsWith('loisirs.'))))\n  await appeler(comptes, { cookie: gestionnaire, statut: 403 })\n  await appeler('/api/admin/documents/maintenance', { cookie: gestionnaire, statut: 403 })\n  await modifier(['restauration'], actualise.revision, 200)\n  await appeler(equipe, { cookie: gestionnaire, statut: 403 })\n  await appeler('/api/documents/equipe')\n})\n",{flag:'wx'});fs.writeFileSync(f,s.replaceAll('\n',fin))
'@ | node
```

```powershell
@'
const fs=require('node:fs');const sorties=[];for(const [f,editions] of Object.entries({"server/documents/operations.js":[["autoriser, scopeKey, exigerVisuel = false })","autoriser, autoriserDestination = () => true, scopeKey, exigerVisuel = false })"],["  async function verifierAcces(catalogue) {\n    const document = catalogue.documents[documentId]\n    const categorie = document?.category ?? intention.category\n    exiger(categorie && await autoriser({ action, acteur, documentId, categorie, slot:document?.slot }) === true, 'DOCUMENT_INDISPONIBLE')\n    return document\n  }","  async function verifierAcces(catalogue) {\n    const document = catalogue.documents[documentId]\n    const categorie = document?.category ?? intention.category\n    exiger(categorie && await autoriser({ action, acteur, documentId, categorie, slot:document?.slot }) === true, 'DOCUMENT_INDISPONIBLE')\n    const destinations = document?.emplacements ?? (intention.rubrique ? [intention.rubrique] : [])\n    for (const id of destinations) exiger(await autoriserDestination(id), 'DOCUMENT_INDISPONIBLE')\n    return document\n  }"],["  let cible, emplacement\n  return modifierCatalogue","  let cible, emplacement, destinationsCourantes\n  return modifierCatalogue"],["      emplacement = document?.slot\n","      emplacement = document?.slot\n      destinationsCourantes = document?.emplacements ?? (intention.rubrique ? [intention.rubrique] : [])\n"],["    async avantEcriture() {\n      exiger(await autoriser({ action, acteur, documentId, categorie: cible, slot:emplacement }) === true, 'DOCUMENT_INDISPONIBLE')\n    },","    async avantEcriture() {\n      exiger(await autoriser({ action, acteur, documentId, categorie: cible, slot:emplacement }) === true, 'DOCUMENT_INDISPONIBLE')\n      for (const id of destinationsCourantes) exiger(await autoriserDestination(id), 'DOCUMENT_INDISPONIBLE')\n    },"],["  const { categorie, categoryRevision, documentIds, acteur, operationId, maintenant, autoriser, espace } = options","  const { categorie, categoryRevision, documentIds, acteur, operationId, maintenant, autoriser, espace, autoriserDestination = () => true } = options"],["  async function autoriserOrdre() {\n    for","  async function autoriserOrdre() {\n    if (espace && espace !== categorie) exiger(await autoriserDestination(espace), 'DOCUMENT_INDISPONIBLE')\n    for"]],"server/documents/montage.js":[["  const lireContexte = async headers => lireContexteDocumentaire(await chargerAuth(), headers, cleSession)","  async function lireContexte(headers) {\n    const contexte = await lireContexteDocumentaire(await chargerAuth(), headers, cleSession)\n    if (!contexte) return null\n    return { ...contexte, autoriserDestination: id => contexte.autoriserEspace(id === 'documents-administratifs' ? 'administratif' : 'loisirs') }\n  }"],["    const autoriserDestination = id => id === 'documents-administratifs' ? administratif() : loisirs()","    const { autoriserDestination } = contexte"]]})){let s=fs.readFileSync(f,'utf8');const crlf=s.includes('\r\n');s=s.replaceAll('\r\n','\n');for(const [a,b] of editions){if(!s.includes(a))throw Error(f+' '+a);s=s.replace(a,b)}sorties.push([f,crlf?s.replaceAll('\n','\r\n'):s])}for(const [f,s] of sorties)fs.writeFileSync(f,s)
'@ | node
```

```powershell
@'
const fs=require('node:fs');const sorties=[];for(const [f,editions] of Object.entries({"tests/integration/verification-permissions-postgres.mjs":[["import { test }","import { randomUUID } from 'node:crypto'\nimport { test }"],["headers: options(cookie),","headers: { ...options(cookie), 'idempotency-key': randomUUID() },"],["  await modifier(['restauration'], actualise.revision, 200)\n  await appeler(equipe, { cookie: gestionnaire, statut: 403 })","  await modifier(['administratif'], actualise.revision, 200)\n  await appeler(equipe, { cookie: gestionnaire, statut: 403 })\n  const administratif = await session('fixture_restauration')\n  const projections = await (await appeler(rubriques, { cookie: administratif })).json()\n  assert.deepEqual(projections.espaces, [])\n  assert.deepEqual(projections.rubriques, {})\n  assert(Object.values(projections.emplacements).every(document => document.categorie === 'administratif'))\n  const rubrique = randomUUID()\n  await appeler(rubriques, { cookie: direction, corps: {\n    action: 'enregistrer_rubrique', id: rubrique, revision: projections.revision,\n    rubrique: { titre: 'Rubrique de test privee', rang: 0, visible: true, debut: null, fin: null }\n  } })\n  const document = { documentId: randomUUID(), title: 'Document prive de test', category: 'administratif', slot: null }\n  await appeler('/api/admin/documents', { cookie: administratif, corps: { ...document, rubrique }, statut: 404 })\n  await appeler('/api/admin/documents', { cookie: administratif, corps: document, statut: 201 })\n  const revision = (await (await appeler(rubriques, { cookie: administratif })).json()).revision\n  await appeler(rubriques, { cookie: administratif, statut: 404,\n    corps: { action: 'associer_emplacements', id: document.documentId, revision, emplacements: [rubrique] } })\n  await appeler(rubriques, { cookie: direction,\n    corps: { action: 'associer_emplacements', id: document.documentId, revision, emplacements: [rubrique] } })\n  await appeler('/api/admin/documents/' + document.documentId, { cookie: administratif, methode: 'PATCH', statut: 404,\n    corps: { title: 'Titre modifie', version: 2 } })\n  const revisionCompte = (await lireGestionnaire()).revision\n  await modifier(['restauration'], revisionCompte, 200)"]],"db/migrations/009_espaces_gestion.sql":[["    AND espaces_gestion <@ ARRAY['restauration','loisirs','administratif','equipe']::text[]","    AND espaces_gestion <@ ARRAY['restauration','loisirs','administratif','equipe']::text[]\n    AND cardinality(espaces_gestion) = (\n        ('restauration' = ANY(espaces_gestion))::integer + ('loisirs' = ANY(espaces_gestion))::integer\n        + ('administratif' = ANY(espaces_gestion))::integer + ('equipe' = ANY(espaces_gestion))::integer\n    )"]]})){let s=fs.readFileSync(f,'utf8');const crlf=s.includes('\r\n');s=s.replaceAll('\r\n','\n');for(const [a,b] of editions){if(!s.includes(a))throw Error(f+' '+a);s=s.replace(a,b)}sorties.push([f,crlf?s.replaceAll('\n','\r\n'):s])}for(const [f,s] of sorties)fs.writeFileSync(f,s)
'@ | node
```

```powershell
@'
const fs=require('node:fs');const sorties=[];for(const [f,editions] of Object.entries({"tests/integration/verification-permissions-postgres.mjs":[["import { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'","import { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'\nimport { attendre, ouvrir } from './navigateur-local.mjs'"],["    assert.equal(reponse.status, statut, chemin)","    assert.equal(reponse.status, statut, chemin + ' ' + (reponse.ok ? '' : (await reponse.clone().json()).erreur))"],["  await appeler('/api/admin/documents', { cookie: administratif, corps: { ...document, rubrique }, statut: 404 })","  await appeler('/api/admin/documents', { cookie: administratif, corps: { ...document, category: 'loisirs.ponctuel', rubrique }, statut: 404 })"],["  const revisionCompte = (await lireGestionnaire()).revision","  await t.test('La direction peut consulter les permissions sur ordinateur et mobile', async sousTest => {\n    const navigateur = await ouvrir(sousTest, 'chrome')\n    await navigateur.naviguer(serveur.origine)\n    const corps = JSON.stringify({ username: 'fixture_direction', password })\n    assert.equal(await navigateur.evaluer(`fetch('/api/auth/sign-in/username', {\n      method:'POST', headers:{ 'Content-Type':'application/json' }, body: ${JSON.stringify(corps)}\n    }).then(reponse => reponse.status)`), 200)\n    await navigateur.naviguer(serveur.origine + '/administration')\n    const utilisateur = `[...document.querySelectorAll('nav[aria-label=\"Administration\"] button')].find(b => b.textContent.trim() === 'Utilisateurs')`\n    await attendre(navigateur.evaluer, `Boolean(${utilisateur})`, 'Navigation de direction')\n    await navigateur.evaluer(`(${utilisateur}).click()`)\n    const editer = `[...document.querySelectorAll('tr')].find(ligne => ligne.textContent.includes('fixture_restauration'))\n      ?.querySelector('.gestion-commandes-compte button:nth-child(2)')`\n    await attendre(navigateur.evaluer, `Boolean(${editer})`, 'Compte de gestionnaire visible')\n    await navigateur.evaluer(`(${editer}).click()`)\n    await attendre(navigateur.evaluer, `document.querySelectorAll('[role=\"dialog\"] input[type=checkbox]').length === 4`, 'Cases des espaces')\n    assert.equal(await navigateur.evaluer(`[...document.querySelectorAll('[role=\"dialog\"] input:checked')].map(caseDroit => caseDroit.value).join(',')`), 'administratif')\n    for (const largeur of [1440, 390]) {\n      await navigateur.taille(largeur, 850)\n      assert(await navigateur.evaluer(`document.querySelector('[role=\"dialog\"]').getBoundingClientRect().right <= innerWidth`))\n      await navigateur.capture('permissions-direction-' + largeur)\n    }\n  })\n  const revisionCompte = (await lireGestionnaire()).revision"]],"src/admin/GestionDocumentaire.jsx":[["  role_modifie: 'Profil modifi\u00e9',","  permissions_modifiees: 'Espaces autoris\u00e9s modifi\u00e9s', role_modifie: 'Profil modifi\u00e9',"]]})){let s=fs.readFileSync(f,'utf8');const crlf=s.includes('\r\n');s=s.replaceAll('\r\n','\n');for(const [a,b] of editions){if(!s.includes(a))throw Error(f+' '+a);s=s.replace(a,b)}sorties.push([f,crlf?s.replaceAll('\n','\r\n'):s])}for(const [f,s] of sorties)fs.writeFileSync(f,s)
'@ | node
```

```powershell
@'
const fs=require('node:fs');const f='tests/integration/verification-permissions-postgres.mjs';const s=fs.readFileSync(f,'utf8');const cible=".then(reponse => reponse.status)" + String.fromCharCode(96) + "), 200)";if(!s.includes(cible))throw Error('promesse');fs.writeFileSync(f,s.replace(cible,".then(reponse => reponse.status)" + String.fromCharCode(96) + ", true), 200)"));
'@ | node
```

```powershell
@'
const fs=require('node:fs');const cp=require('node:child_process');const path=require('node:path');const a=process.cwd(), b='D:/Marie/FamillesRurales-candidat-consolide';const lignes=p=>new Set(cp.execFileSync('git',['--no-optional-locks','-c','core.quotepath=false','-c','safe.directory=D:/Marie/FamillesRurales-candidat-consolide','status','--porcelain=v1','-uall'],{encoding:'utf8',cwd:p}).trimEnd().split(/\r?\n/).filter(Boolean).map(s=>s.slice(3)));const original=lignes(b), copie=lignes(a);const hash=(d,f)=>{const p=path.join(d,f);return fs.existsSync(p)?require('node:crypto').createHash('sha256').update(fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')).digest('hex'):null};for(const [g,l] of [['identiques',[...original].filter(f=>copie.has(f)&&hash(a,f)===hash(b,f))],['divergents',[...original].filter(f=>copie.has(f)&&hash(a,f)!==hash(b,f))],['candidat',[...original].filter(f=>!copie.has(f))],['isole',[...copie].filter(f=>!original.has(f))]])console.log(g+' '+l.length+'\n'+l.join('\n'));
'@ | node
```

```powershell
@'
require('node:fs').writeFileSync('tests/auth/espaces-gestion.test.mjs',"import assert from 'node:assert/strict'\nimport { test } from 'node:test'\nimport { contexteDocumentaire } from '../../server/auth/documentaire.js'\nimport { espacesAdministrables, normaliserEspaces, peutVoirCategorie, peutVoirEspace } from '../../shared/espaces-administrables.js'\n\ntest('Le catalogue filtre les espaces et conserve la restauration historique', () => {\n  assert.deepEqual(normaliserEspaces(['equipe', 'loisirs']), ['loisirs', 'equipe'])\n  for (const invalide of [undefined, [], ['equipe', 'equipe'], ['benevoles'], ['__proto__']]) {\n    assert.equal(normaliserEspaces(invalide), null)\n  }\n  for (const espace of Object.keys(espacesAdministrables)) {\n    assert.equal(peutVoirEspace('MANAGER', undefined, espace), espace === 'restauration')\n    assert(peutVoirEspace('ADMIN', [], espace))\n    assert(peutVoirEspace('SUPER_ADMIN', [], espace))\n  }\n  assert(peutVoirCategorie('MANAGER', undefined, 'restauration.menus'))\n  assert(!peutVoirCategorie('MANAGER', undefined, 'restauration.vacances'))\n  assert(!peutVoirCategorie('MANAGER', [], 'restauration.menus'))\n  assert(!peutVoirCategorie('MANAGER', ['loisirs'], 'administratif'))\n  assert(!peutVoirEspace('MANAGER', ['equipe'], 'maintenance'))\n})\n\ntest('Un Gestionnaire multi-espace ne dispose pas de la purge et une revision obsolete est refusee', async () => {\n  let preuve = {\n    user_id: '10000000-0000-0000-0000-000000000001', session_id: '10000000-0000-0000-0000-000000000002',\n    role: 'MANAGER', etat: 'actif', revision_acces: 1, espaces_gestion: Object.keys(espacesAdministrables)\n  }\n  const contexte = await contexteDocumentaire(async () => preuve, new Uint8Array(32))\n  assert(contexte)\n  assert(await contexte.autoriser({ categorie: 'administratif', action: 'restaurer', slot: null }))\n  assert(!await contexte.autoriser({ categorie: 'administratif', action: 'supprimer_definitivement', slot: null }))\n  assert(await contexte.autoriserEspace('equipe'))\n  assert(!await contexte.autoriserDirection())\n  assert(!await contexte.autoriserMaintenance())\n  preuve = { ...preuve, revision_acces: 2, espaces_gestion: ['administratif'] }\n  assert(!await contexte.sessionValide())\n  assert(!await contexte.autoriserEspace('equipe'))\n  assert(!await contexte.autoriser({ categorie: 'administratif' }))\n})\n",{flag:'wx'})
'@ | node
```

```powershell
@'
const fs=require('node:fs');const sorties=[];for(const [f,editions] of Object.entries({"tests/auth/espaces-gestion.test.mjs":[["role: 'MANAGER', etat: 'actif', revision_acces: 1","role: 'MANAGER', etat: 'actif', usage: 'metier', revision_acces: 1"]],"tests/integration/verification-permissions-postgres.mjs":[["const editer = `[...document.querySelectorAll('tr')].find(ligne => ligne.textContent.includes('fixture_restauration'))\n      ?.querySelector('.gestion-commandes-compte button:nth-child(2)')`","const editer = `Array.from([...document.querySelectorAll('tr')].find(ligne => ligne.textContent.includes('fixture_restauration'))\n      ?.querySelectorAll('button') ?? []).find(bouton => bouton.textContent.trim() === 'Modifier les espaces')`"],["[role=\"dialog\"]","dialog[open]","all"],["  const historique = await lireGestionnaire()","  for (const [identifiant, espaces, statut] of [\n    ['fixture_sans_espace', [], 403], ['fixture_une_permission', ['equipe'], 201],\n    ['fixture_deux_permissions', ['loisirs', 'equipe'], 201]\n  ]) {\n    await appeler(comptes, { cookie: direction, statut, corps: { identifiant, nom: 'Gestionnaire de test', role: 'MANAGER', espaces } })\n  }\n  const historique = await lireGestionnaire()"]],"src/admin/GestionComptes.jsx":[["{demande && <ModaleGestion titre={titresActions[demande.action]} icone=\"compte\" fermer={fermerModale} attente={enCours}>","{demande && <ModaleGestion titre={titresActions[demande.action]} icone=\"compte\" fermer={fermerModale} attente={enCours}\n        protegerSaisie={permissionsPersonnalisees && ['permissions', 'role'].includes(demande.action)}\n        modifications={demande.action === 'permissions' && espacesEdition.join(',') !== demande.compte.espaces?.join(',')}>"]]})){let s=fs.readFileSync(f,'utf8');const crlf=s.includes('\r\n');s=s.replaceAll('\r\n','\n');for(const [a,b,n] of editions){if(!s.includes(a))throw Error(f+' '+a);s=n==='all'?s.replaceAll(a,b):s.replace(a,b)}sorties.push([f,crlf?s.replaceAll('\n','\r\n'):s])}for(const [f,s] of sorties)fs.writeFileSync(f,s)
'@ | node
```

## Point de reprise du lot Bénévoles

L’URL publique `/Benevoles` est associée par le routeur de pages à `src/pages/Benevoles.jsx`. La page contient une colonne de deux images dans `BlocImageTexte`, un titre principal, deux paragraphes d’introduction, quatre sections de texte ou de listes, puis l’action de contact vers `/Contact`. Les images historiques pèsent respectivement 200 100 et 117 630 octets. L’inspection concerne les sources et les fichiers existants. Une comparaison visuelle de l’initialisation éditoriale reste à faire lors du lot B.

La reprise commence par l’inventaire structuré de ces contenus et la vérification de leur rendu à 1440 et 390 px. Intégrer ensuite la permission Bénévoles avec une migration additive séparée, sans attribution automatique aux Gestionnaires existants. Le brouillon, l’ancien état publié, la corbeille et les images référencées devront être couverts par la même validation du catalogue, le même gel et la restauration. Leur qualification doit inclure la publication atomique, le refus d’une révision concurrente et des liens inacceptables, ainsi que l’indépendance de la lecture publique vis-à-vis de PostgreSQL. L’initialisation persistante fera l’objet d’une autorisation séparée.
