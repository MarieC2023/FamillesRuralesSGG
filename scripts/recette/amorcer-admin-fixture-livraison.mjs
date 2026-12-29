import { randomBytes } from 'node:crypto'
import { betterAuth } from 'better-auth'
import { optionsBetterAuth } from '../../server/auth/configuration.js'
import { motDePasseValide } from '../../server/auth/limites.js'

export const identifiantAdminFixture = 'fixture_livraison_admin'
const origine = 'https://fixture-livraison.invalid'

export async function amorcerAdminFixture(pool, motDePasse) {
  if (!motDePasseValide(motDePasse)) throw new Error('MOT_DE_PASSE_FIXTURE_INVALIDE')
  const garde = await pool.connect()
  try {
    await garde.query('BEGIN')
    const { rows: [etat] } = await garde.query(
      "SELECT current_setting('peri.fixture_livraison',true) AS fixture, current_database() AS base," +
      ' pg_catalog.pg_try_advisory_xact_lock(5098014) AS verrou'
    )
    if (etat?.fixture !== 'jetable-20261229' || etat.base !== 'neondb' || etat.verrou !== true) {
      throw new Error('BASE_FIXTURE_REFUSEE')
    }
    const { rows: [vide] } = await garde.query(
      'SELECT NOT EXISTS (SELECT FROM app_auth."user") AND NOT EXISTS (SELECT FROM app_auth.account) ' +
      'AND NOT EXISTS (SELECT FROM app_auth.profil_securite) AND NOT EXISTS (SELECT FROM app_auth.session) AS ok'
    )
    if (vide?.ok !== true) throw new Error('BASE_FIXTURE_NON_VIDE')
    // Instance privée hors serveur HTTP. L'inscription reste interdite dans le site.
    const options = optionsBetterAuth({ pool, origine, authSecret: randomBytes(32).toString('hex') })
    const auth = betterAuth({
      ...options, emailAndPassword: { ...options.emailAndPassword, disableSignUp: false, autoSignIn: false },
      disabledPaths: options.disabledPaths.filter(path => path !== '/sign-up/email')
    })
    const { user, token } = await auth.api.signUpEmail({ body: {
      email: identifiantAdminFixture + '@example.invalid', name: 'Admin+ qualification synthétique',
      username: identifiantAdminFixture, password: motDePasse
    } })
    if (!user?.id || token) throw new Error('CREATION_FIXTURE_INCOMPLETE')
    await garde.query(
      "INSERT INTO app_auth.profil_securite (user_id, role_metier, etat, enrollement_requis) VALUES ($1,'SUPER_ADMIN','actif',true)",
      [user.id]
    )
    const { rows: [resultat] } = await garde.query(
      'SELECT (SELECT count(*) FROM app_auth."user") = 1 AND ' +
      '(SELECT count(*) FROM app_auth.account WHERE "userId"=$1 AND "providerId"=$2 AND password IS NOT NULL) = 1 AND ' +
      'NOT EXISTS (SELECT FROM app_auth.session) AS ok', [user.id, 'credential']
    )
    if (resultat?.ok !== true) throw new Error('CREATION_FIXTURE_INCOMPLETE')
    await garde.query('COMMIT')
    return user.id
  } catch (erreur) {
    await garde.query('ROLLBACK').catch(() => {})
    throw erreur
  } finally { garde.release() }
}
