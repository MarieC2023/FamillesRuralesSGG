export async function dansTransaction(pool, travail) {
  const client = await pool.connect()
  let erreurConnexion
  try {
    await client.query('BEGIN')
    const resultat = await travail(client)
    await client.query('COMMIT')
    return resultat
  } catch (erreur) {
    try {
      await client.query('ROLLBACK')
    } catch (erreurAnnulation) {
      erreurConnexion = erreurAnnulation
    }
    throw erreur
  } finally {
    client.release(erreurConnexion)
  }
}
