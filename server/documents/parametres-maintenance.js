import { randomUUID } from 'node:crypto'
import { dansTransaction } from '../auth/transaction.js'
import { categoriesAlertesMaintenance, seuilsMaintenance } from '../../shared/parametres-maintenance.js'

const autorisees = Object.keys(categoriesAlertesMaintenance)
const champs = ['revision', 'destinataires', 'budgetOctets', 'seuils']
const email = /^[a-z0-9.!#$%&'*+/=?^_{}|~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/
const contient = (objet, noms) => objet && typeof objet === 'object' && !Array.isArray(objet) &&
  Object.keys(objet).length === noms.length && noms.every(nom => Object.hasOwn(objet, nom))

export function normaliserParametresMaintenance(valeur) {
  if (!contient(valeur, champs)) return null
  const { revision, destinataires, budgetOctets, seuils } = valeur
  if (!Number.isSafeInteger(revision) || revision < 0 || !Array.isArray(destinataires) || destinataires.length > 5 ||
    (budgetOctets !== null && (!Number.isSafeInteger(budgetOctets) || budgetOctets < 1 || budgetOctets > 1e12)) ||
    !contient(seuils, Object.keys(seuilsMaintenance))) return null
  const { vigilance, attention, critique } = seuils
  if (![vigilance, attention, critique].every(Number.isInteger) || vigilance < 1 || critique > 100 ||
    vigilance >= attention || attention >= critique) return null
  const connus = new Set()
  const resultat = []
  for (const destinataire of destinataires) {
    if (!contient(destinataire, ['adresse', 'categories']) || typeof destinataire.adresse !== 'string' ||
      !Array.isArray(destinataire.categories)) return null
    const adresse = destinataire.adresse.trim().toLowerCase()
    const categories = new Set(destinataire.categories)
    if (adresse.length > 254 || !email.test(adresse) || connus.has(adresse) || !categories.size ||
      categories.size !== destinataire.categories.length || ![...categories].every(c => autorisees.includes(c))) return null
    connus.add(adresse)
    resultat.push({ adresse, categories: [...categories].sort() })
  }
  return { revision, destinataires: resultat, budgetOctets, seuils: { vigilance, attention, critique } }
}

export async function lireParametresMaintenance(pool) {
  const { rows: [ligne] } = await pool.query('SELECT revision,destinataires,budget_octets,seuils FROM app_auth.parametres_maintenance WHERE singleton')
  if (!ligne) throw new Error('PARAMETRES_MAINTENANCE_ABSENTS')
  const resultat = normaliserParametresMaintenance({ revision: ligne.revision, destinataires: ligne.destinataires,
    budgetOctets: ligne.budget_octets === null ? null : Number(ligne.budget_octets), seuils: ligne.seuils })
  if (!resultat) throw new Error('PARAMETRES_MAINTENANCE_INVALIDES')
  return resultat
}

export async function lireBudgetMaintenance(pool) {
  const { rows: [ligne] } = await pool.query('SELECT budget_octets,seuils FROM app_auth.parametres_maintenance WHERE singleton')
  if (!ligne) return null
  const valides = normaliserParametresMaintenance({ revision: 0, destinataires: [],
    budgetOctets: ligne.budget_octets === null ? null : Number(ligne.budget_octets), seuils: ligne.seuils })
  return valides && { budgetOctets: valides.budgetOctets, seuils: valides.seuils }
}

export async function modifierParametresMaintenance(pool, parametres, acteur) {
  return dansTransaction(pool, async client => {
    const { rows: [ligne] } = await client.query(
      'UPDATE app_auth.parametres_maintenance SET revision=revision+1,destinataires=$2::jsonb,budget_octets=$3,seuils=$4::jsonb WHERE singleton AND revision=$1 RETURNING revision',
      [parametres.revision, JSON.stringify(parametres.destinataires), parametres.budgetOctets, JSON.stringify(parametres.seuils)])
    if (!ligne) return null
    await client.query(
      "INSERT INTO app_auth.journal_securite (operation_id,acteur_id,cible_id,action,resultat) VALUES ($1,$2,NULL,'maintenance_parametres_modifies','ok')",
      [randomUUID(), acteur])
    return { ...parametres, revision: ligne.revision }
  })
}
