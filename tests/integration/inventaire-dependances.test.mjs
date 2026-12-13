import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inventorierDependances } from '../../scripts/recette/inventorier-dependances.mjs'

const manifeste = { dependencies:{ application:'^1' }, devDependencies:{ outil:'^2' } }
const verrou = { lockfileVersion:3, packages:{ '':{}, 'node_modules/application':{ version:'1.2.3' },
  'node_modules/outil':{ version:'2.0.0',dev:true }, 'node_modules/transitif':{ version:'1.0.0' } } }

test('inventaire hors ligne sans conclure sur les mises à jour ou avis absents', () => {
  const rapport = inventorierDependances(manifeste,verrou)
  assert.equal(rapport.paquetsVerrouilles,3)
  assert.equal(rapport.securite,null)
  assert.equal(rapport.releveDate,null)
  assert.equal(rapport.misesAJour,'non_verifiees')
  assert.deepEqual(rapport.directes.map(p=>[p.nom,p.version,p.evolution]),[
    ['application','1.2.3',null],['outil','2.0.0',null]])
})

test('le relevé classe une évolution majeure et refuse un inventaire de versions périmé', () => {
  const rapport = inventorierDependances(manifeste,verrou,{
    empreinteVerrou:inventorierDependances(manifeste,verrou).empreinteVerrou,
    date:'2026-12-13T10:00:00Z',
    outdated:{ application:{ current:'1.2.3', latest:'2.0.0' }, outil:{ current:'1.0.0', latest:'2.2.0' } },
    audit:{ vulnerabilities:{ outil:{ severity:'low',isDirect:true,nodes:['node_modules/outil'] },
      transitif:{ severity:'high',isDirect:false,nodes:['node_modules/transitif'] } } }
  })
  assert.equal(rapport.releveDate,'2026-12-13T10:00:00.000Z')
  assert.deepEqual(rapport.directes.map(p=>p.evolution),['majeure',null])
  assert.deepEqual(rapport.securite.map(p=>[p.nom,p.severite,p.production]),[
    ['outil','low',false],['transitif','high',true]])
  const autre = inventorierDependances(manifeste,verrou,{ empreinteVerrou:'ancien verrou', date:rapport.releveDate,
    audit:{ vulnerabilities:{} } })
  assert.equal(autre.securite,null)
  assert.equal(autre.releveDate,null)
})
