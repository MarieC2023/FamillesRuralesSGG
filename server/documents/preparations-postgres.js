import { isDeepStrictEqual } from 'node:util'
import { dansTransaction } from '../auth/transaction.js'
import { ErreurDocumentaire } from './catalogue.js'

const vide = () => ({ fichiers: [], pages: [], annexes: [] })
const cle = options => [options.acteur, options.scopeKey, options.documentId, options.version]
const portee = 'acteur = $1 AND portee = $2 AND document_id = $3 AND version_document = $4'
const prolongation = "least(creation + interval '2 hours', clock_timestamp() + interval '30 minutes')"
const poidsTotal = 48_000_000
const piecesMax = 18

function exiger(condition, code = 'COMPOSITION_DOSSIER_INVALIDE') {
  if (!condition) throw new ErreurDocumentaire(code)
}

function vue(dossier) {
  return dossier ? { ...dossier.etat, fichiers:dossier.etat.fichiers.map(({ id, nom, usage })=>({ id, nom, usage })),
    revision: dossier.revision, finalisation: dossier.finalisation }
    : { ...vide(), revision: 0, finalisation: null }
}

function verifierRejeu(dossier, existante, piece) {
  exiger(existante.empreinte === piece.sha256 && existante.usage === piece.usage &&
    dossier.etat.fichiers.some(fichier => fichier.id === piece.id && fichier.nom === piece.nom &&
      fichier.profilRendu === piece.profilRendu), 'CONFLIT_VERSION')
  return vue(dossier)
}

function construireEtat(dossier, demande) {
  const { fichiers, pages, annexes } = demande
  exiger(Array.isArray(fichiers) && fichiers.length <= 6 && Array.isArray(pages) && pages.length <= 18 &&
    Array.isArray(annexes) && annexes.length <= 6 && new Set(fichiers).size === fichiers.length &&
    new Set(annexes).size === annexes.length)
  const existants = new Map(dossier.etat.fichiers.map(fichier => [fichier.id, fichier]))
  exiger(fichiers.every(id => existants.has(id)))
  const selection = new Set(fichiers)
  const pagesExistantes = new Set(dossier.etat.pages.filter(page => selection.has(page.fichier))
    .map(page => page.fichier + '/' + page.numero))
  exiger(pages.length === pagesExistantes.size && pages.every(page => page && Number.isSafeInteger(page.numero) && typeof page.retiree === 'boolean' &&
    pagesExistantes.delete(page.fichier + '/' + page.numero)))
  const annexesAttendues = new Set(dossier.etat.annexes.filter(id => selection.has(id)))
  exiger(annexes.length === annexesAttendues.size && annexes.every(id => annexesAttendues.has(id)))
  return {
    fichiers: fichiers.map(id => existants.get(id)),
    pages: pages.map(({ fichier, numero, retiree }) => ({ fichier, numero, retiree })),
    annexes
  }
}

function composerCommande(etat) {
  const pages = etat.pages.filter(page => !page.retiree).map(({ fichier, numero }) => ({ fichier, numero }))
  exiger(pages.length > 0)
  const inclus = new Set([...pages.map(page => page.fichier), ...etat.annexes])
  return {
    fichiers: etat.fichiers.filter(fichier => inclus.has(fichier.id)).map(({ id, nom }) => ({ id, nom })),
    pages,
    annexes: etat.annexes
  }
}

async function verrouillerMutations(client) {
  await client.query("SET LOCAL lock_timeout = '2s'")
  await client.query("SET LOCAL statement_timeout = '4s'")
  // La clé 41 est réservée à l'enrôlement TOTP et aux opérations Admin+.
  await client.query('SELECT pg_catalog.pg_advisory_xact_lock(46821, 42)')
}

function serialiserMutation(pool, travail) {
  return dansTransaction(pool, async client => {
    await verrouillerMutations(client)
    return travail(client)
  })
}

async function dossierCourant(client, identite) {
  const { rows: [dossier] } = await client.query(`
    SELECT revision, etat, finalisation, expiration <= clock_timestamp() AS expire
    FROM app_preparation.dossier WHERE ${portee}
  `, identite)
  exiger(!dossier?.expire, 'PREPARATION_EXPIREE')
  return dossier
}

async function supprimerExpires(client, limite) {
  const { rowCount } = await client.query(`
    DELETE FROM app_preparation.dossier WHERE (acteur, portee, document_id, version_document) IN (
      SELECT acteur, portee, document_id, version_document FROM app_preparation.dossier
      WHERE expiration <= clock_timestamp() ORDER BY expiration LIMIT $1
    )
  `, [limite])
  return rowCount
}

