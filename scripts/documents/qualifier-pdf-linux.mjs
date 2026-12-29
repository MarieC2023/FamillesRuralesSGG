import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdtemp, open, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { contenuPdfInterdit } from './ports-validation-locale.mjs'
import { mesurerMemoirePdf, verifierEnveloppePdf, verifierLimitesProcessusPdf } from '../../server/vercel/enveloppe-pdf.js'
import { verifierFixturePdfPreview } from './verifier-fixture-pdf-preview.mjs'
import { OCTETS_MAX_PDF_COMPOSITION } from '../../server/documents/referentiel.js'

const lanceurBorne = fileURLToPath(new URL('./borner-processus-pdf.py', import.meta.url))
const bornesQpdf = ['--global', '--parser-max-nesting=64', '--parser-max-container-size=5000', '--max-stream-filters=8', '--']

function exiger(condition, code) {
  if (!condition) throw Error(code)
}

function executer(echeance, env, programme, args, { maximum = 65_536, capturer = false, attendu = 0, budget = 'BUDGET_SORTIE', bornerProcessus = false } = {}) {
  const restant = Math.min(echeance - performance.now(), 25_000)
  exiger(restant > 0, 'BUDGET_DUREE')
  return new Promise((ok, non) => {
    const [executable, parametres] = bornerProcessus
      ? ['/usr/bin/python3', ['-I', '-B', lanceurBorne, String(process.pid), 'outil', programme, ...args]]
      : [programme, args]
    const enfant = spawn(executable, parametres, { env, stdio: ['ignore', 'pipe', 'ignore'] })
    const blocs = []
    let octets = 0
    let arret
    function interrompre(code) {
      arret ??= code
      enfant.kill('SIGKILL')
    }
    const horloge = setTimeout(() => interrompre('BUDGET_DUREE'), restant)
    enfant.stdout.on('data', bloc => {
      if (arret) return
      octets += bloc.length
      if (octets > maximum) interrompre(budget)
      else if (capturer) blocs.push(bloc)
    })
    enfant.once('error', () => {
      clearTimeout(horloge)
      non(Error('OUTIL_INDISPONIBLE'))
    })
    enfant.once('close', code => {
      clearTimeout(horloge)
      if (arret || code !== attendu) non(Error(arret ?? 'DOCUMENT_REFUSE'))
      else ok({ octets, texte:capturer ? Buffer.concat(blocs).toString('utf8') : null })
    })
  })
}

async function lireCompteurCgroup(chemins) {
  for (const chemin of chemins) {
    const valeur = (await readFile(chemin,'utf8').catch(() => '')).trim()
    if (/^\d+$/.test(valeur)) return Number(valeur)
  }
  return null
}

