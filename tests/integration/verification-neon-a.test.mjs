import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { executerNeonA } from '../../scripts/recette/qualifier-neon-a.mjs'

const racine = 'ep-dark-cell-bhdd8mor'
const domaine = '.c-10.eu-central-1.aws.neon.tech'
const motFictif = 'fixture%26locale'
const uri = (pooler = false) => 'postgresql://fr_recette_service:' + motFictif + '@' +
  racine + (pooler ? '-pooler' : '') + domaine + '/neondb?sslmode=verify-full&channel_binding=require'

async function lancer({ mode = '--prevol-local', direct = uri(), pooler = uri(true), preuveTransmission, charger } = {}) {
  const traces = []
  const resultat = await executerNeonA({ mode, charger, preuveTransmission,
    lireUri:transport => transport === 'DIRECT' ? direct : pooler,
    journal:(...etape) => traces.push(etape.join(' '))
  })
  const texte = traces.join('\n')
  for (const valeur of [motFictif, racine, 'postgresql://', 'DONNEE_FICTIVE_A_MASQUER']) {
    assert(!texte.includes(valeur), 'Le diagnostic contient une donnée non autorisée')
  }
  return { resultat, traces, texte }
}

test('le prévol valide les deux URI synthétiques sans charger le pilote', async () => {
  const resultat = await lancer({ charger:() => assert.fail('chargement du pilote en prévol') })
  assert.equal(resultat.resultat,true)
  assert(resultat.traces.includes('LOCAL PREFLIGHT TERMINE_SANS_CONNEXION'))
  assert(!resultat.texte.includes('TENTATIVE'))
})

test('le prévol distingue les erreurs de saisie avant toute connexion', async () => {
  const cas = [
    ['', 'URI_ABSENTE'], ["psql '" + uri() + "'", 'URI_ENVELOPPE_COLLAGE'],
    ['"' + uri() + '"', 'URI_ENVELOPPE_COLLAGE'], [uri() + '\r\n', 'URI_CARACTERE_BLANC_OU_CONTROLE'],
    ['chaine-inexploitable', 'URI_FORMAT_INVALIDE'],
    [uri().replace('postgresql:', 'postgres:'), 'URI_PROTOCOLE_INATTENDU'],
    [uri().replace(motFictif, '%ZZ'), 'URI_ENCODAGE_ACCES_INVALIDE'],
    [uri().replace(racine, 'autre-cible'), 'URI_CIBLE_INATTENDUE'],
    [uri(true), 'URI_CIBLE_INATTENDUE'],
    [uri().replace('fr_recette_service', 'autre-role'), 'URI_ROLE_OU_ACCES_INATTENDU'],
    [uri().replace('/neondb', '/autre-base'), 'URI_BASE_PORT_OU_FRAGMENT_INATTENDU'],
    [uri().replace('verify-full', 'require'), 'URI_PARAMETRES_TLS_OU_PLUS_INATTENDUS'],
    [uri().replace('&channel_binding=require', '&sslmode=verify-full'), 'URI_PARAMETRES_TLS_OU_PLUS_INATTENDUS']
  ]
  for (const [direct, code] of cas) {
    const resultat = await lancer({ mode:'--recette-approuvee', direct, charger:() => assert.fail('pilote chargé') })
    assert.equal(resultat.resultat,false)
    assert(resultat.traces.includes('DIRECT PREFLIGHT_URI ' + code), code)
  }
  const autre = await lancer({ mode:'--recette-approuvee', pooler:uri(), charger:() => assert.fail('pilote chargé') })
  assert(autre.traces.includes('POOLER PREFLIGHT_URI URI_CIBLE_INATTENDUE'))
})