export function creerPreparationsPostgres(pool) {
  async function mettreAJour(client, identite, etat) {
    const { rows: [dossier] } = await client.query(`
      UPDATE app_preparation.dossier SET etat = $5::jsonb, revision = revision + 1, expiration = ${prolongation}
      WHERE ${portee} AND expiration > clock_timestamp()
      RETURNING etat, revision, finalisation
    `, [...identite, JSON.stringify(etat)])
    exiger(dossier, 'PREPARATION_EXPIREE')
    return vue(dossier)
  }

  async function relirePiecePreparee(client, options, piece) {
    const { rows:[dossier] } = await client.query(`
      SELECT d.revision, d.etat, d.finalisation, d.expiration <= clock_timestamp() AS expire,
        p.id AS piece_id, p.usage, p.empreinte
      FROM app_preparation.dossier d
      LEFT JOIN app_preparation.piece p
        ON (p.acteur,p.portee,p.document_id,p.version_document,p.id)
           = (d.acteur,d.portee,d.document_id,d.version_document,$5::uuid)
      WHERE d.acteur = $1 AND d.portee = $2 AND d.document_id = $3 AND d.version_document = $4
    `, [...cle(options), piece.id])
    exiger(!dossier?.expire, 'PREPARATION_EXPIREE')
    exiger(!dossier?.finalisation, 'PREPARATION_EN_FINALISATION')
    return dossier?.piece_id ? verifierRejeu(dossier, dossier, piece) : null
  }

  async function enregistrerPiece(client, options, piece) {
    const identite = cle(options)
    const dossier = await dossierCourant(client, identite)
    exiger(!dossier?.finalisation, 'PREPARATION_EN_FINALISATION')
    const { rows: [existante] } = await client.query(`
      SELECT usage, empreinte FROM app_preparation.piece WHERE ${portee} AND id = $5
    `, [...identite, piece.id])
    if (existante) return verifierRejeu(dossier, existante, piece)

    const etat = dossier?.etat ?? vide()
    const fichiers = etat.fichiers.filter(fichier => fichier.id !== piece.remplacer)
    exiger(!piece.remplacer || fichiers.length < etat.fichiers.length, 'CONFLIT_VERSION')
    const pages = etat.pages.filter(page => page.fichier !== piece.remplacer)
    const annexes = etat.annexes.filter(id => id !== piece.remplacer)
    exiger(fichiers.length < 6 && pages.length + piece.derives.length <= 18)
    await supprimerExpires(client, piecesMax)
    const { rows: [capacite] } = await client.query(`
      SELECT count(*)::integer AS fichiers, coalesce(sum(poids), 0)::integer AS poids
      FROM app_preparation.piece
    `)
    const poids = piece.octets.length + piece.derives.reduce((total, page) => total + page.octets.length, 0)
    exiger(capacite.fichiers < piecesMax && poids <= 24_000_000 && capacite.poids + poids <= poidsTotal, 'PLAFOND_DEPOTS_ATTEINT')

    if (!dossier) {
      await client.query(`
        WITH date AS (SELECT clock_timestamp() AS maintenant)
        INSERT INTO app_preparation.dossier (acteur, portee, document_id, version_document, creation, expiration)
        SELECT $1, $2, $3, $4, maintenant, maintenant + interval '30 minutes' FROM date
      `, identite)
    }
    await client.query(`
      INSERT INTO app_preparation.piece (acteur, portee, document_id, version_document, id,
        usage, type, empreinte, pages_pdf, original, pages, poids)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::bytea[], $12)
    `, [...identite, piece.id, piece.usage, piece.type, piece.sha256, piece.nombrePages, piece.octets,
      piece.derives.map(page => page.octets), poids])
    fichiers.push({ id:piece.id, nom:piece.nom, usage:piece.usage, profilRendu:piece.profilRendu })
    if (piece.usage === 'annexe') annexes.push(piece.id)
    else pages.push(...piece.derives.map(({ numero }) => ({ fichier: piece.id, numero, retiree: false })))
    return mettreAJour(client, identite, { fichiers, pages, annexes })
  }

  return {
    async lire(options) {
      return vue(await dossierCourant(pool, cle(options)))
    },
    preparerPiece(options, piece, produire) {
      return dansTransaction(pool, async client => {
        await client.query("SET LOCAL statement_timeout = '4s'")
        await client.query("SET LOCAL idle_in_transaction_session_timeout = '70s'")
        const { rows:[verrou] } = await client.query(`
          SELECT pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended(
            pg_catalog.jsonb_build_array($1::uuid, $2::text, $3::uuid, $4::bigint, $5::uuid)::text, 46821)) AS acquis
        `, [...cle(options), piece.id])
        exiger(verrou.acquis, 'PLAFOND_DEPOTS_ATTEINT')
        if (!piece.remplacer) {
          const precedent = await relirePiecePreparee(client, options, piece)
          if (precedent) return precedent
        }
        const rendu = await produire()
        await verrouillerMutations(client)
        return enregistrerPiece(client, options, { ...piece, ...rendu })
      })
    },
    enregistrerPiece(options, piece) {
      return serialiserMutation(pool, client => enregistrerPiece(client, options, piece))
    },
    ordonner(options, demande) {
      return serialiserMutation(pool, async client => {
        const identite = cle(options)
        const dossier = await dossierCourant(client, identite)
        exiger(dossier?.revision === demande.revision && !dossier.finalisation, 'CONFLIT_VERSION')
        const etat = construireEtat(dossier, demande)
        if (isDeepStrictEqual(etat, dossier.etat)) return vue(dossier)
        return mettreAJour(client, identite, etat)
      })
    },
    async lirePage(options, id, numero) {
      const { rows: [page] } = await pool.query(`
        SELECT p.pages[$6::integer] AS octets FROM app_preparation.dossier d
        JOIN app_preparation.piece p USING (acteur, portee, document_id, version_document)
        WHERE ${portee} AND p.id = $5 AND d.expiration > clock_timestamp()
          AND d.etat -> 'fichiers' @> jsonb_build_array(jsonb_build_object('id', $5::uuid::text))
      `, [...cle(options), id, numero])
      exiger(page?.octets, 'DOCUMENT_INDISPONIBLE')
      return page.octets
    },
    figer(options, revision) {
      return serialiserMutation(pool, async client => {
        const identite = cle(options)
        const dossier = await dossierCourant(client, identite)
        exiger(dossier, 'DOCUMENT_INDISPONIBLE')
        exiger(dossier.revision === revision && (!dossier.finalisation ||
          dossier.finalisation.operationId === options.operationId), 'CONFLIT_VERSION')
        const commande = dossier.finalisation?.commande ?? composerCommande(dossier.etat)
        const profils = new Map(dossier.etat.fichiers.map(fichier => [fichier.id,fichier.profilRendu]))
        exiger(commande.fichiers.every(({ id }) => profils.get(id) === options.profilRendu), 'CONFLIT_VERSION')
        if (dossier.finalisation) return commande
        const { rowCount } = await client.query(`
          UPDATE app_preparation.dossier SET finalisation = $5::jsonb, expiration = ${prolongation}
          WHERE ${portee} AND expiration > clock_timestamp()
        `, [...identite, JSON.stringify({ operationId: options.operationId, commande })])
        exiger(rowCount === 1, 'PREPARATION_EXPIREE')
        return commande
      })
    },
    async sources(options, commande) {
      const { rows } = await pool.query(`
        SELECT p.id, p.usage, p.type, p.empreinte, p.pages_pdf, p.original, p.pages
        FROM app_preparation.dossier d JOIN app_preparation.piece p USING (acteur, portee, document_id, version_document)
        WHERE ${portee} AND p.id = ANY($5::uuid[]) AND d.expiration > clock_timestamp()
          AND d.finalisation ->> 'operationId' = $6
      `, [...cle(options), commande.fichiers.map(fichier => fichier.id), options.operationId])
      const pieces = new Map(rows.map(piece => [piece.id, piece]))
      exiger(pieces.size === commande.fichiers.length, 'PREPARATION_EXPIREE')
      return commande.fichiers.map(({ id, nom }) => {
        const piece = pieces.get(id)
        return { id, nom, usage: piece.usage, type: piece.type, sha256: piece.empreinte,
          nombrePages: piece.pages_pdf, octets: piece.original,
          derives: piece.pages.map((octets, index) => ({ octets, numero: index + 1 })) }
      })
    },
    recommencer(options) {
      return serialiserMutation(pool, async client => {
        const identite = cle(options)
        const { rows: [dossier] } = await client.query(`
          SELECT expiration <= clock_timestamp() AS expire FROM app_preparation.dossier WHERE ${portee}
        `, identite)
        exiger(!dossier || dossier.expire, 'CONFLIT_VERSION')
        if (dossier) await client.query('DELETE FROM app_preparation.dossier WHERE ' + portee, identite)
        return vue(null)
      })
    },
    purger() {
      return serialiserMutation(pool, client => supprimerExpires(client, piecesMax))
    }
  }
}
