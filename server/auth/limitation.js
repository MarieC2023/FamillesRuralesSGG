import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'
import { dansTransaction } from './transaction.js'

export const POLITIQUE_CONNEXION = Object.freeze({
  ip: Object.freeze({ max: 20, secondes: 5 * 60 }),
  identifiant: Object.freeze({ max: 5, secondes: 15 * 60 })
})

export function lireIpVercel(headers) {
  const adresse = headers.get('x-vercel-forwarded-for')?.trim()
  const version = isIP(adresse ?? '')
  if (version === 4) return adresse
  if (version !== 6 || adresse.includes('%')) return null
  const canonique = new URL(`http://[${adresse}]`).hostname.slice(1, -1)
  const mappee = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(canonique)
  if (!mappee) return canonique
  const haute = Number.parseInt(mappee[1], 16)
  const basse = Number.parseInt(mappee[2], 16)
  return [haute >> 8, haute & 255, basse >> 8, basse & 255].join('.')
}

export function cleCompteur(secret, dimension, valeur) {
  return createHmac('sha256', secret).update(dimension + '\0' + valeur).digest()
}

export function etatFenetre(tentatives, maintenant, politique) {
  const debut = maintenant - politique.secondes * 1000
  const conservees = tentatives.map(date => new Date(date).getTime())
    .filter(date => date > debut).sort((a, b) => a - b)
  const admis = conservees.length < politique.max
  const attente = admis ? 0
    : Math.max(1, Math.ceil((conservees[conservees.length - politique.max] - debut) / 1000))
  return { admis, attente, conservees }
}

export async function reserverTentative(pool, config, criteres, { tracer = false } = {}) {
  return dansTransaction(pool, async client => {
    await client.query("SET LOCAL lock_timeout = '2s'")
    await client.query("SET LOCAL statement_timeout = '4s'")
    // Le plafond de cardinalité est partagé entre les invocations Vercel.
    // Le verrou ne vit que pendant cette courte transaction, avant le hachage.
    await client.query('SELECT pg_catalog.pg_advisory_xact_lock(46821, 4)')
    const { rows: [horloge] } = await client.query('SELECT pg_catalog.clock_timestamp() AS maintenant')
    const maintenant = new Date(horloge.maintenant)
    await client.query(`
      DELETE FROM app_auth.compteur_connexion WHERE (dimension, empreinte) IN (
        SELECT dimension, empreinte FROM app_auth.compteur_connexion
        WHERE expire_le <= $1 ORDER BY expire_le LIMIT 32
      )
    `, [maintenant])

    const admissions = []
    for (const critere of [...criteres].sort((a, b) => a.dimension.localeCompare(b.dimension))) {
      const empreinte = cleCompteur(config.limiteSecret, critere.dimension, critere.valeur)
      const { rows: [courant] } = await client.query(`
        SELECT tentatives FROM app_auth.compteur_connexion
        WHERE dimension = $1 AND empreinte = $2 FOR UPDATE
      `, [critere.dimension, empreinte])
      const fenetre = etatFenetre(courant?.tentatives ?? [], maintenant.getTime(), critere)
      admissions.push({ ...critere, empreinte, courant, ...fenetre })
    }

    const attente = Math.max(...admissions.map(a => a.attente))
    if (attente > 0) return { admis: false, attente }

    const nouvelles = admissions.filter(a => !a.courant).length
    if (nouvelles > 0) {
      const { rows: [total] } = await client.query('SELECT count(*)::integer AS total FROM app_auth.compteur_connexion')
      if (total.total + nouvelles > config.maxCompteurs) return { admis: false, attente: 60 }
    }
    for (const admission of admissions) {
      const expire = new Date(maintenant.getTime() + admission.secondes * 1000)
      const dates = [...admission.conservees.map(date => new Date(date)), maintenant]
      await client.query(`
        INSERT INTO app_auth.compteur_connexion (dimension, empreinte, tentatives, expire_le)
        VALUES ($1, $2, $3::timestamptz[], $4)
        ON CONFLICT (dimension, empreinte) DO UPDATE SET
          tentatives = excluded.tentatives, expire_le = excluded.expire_le
      `, [admission.dimension, admission.empreinte, dates, expire])
    }
    return { admis: true, attente: 0, ...(tracer && { maintenant,
      compteurs: admissions.map(({ dimension, empreinte }) => ({ dimension, empreinte })) }) }
  })
}

export async function confirmerTentative(pool, admission) {
  await dansTransaction(pool, async client => {
    await client.query("SET LOCAL lock_timeout = '2s'")
    await client.query("SET LOCAL statement_timeout = '4s'")
    await client.query('SELECT pg_catalog.pg_advisory_xact_lock(46821, 4)')
    for (const { dimension, empreinte } of admission.compteurs) {
      await client.query(`
        UPDATE app_auth.compteur_connexion SET tentatives = ARRAY(
          SELECT instant FROM unnest(tentatives) WITH ORDINALITY AS reservation(instant, position)
          WHERE position <> array_position(tentatives, $3::timestamptz) ORDER BY position
        )
        WHERE dimension = $1 AND empreinte = $2 AND $3::timestamptz = ANY(tentatives)
      `, [dimension, empreinte, admission.maintenant])
    }
  })
}