test('le prévol expose seulement le premier point Unicode interdit et sa position exacte', async () => {
  const valeurs = [
    ['\ufeff', 'FEFF', 'BOM_OU_ESPACE_SANS_CHASSE_INSECABLE'],
    [' ', '0020', 'ESPACE'],
    ['\u00a0', '00A0', 'ESPACE_INSECABLE'],
    ['\u202f', '202F', 'ESPACE_FINE_INSECABLE'],
    ['\u200b', '200B', 'ESPACE_SANS_CHASSE'],
    ['\u2060', '2060', 'FORMAT_INVISIBLE'],
    ['\u{e0001}', 'E0001', 'FORMAT_INVISIBLE'],
    ['\t', '0009', 'TABULATION'],
    ['\r\n', '000D', 'RETOUR_CHARIOT'],
    ['\n', '000A', 'SAUT_LIGNE'],
    ['\u001b', '001B', 'CONTROLE'],
    ['\u0085', '0085', 'CONTROLE'],
    ['\u0000', '0000', 'NUL'],
    ['\ud800', 'D800', 'SUBSTITUT_ISOLE']
  ]
  const base = uri().replace(motFictif, 'A\u{1f642}B' + motFictif)
  const decoupage = base.indexOf(motFictif)
  const position = [...base.slice(0,decoupage)].length + 1
  for (const [caractere, unicode, nature] of valeurs) {
    const direct = base.slice(0,decoupage) + caractere + base.slice(decoupage) + '\t'
    const resultat = await lancer({ direct, charger:() => assert.fail('pilote chargé en prévol') })
    assert.equal(resultat.resultat,false)
    assert.deepEqual(resultat.traces.filter(ligne => ligne.includes('CARACTERE_RECU')),[
      `DIRECT CARACTERE_RECU position=${position} unicode=U+${unicode} nature=${nature}`
    ])
    assert(resultat.traces.includes('DIRECT PREFLIGHT_URI URI_CARACTERE_BLANC_OU_CONTROLE'))
  }
  const entete = await lancer({ direct:'\ufeff' + uri() })
  assert(entete.texte.includes('position=1 unicode=U+FEFF'))
})

test('les caractères encodés dans le mot de passe restent inchangés jusqu’au décodage URI', async () => {
  const direct = uri().replace(motFictif, 'fixture%20%E2%80%8B%09%26%2520')
  const resultat = await lancer({ direct })
  assert.equal(resultat.resultat,true)
  const preuve = await lancer({ mode:'--recette-approuvee', direct, charger:async () => ({
    ouvrir(options) {
      assert.equal(options.password, 'fixture \u200b\t&%20')
      throw Object.assign(new Error('DONNEE_FICTIVE_A_MASQUER'), { code:'CONNECT_TIMEOUT' })
    }
  }) })
  assert.equal(preuve.resultat,false)
  assert(preuve.traces.includes('DIRECT PREFLIGHT_CONNECTE DELAI_CONNEXION'))
})

test('la comparaison de transmission reste hors réseau et ne révèle aucun condensat', async () => {
  const cle = Buffer.alloc(32,21)
  const empreinte = (valeur) => createHmac('sha256',cle).update(valeur,'utf16le').digest('base64')
  const mode = '--diagnostic-direct-local'
  for (const [statut, direct, source] of [
    ['IDENTIQUE', uri(), uri()],
    ['IDENTIQUE', uri() + '\u00a0', uri() + '\u00a0'],
    ['DIFFERENTE', uri(), uri() + '\u00a0']
  ]) {
    const valeurCle = cle.toString('base64')
    const valeurEmpreinte = empreinte(source)
    const resultat = await lancer({ mode, direct, pooler:'ne doit pas être lu', charger:() => assert.fail('pilote chargé'),
      preuveTransmission:{ cle:valeurCle, empreinte:valeurEmpreinte } })
    assert(resultat.traces.includes('DIRECT TRANSMISSION ' + statut))
    assert.equal(resultat.resultat, statut === 'IDENTIQUE' && direct === uri())
    assert(!resultat.texte.includes(valeurCle) && !resultat.texte.includes(valeurEmpreinte) &&
      !resultat.texte.includes('POOLER'))
  }
})