export async function analyserPdfLinux(entree, { essai, fixturePreview = false, validerSeulement = false,
  retournerDerives = false, profilComposition = false, bornerProcessus = false, enveloppeVercel = false,
  profilLivraison = false, environnement = process.env, signalerOutil } = {}) {
  exiger(process.platform === 'linux' && typeof entree === 'string' && entree.length > 0 &&
    [undefined, 'flux', 'volume', 'temps'].includes(essai), 'QUALIFICATION_LINUX_ARGUMENTS')
  const fichier = resolve(entree)
  const profilBancComposition = profilComposition && !profilLivraison
  const limites = { source:OCTETS_MAX_PDF_COMPOSITION, pages:4, objets:profilBancComposition ? 32 : 256,
    flux:profilBancComposition || essai === 'flux' ? 22_000_000 : 32_000_000,
    volume:profilBancComposition || essai === 'volume' ? 22_000_000 : 128_000_000,
    pixels:24_000_000, dimension:6000 }
  const debut = performance.now()
  const echeance = debut + (essai === 'temps' ? 1 : 50_000)
  const lancer = async (programme, args, options) => {
    try {
      return await executer(echeance, environnement, programme, args, { ...options, bornerProcessus })
    } catch (erreur) {
      signalerOutil?.(programme)
      throw erreur
    }
  }
  if (profilLivraison) {
    exiger(bornerProcessus && !enveloppeVercel && !essai, 'LIMITES_PROCESSUS_PDF_INDISPONIBLES')
    await verifierLimitesProcessusPdf()
  } else if (enveloppeVercel) {
    exiger(fixturePreview && bornerProcessus, 'ISOLATION_MEMOIRE_REQUISE')
    await verifierEnveloppePdf({ worker: true })
  } else {
    const plafondMemoire = await lireCompteurCgroup(['/sys/fs/cgroup/memory.max', '/sys/fs/cgroup/memory/memory.limit_in_bytes'])
    exiger(plafondMemoire > 0 && plafondMemoire <= 512 * 1024 * 1024, 'ISOLATION_MEMOIRE_REQUISE')
  }
  const source = await stat(fichier)
  exiger(source.isFile() && source.size > 0 && source.size <= limites.source, 'BUDGET_SOURCE')
  if (fixturePreview) await verifierFixturePdfPreview(fichier)
  const versionQpdf = await lancer('qpdf',['--version'],{ maximum:4096, capturer:true })
  exiger(/^qpdf version 12\.4\.4(?:\r?\n|$)/.test(versionQpdf.texte), 'MOTEUR_QPDF_NON_QUALIFIE')
  const qpdf = (args, options) => lancer('qpdf',[...bornesQpdf, ...args, fichier],options)
  await qpdf(['--is-encrypted'],{ attendu:2 })
  const json = await qpdf(['--json', '--json-stream-data=none'],{ maximum:2_000_000, capturer:true })
  const arbre = JSON.parse(json.texte)
  exiger(Array.isArray(arbre.pages) && arbre.pages.length > 0 && arbre.pages.length <= limites.pages &&
    !contenuPdfInterdit(arbre), 'PROFIL_PDF_REFUSE')
  const flux = Object.entries(arbre.qpdf?.[1] ?? {}).filter(([, entree]) => entree.stream)
  exiger(flux.length <= limites.objets, 'BUDGET_OBJETS')
  let cumule = 0
  let maxFlux = 0
  for (const [objet] of flux) {
    const ordre = /^obj:(\d+) (\d+) R$/.exec(objet)
    exiger(ordre, 'PROFIL_PDF_REFUSE')
    const restant = limites.volume - cumule
    const donnees = await qpdf(['--show-object=' + ordre[1] + ',' + ordre[2], '--filtered-stream-data', '--decode-level=all'],
      { maximum:Math.min(restant, limites.flux), budget:restant < limites.flux ? 'BUDGET_VOLUME' : 'BUDGET_FLUX' })
    cumule += donnees.octets
    maxFlux = Math.max(maxFlux, donnees.octets)
  }
  await qpdf(['--check'])
  if (validerSeulement) return { nombrePages:arbre.pages.length }
  const finValidation = performance.now()
  const informations = await lancer('pdfinfo',['-f','1','-l',String(arbre.pages.length),fichier],{ capturer:true })
  const dimensions = [...informations.texte.matchAll(/^Page\s+\d+\s+size:\s+(\d+(?:\.\d+)?)\s+x\s+(\d+(?:\.\d+)?) pts/gm)]
  exiger(dimensions.length === arbre.pages.length, 'PROFIL_PDF_REFUSE')
  let pixels = 0
  for (const [, largeur, hauteur] of dimensions) {
    const l = Math.ceil(Number(largeur)*2)
    const h = Math.ceil(Number(hauteur)*2)
    exiger(l > 0 && h > 0 && l <= limites.dimension && h <= limites.dimension, 'BUDGET_PIXELS')
    pixels += l*h
  }
  exiger(pixels <= limites.pixels, 'BUDGET_PIXELS')

  const racine = resolve(tmpdir())
  const dossier = await mkdtemp(join(racine, 'fr-mesure-pdf-'))
  exiger(dirname(dossier) === racine, 'DOSSIER_HORS_PERIMETRE')
  try {
    const sorties = []
    const derives = []
    let pixelsReels = 0
    for (let numero = 1; numero <= arbre.pages.length; numero++) {
      const prefixe = join(dossier, 'page-' + numero)
      const png = prefixe + '.png'
      const webp = prefixe + '.webp'
      const debutPage = performance.now()
      await lancer('pdftocairo',['-f',String(numero),'-l',String(numero),'-r','144','-singlefile','-png',fichier,prefixe])
      const arretRendu = performance.now()
      const image = await open(png)
      const entete = Buffer.alloc(24)
      try {
        const { bytesRead } = await image.read(entete)
        exiger(bytesRead === entete.length && entete.toString('ascii', 12, 16) === 'IHDR', 'RENDU_REFUSE')
      } finally { await image.close() }
      const largeur = entete.readUInt32BE(16)
      const hauteur = entete.readUInt32BE(20)
      pixelsReels += largeur * hauteur
      exiger(largeur > 0 && hauteur > 0 && largeur <= limites.dimension && hauteur <= limites.dimension &&
        pixelsReels <= limites.pixels, 'BUDGET_PIXELS')
      await lancer('cwebp',['-quiet','-lossless','-exact',png,'-o',webp])
      const empreinte = createHash('sha256')
      for await (const bloc of createReadStream(webp)) empreinte.update(bloc)
      sorties.push({ numero, largeur, hauteur, octets:(await stat(webp)).size,
        sha256:empreinte.digest('hex'),
        renduMs:Math.round(arretRendu-debutPage), webpMs:Math.round(performance.now()-arretRendu) })
      if (retournerDerives) {
        exiger(sorties.at(-1).octets <= 4_000_000, 'BUDGET_SORTIE')
        derives.push({ numero, largeur, hauteur, octets:await readFile(webp) })
      }
      await rm(png)
      await rm(webp)
    }
    const picCgroupOctets = await lireCompteurCgroup(['/sys/fs/cgroup/memory.peak', '/sys/fs/cgroup/memory/memory.max_usage_in_bytes'])
    return { nombrePages:arbre.pages.length, derives, mesures:{ originauxOctets:source.size, objets:flux.length, cumule, maxFlux, sorties,
      validationMs:Math.round(finValidation-debut), totalMs:Math.round(performance.now()-debut), picCgroupOctets } }
  } finally { await rm(dossier,{ recursive:true, force:true }) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const enveloppeVercel = args.at(-1) === '--enveloppe-vercel'
  if (enveloppeVercel) args.pop()
  const bornerProcessus = args.at(-1) === '--processus-bornes'
  if (bornerProcessus) args.pop()
  const verifierCodecs = args.at(-1) === '--codecs-preview'
  if (verifierCodecs) args.pop()
  const fixturePreview = args.at(-1) === '--fixture-preview'
  if (fixturePreview) args.pop()
  const [entree, essai] = args
  try {
    exiger(args.length <= 2, 'QUALIFICATION_LINUX_ARGUMENTS')
    const points = enveloppeVercel ? { avantMoteur: await mesurerMemoirePdf() } : undefined
    if (verifierCodecs) {
      exiger(fixturePreview && bornerProcessus, 'QUALIFICATION_LINUX_ARGUMENTS')
      const { qualifierCodecsPreview } = await import('../../server/vercel/codecs-qualification.js')
      await qualifierCodecsPreview(resolve(dirname(entree), '../../../codec/node_modules'), { reduireConcurrence: true, enveloppeVercel })
    }
    if (points && verifierCodecs) points.apresCodecs = await mesurerMemoirePdf()
    const { mesures } = await analyserPdfLinux(entree, { essai, fixturePreview, bornerProcessus, enveloppeVercel })
    if (points) mesures.memoire = { ...points, apresMoteur: await mesurerMemoirePdf() }
    console.log(JSON.stringify(mesures))
  } catch (erreur) {
    const code = /^[A-Z_]+$/.test(erreur.message) ? erreur.message : 'QUALIFICATION_ECHOUEE'
    console.error(code)
    process.exitCode = 1
  }
}
