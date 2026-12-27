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
export const cibleQualificationBlob = Object.freeze({ ...cibleQualification, branche: 'feature/qualification-blob-20261227' })

export const cibleApprouvee = null
export const portsApprouves = Object.freeze({})