function clientFictif({ refuserPooler, erreurInsertion, controlesHistoriques = [] } = {}) {
  let controles = 0
  const insertions = []
  const suppressions = []
  const ouverture = []
  const residus = new Map()
  const matrice = { lecture_schema:true, creation_schema:false, lire:true, ajouter:true,
    supprimer:true, modifier:false, lire_utilisateur:true, supprimer_utilisateur:false }
  const sql = (fragments, ...params) => ({
    async execute(db) {
      const phrase = fragments.join('?').trim()
      if (phrase.includes('current_database()')) {
        return { rows:[{ base:'neondb', role:'fr_recette_service', session:'fr_recette_service',
          version:180000, schema_present:true, verification:320, attendu:320 }] }
      }
      if (phrase.includes('has_schema_privilege')) {
        if (db.pooler && refuserPooler) {
          if (refuserPooler !== 'MATRICE') throw Object.assign(Error('DONNEE_FICTIVE_A_MASQUER'), { code:refuserPooler })
          return { rows:[{ ...matrice, creation_schema:true }] }
        }
        return { rows:[matrice] }
      }
      if (phrase.startsWith('SELECT EXISTS')) {
        assert.match(phrase,/identifier = 'recette-pg-' \|\| id::text/)
        assert.match(phrase,/value = 'fixture'/)
        const residu = controles < controlesHistoriques.length ? controlesHistoriques[controles] : false
        controles++
        return { rows:[{ residu }] }
      }
      if (phrase.startsWith('SELECT id FROM')) return { rows:residus.has(params[0]) ? [{ id:params[0] }] : [] }
      if (phrase.startsWith('INSERT INTO')) {
        insertions.push(params)
        if (erreurInsertion) {
          residus.set(params[0],params[1])
          throw Object.assign(Error('DONNEE_FICTIVE_A_MASQUER'), { code:'ECONNRESET' })
        }
        return { rows:[{ id:params[0], expiresAt:params[2] }] }
      }
      if (phrase.startsWith('DELETE FROM')) {
        assert.equal(residus.get(params[0]),params[1])
        suppressions.push(params)
        residus.delete(params[0])
        return { numAffectedRows:1n }
      }
      if (phrase.includes('bigint AS entier')) return { rows:[{ entier:'9223372036854775807', octets:Buffer.from([1,2]) }] }
      if (phrase.includes('pg_backend_pid')) return { rows:[{ pid:11, verification:320, attendu:320 }] }
      if (phrase.startsWith('SET LOCAL')) return {}
      if (phrase.includes('AS valeur')) return { rows:[{ valeur:params[0] + 1 }] }
      assert.fail('Requête imprévue dans le banc fictif')
    }
  })
  return { insertions, suppressions, ouverture, residus, charger:async () => ({ sql,
    ouvrir(options) {
      assert.equal(options.password, 'fixture&locale')
      assert.equal(options.channel_binding, 'require')
      assert.equal(options.require_auth, 'scram-sha-256')
      assert.equal(options.ssl.rejectUnauthorized, true)
      assert.equal(options.ssl.servername, options.host)
      assert.equal(typeof options.ssl.checkServerIdentity,'function')
      const db = { pooler:options.host.includes('-pooler'), detruit:false,
        transaction:() => ({ execute:travail => travail(db) }),
        async destroy() { db.detruit = true } }
      ouverture.push(db)
      return db
    }
  }) }
}

test('un écart sur le second transport bloque tout INSERT', async () => {
  const codes = [
    ['MATRICE','MATRICE_PERMISSIONS_INATTENDUE'], ['ENOTFOUND','DNS_ECHEC'],
    ['ERR_TLS_CERT_ALTNAME_INVALID','TLS_NOM_HOTE_REFUSE'], ['CERT_HAS_EXPIRED','TLS_CERTIFICAT_EXPIRE'],
    ['CHANNEL_BINDING_REQUIRED','SCRAM_PLUS_REFUSE'], ['SASL_SIGNATURE_MISMATCH','SCRAM_SIGNATURE_REFUSEE'],
    ['28P01','AUTH_IDENTIFIANTS_REFUSES']
  ]
  for (const [refuserPooler, code] of codes) {
    const fournisseur = clientFictif({ refuserPooler })
    const resultat = await lancer({ mode:'--recette-approuvee', charger:fournisseur.charger })
    assert.equal(resultat.resultat,false)
    assert(resultat.traces.includes('POOLER PREFLIGHT_CONNECTE ' + code))
    assert(!resultat.texte.includes('INSERT_SYNTHETIQUE'))
    assert.equal(fournisseur.insertions.length,0)
    assert(fournisseur.ouverture.every(db => db.detruit))
  }
})

