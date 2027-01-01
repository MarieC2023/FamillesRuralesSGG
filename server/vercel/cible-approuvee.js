// Identifiants non secrets rapprochés des attestations GitHub, Vercel et Neon.
export const cibleQualification = Object.freeze({
  branche: 'feature/qualification-distante-20261222',
  identiteVercel: Object.freeze({
    projet: 'prj_1fuMWBH2MJysfVdZtFdDhAan09B9',
    proprietaire: 'mariec2023',
    depot: 'famillesruralessgg',
    production: 'familles-rurales-sgg.vercel.app',
    exclusions: Object.freeze([
      'familles-rurales-h2tytiaou-maries-projects-c8af82d2.vercel.app',
      'familles-rurales-sgg-maries-projects-c8af82d2.vercel.app',
      'familles-rurales-sgg-git-main-maries-projects-c8af82d2.vercel.app',
      'familles-rurales-48i1jsu2s-maries-projects-c8af82d2.vercel.app',
      'familles-rurales-sgg-git-develop-maries-projects-c8af82d2.vercel.app',
    ]),
  }),
  neon: Object.freeze({
    direct: 'ep-floral-fog-bg5mrbs4.c-9.eu-central-1.aws.neon.tech',
    pooler: 'ep-floral-fog-bg5mrbs4-pooler.c-9.eu-central-1.aws.neon.tech',
  }),
  cron: false,
})

// Le port PDF reste à raccorder et à vérifier dans le bundle de la Function.
export const cibleCapacitePdf = Object.freeze({
  ...cibleQualification,
  branche: 'feature/sonde-capacite-pdf-locale'
})

export const cibleApprouvee = null
const branchesFixture = new Map([
  ['feature/qualification-blob-secours-isoles', 'connectee'],
  ['feature/qualification-secours-isolee', 'secours']
])

export function choisirCiblePreview(env) {
  if (env.FR_PREVIEW_MODE !== 'qualification-blob-secours') return cibleApprouvee
  const branche = env.VERCEL_GIT_COMMIT_REF
  const fixtureBlob = branchesFixture.get(branche)
  if (!fixtureBlob || env.FR_PREVIEW_HTTP_ONLY !== undefined) return null
  return { ...cibleQualification, branche, fixtureBlob }
}
export const portsApprouves = Object.freeze({})
