const assert = require('node:assert/strict')
const { Pool } = require('pg')
const { Socket } = require('node:net')
const { randomBytes } = require('node:crypto')

function interdireReseau() {
  throw new Error('RESEAU_INTERDIT')
}

Socket.prototype.connect = interdireReseau
globalThis.fetch = interdireReseau

async function verifierBetterAuth() {
  const { betterAuth } = await import('better-auth')
  const { username, twoFactor } = await import('better-auth/plugins')
  const { hashPassword, verifyPassword } = await import('better-auth/crypto')
  const pool = new Pool()
  const requetes = []

  pool.connect = async () => ({
    async query(sql) {
      requetes.push(sql)
      return { rows: [] }
    },
    release() {
      requetes.push('release')
    }
  })

  try {
    const auth = betterAuth({
      database: pool,
      baseURL: 'http://localhost:3000',
      secret: randomBytes(32).toString('hex'),
      telemetry: { enabled: false },
      logger: { disabled: true },
      emailAndPassword: { enabled: true, disableSignUp: true },
      plugins: [username(), twoFactor({ backupCodeOptions: { storeBackupCodes: 'encrypted' } })],
      advanced: { database: { generateId: 'uuid' } }
    })
    for (const methode of ['signInUsername', 'getSession', 'signOut',
      'enableTwoFactor', 'verifyTOTP', 'verifyBackupCode']) {
      assert.equal(typeof auth.api[methode], 'function', methode)
    }
    const { adapter } = await auth.$context
    await assert.rejects(adapter.transaction(async transaction => {
      const resultat = await transaction.findOne({
        model: 'user',
        where: [{ field: 'id', value: '00000000-0000-4000-8000-000000000003' }],
        select: ['id']
      })
      assert.equal(resultat, null)
      throw new Error('PANNE_INJECTEE')
    }), /PANNE_INJECTEE/)

    assert.equal(requetes.length, 4)
    assert.match(requetes[0], /^begin$/i)
    assert.match(requetes[1], /from "user"/i)
    assert.match(requetes[2], /^rollback$/i)
    assert.equal(requetes[3], 'release')

    const password = 'Exemple hors ligne lot 04'
    const hash = await hashPassword(password)
    assert(await verifyPassword({ hash, password }))
    assert(!await verifyPassword({ hash, password: password + '!' }))
    console.log('Better Auth : exports, hachage et rollback de l’adaptateur simulé vérifiés.')
  } finally {
    await pool.end()
  }
}

verifierBetterAuth().catch(erreur => {
  console.error(erreur.message)
  process.exitCode = 1
})