test('un résidu historique ou un contrôle indémontrable arrête le passage sans écriture', async () => {
  const essais = [
    { controles:[true], etape:'DIRECT VERIFIER_RESIDU_ANTERIEUR', statut:'RESIDU_ANTERIEUR_DETECTE' },
    { controles:[false,true], etape:'POOLER VERIFIER_RESIDU_ANTERIEUR', statut:'RESIDU_ANTERIEUR_DETECTE' },
    { controles:[false,false,true], etape:'DIRECT RESIDU_JUSTE_AVANT_INSERT', statut:'RESIDU_ANTERIEUR_DETECTE' },
    { controles:[null], etape:'DIRECT VERIFIER_RESIDU_ANTERIEUR', statut:'CONTROLE_RESIDU_INDEMONTRABLE' }
  ]
  for (const { controles, etape, statut } of essais) {
    const fournisseur = clientFictif({ controlesHistoriques:controles })
    const resultat = await lancer({ mode:'--recette-approuvee', charger:fournisseur.charger })
    assert.equal(resultat.resultat,false)
    assert(resultat.traces.includes(etape + ' ' + statut))
    assert(!resultat.texte.includes('INSERT_SYNTHETIQUE'))
    assert.equal(fournisseur.insertions.length,0)
    assert.equal(fournisseur.suppressions.length,0)
    assert(fournisseur.ouverture.every(db => db.detruit))
  }
})

test('le nominal effectue une insertion par transport et vérifie l’absence en connexion fraîche', async () => {
  const fournisseur = clientFictif()
  const resultat = await lancer({ mode:'--recette-approuvee', charger:fournisseur.charger })
  assert.equal(resultat.resultat,true)
  for (const transport of ['DIRECT','POOLER']) {
    const lancement = resultat.traces.indexOf(transport + ' INSERT_SYNTHETIQUE TENTATIVE')
    assert(lancement > 0)
    for (const cible of ['DIRECT','POOLER']) {
      const controle = resultat.traces.indexOf(cible + ' VERIFIER_RESIDU_ANTERIEUR OK')
      assert(controle >= 0 && controle < lancement)
    }
    const controleFinal = resultat.traces.indexOf(transport + ' RESIDU_JUSTE_AVANT_INSERT OK')
    assert(controleFinal >= 0 && controleFinal < lancement)
    assert(resultat.traces.includes(transport + ' ABSENCE_CONNEXION_FRAICHE OK'))
    assert(resultat.traces.includes(transport + ' PASSAGE OK'))
  }
  assert.equal(fournisseur.insertions.length,2)
  assert.equal(fournisseur.suppressions.length,0)
  assert(fournisseur.ouverture.every(db => db.detruit))
})

test('une réponse perdue après l’insertion mène à un nettoyage borné sans passer au pooler', async () => {
  const fournisseur = clientFictif({ erreurInsertion:true })
  const resultat = await lancer({ mode:'--recette-approuvee', charger:fournisseur.charger })
  assert.equal(resultat.resultat,false)
  assert(resultat.traces.includes('DIRECT TRANSACTION_ANNULEE CONNEXION_INTERROMPUE'))
  assert(resultat.traces.includes('DIRECT NETTOYAGE_FIXTURE_BORNE OK'))
  assert(resultat.traces.includes('DIRECT ABSENCE_CONNEXION_FRAICHE ECRITURE_RESIDUELLE_NETTOYEE'))
  assert.equal(fournisseur.insertions.length,1)
  assert.equal(fournisseur.suppressions.length,1)
  assert.equal(fournisseur.residus.size,0)
})
