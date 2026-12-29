import { readFile } from 'node:fs/promises'

const mio = 1024 * 1024
const cgroup = '/sys/fs/cgroup/'
export const plafondPreviewPdf = 2048 * mio
const socleMax = 256 * mio
const bornes = [
  ['Max address space', 1024 * mio],
  ['Max cpu time', 30],
  ['Max file size', 32 * mio],
  ['Max open files', 128],
  ['Max core file size', 0]
]

const refuser = () => new Error('ISOLATION_MEMOIRE_REQUISE')

async function lireEntier(lire, chemin) {
  const contenu = (await lire(chemin, 'utf8')).trim()
  const valeur = /^\d+$/.test(contenu) ? Number(contenu) : NaN
  if (!Number.isSafeInteger(valeur)) throw refuser()
  return valeur
}

export async function verifierLimitesProcessusPdf(lire = readFile) {
  const limites = (await lire('/proc/self/limits', 'utf8')).split('\n')
  for (const [nom, max] of bornes) {
    const valeurs = limites.find(ligne => ligne.startsWith(nom + ' '))?.slice(nom.length).trim().split(/\s+/)
    if (!valeurs || valeurs.length < 2 || valeurs.slice(0, 2).some(valeur => !/^\d+$/.test(valeur) || Number(valeur) > max) ||
        valeurs[0] !== valeurs[1]) throw refuser()
  }
}

export async function verifierEnveloppePdf({ worker = false, lire = readFile } = {}) {
  try {
    const lignes = (await lire('/proc/self/cgroup', 'utf8')).trim().split('\n')
    const v1 = lignes.find(ligne => /^\d+:memory:/.test(ligne))
    const ver = v1 ? 1 : 2
    const appartenance = (v1 ?? lignes.find(ligne => ligne.startsWith('0::')))?.split(':')[2]
    const point = ver === 1 ? cgroup + 'memory' : cgroup.slice(0, -1)
    const montages = (await lire('/proc/self/mountinfo', 'utf8')).split('\n')
    const correspond = montages.some(ligne => {
      const [avant, apres] = ligne.split(' - ')
      const [, , , racine, chemin] = avant.split(' ')
      const [systeme, , options] = apres?.split(' ') ?? []
      return racine === appartenance && chemin === point &&
        (ver === 1 ? systeme === 'cgroup' && options?.split(',').includes('memory') : systeme === 'cgroup2')
    })
    if (!appartenance || !correspond) throw refuser()
    const plafond = await lireEntier(lire, point + (ver === 1 ? '/memory.limit_in_bytes' : '/memory.max'))
    const sansSwap = ver === 1
      ? await lireEntier(lire, point + '/memory.memsw.limit_in_bytes') === plafond &&
        await lireEntier(lire, point + '/memory.swappiness') === 0
      : await lireEntier(lire, point + '/memory.swap.max') === 0
    if (plafond < 1904 * mio || plafond > plafondPreviewPdf || !sansSwap) throw refuser()
    if (!worker) {
      const usage = await lireEntier(lire, point + (ver === 1 ? '/memory.usage_in_bytes' : '/memory.current'))
      if (usage > socleMax) throw refuser()
      return plafond
    }
    await verifierLimitesProcessusPdf(lire)
    return plafond
  } catch {
    throw refuser()
  }
}

export async function mesurerMemoirePdf() {
  const appartenance = await readFile('/proc/self/cgroup', 'utf8')
  const v1 = /^\d+:memory:/m.test(appartenance)
  const [courant, pic] = v1 ? ['memory/memory.usage_in_bytes', 'memory/memory.max_usage_in_bytes']
    : ['memory.current', 'memory.peak']
  return { courant: await lireEntier(readFile, cgroup + courant), pic: await lireEntier(readFile, cgroup + pic) }
}
