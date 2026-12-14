import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'
import { executerDdlNeonB } from '../../scripts/recette/qualifier-ddl-neon-b.mjs'

const uri = user => 'postgresql://' + user + ':synthetique@' + cibleNeonB.direct + '/neondb?sslmode=verify-full&channel_binding=require'

for (const incertain of [false, true]) {
  test('le second DDL est interdit après un premier échec, commit incertain : ' + incertain, async () => {
    const operations = []
    const statuts = []
    let commitMigration = false
    const ouvrir = async ({ username }) => ({
      async executer(sql) {
        operations.push(sql)
        if (sql.includes('pg_try_advisory_lock')) return [{ acquis: true }]
        if (sql === 'matrice') return [[{ resultat: 'MATRICE_NEON_B_OK' }]]
        if (sql.includes('AS absent')) return [{ absent: true }]
        if (sql === 'ddl-admin') {
          if (!incertain) throw new Error('détail confidentiel de la fixture')
          commitMigration = true
        }
        if (sql === 'COMMIT') {
          if (username === 'fr_recette_migration' && commitMigration) throw new Error('réponse indisponible')
          return { command: 'COMMIT' }
        }
        return []
      },
      async fermer() {}
    })
    const ok = await executerDdlNeonB({
      selection: ['AdminPlus', 'Journal'], saisies: { autorite: uri('neondb_owner'), migration: uri('fr_recette_migration') },
      ouvrir, matrice: 'matrice', inventaire: { AdminPlus: { autorite: 'autorite-admin', migration: 'ddl-admin' },
        Journal: { autorite: 'autorite-journal', migration: 'ddl-journal' } },
      journal: (...champs) => statuts.push(champs.join(' '))
    })
    assert.equal(ok, false)
    assert(!operations.includes('autorite-journal'))
    assert.equal(operations.includes('REVOKE fr_recette_operateur_owner FROM fr_recette_migration'), !incertain)
    assert(statuts.includes('AdminPlus_DDL ' + (incertain ? 'ETAT_A_RECONCILIER' : 'ARRET_EXPURGE') + ' dernier_commit=AdminPlus_AUTORITE'))
    assert(!statuts.join(' ').includes('confidentiel'))
  })
}
