import { createHmac } from 'node:crypto'
import { headersPourBetterAuth } from './cookies.js'
import { accesMetier, peutGererDocuments, ROLES } from './permissions.js'
import { lireAcces, sessionFraiche } from './sessions.js'

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

export async function contexteDocumentaire(lirePreuve, cle, fraicheurSecondes) {
  if (!(cle instanceof Uint8Array) || cle.byteLength < 32) return null
  const preuve = await lirePreuve()
  if (!accesMetier(preuve) || !uuid.test(preuve.user_id) || !uuid.test(preuve.session_id) ||
      !Number.isSafeInteger(preuve.revision_acces) || preuve.revision_acces < 0) return null
  const { user_id: acteur, session_id: session, revision_acces: revision } = preuve
  const scopeKey = createHmac('sha256', cle).update('reservation-documentaire:v1\0')
    .update(JSON.stringify([session, acteur, revision])).digest('hex')

  async function relirePreuveCourante() {
    const actuelle = await lirePreuve()
    return actuelle?.session_id === session && actuelle.user_id === acteur &&
      actuelle.revision_acces === revision && accesMetier(actuelle) ? actuelle : null
  }

  return {
    acteur,
    scopeKey,
    async autoriser({ categorie, action, slot }) {
      const actuelle = await relirePreuveCourante()
      return peutGererDocuments(actuelle, [categorie]) &&
        (action !== 'supprimer_definitivement' ||
          [ROLES.ADMIN, ROLES.SUPER_ADMIN].includes(actuelle.role) &&
          ((actuelle.role === ROLES.ADMIN && slot === null) || sessionFraiche(actuelle, fraicheurSecondes)))
    },
    async confirmationDocumentNecessaire({ categorie, slot }) {
      const actuelle = await relirePreuveCourante()
      return Boolean(fraicheurSecondes) && peutGererDocuments(actuelle, [categorie]) &&
        (actuelle.role === ROLES.SUPER_ADMIN || actuelle.role === ROLES.ADMIN && slot !== null) &&
        !sessionFraiche(actuelle, fraicheurSecondes)
    },
    async autoriserAlerte(categorie) {
      const actuelle = await relirePreuveCourante()
      return actuelle?.role !== ROLES.SUPER_ADMIN && peutGererDocuments(actuelle,[categorie])
    },
    async autoriserMaintenance() {
      return (await relirePreuveCourante())?.role === ROLES.SUPER_ADMIN
    },
    async autoriserDirection() {
      const actuelle = await relirePreuveCourante()
      return actuelle?.role === ROLES.ADMIN || actuelle?.role === ROLES.SUPER_ADMIN
    }
  }
}

export function lireContexteDocumentaire(runtime, enTetes, cle) {
  const headers = headersPourBetterAuth(enTetes)
  return contexteDocumentaire(() => lireAcces({ auth: runtime.auth, pool: runtime.pool, headers }), cle, runtime.config?.fraicheurSecondes)
}
