import { writeFile } from 'node:fs/promises'

// Chaque page a une couleur et un nombre de barres distincts, sans dépendance de police.
const couleurs = ['0.7 0.1 0.1','0.1 0.5 0.2','0.1 0.3 0.8','0.7 0.35 0.05']
const fonds = couleurs.map((couleur,index) => Buffer.concat([
  Buffer.from(`${couleur} rg 0 0 96 64 re f\n1 1 1 rg\n` +
    Array.from({ length:index + 1 },(_,barre) => `${8 + barre * 20} 14 12 36 re f\n`).join('')),
  index === 0 ? Buffer.alloc(5_000_000,32) : Buffer.alloc(0)
]))
const objets = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Count 4 /Kids [3 0 R 5 0 R 7 0 R 9 0 R] >>'
]
for (const [index,flux] of fonds.entries()) {
  objets.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 96 64] /Resources << >> /Contents ${4 + 2 * index} 0 R >>`)
  objets.push(Buffer.concat([Buffer.from(`<< /Length ${flux.length} >>\nstream\n`),flux,Buffer.from('\nendstream')]))
}
const blocs = [Buffer.from('%PDF-1.4\n')]
let position = blocs[0].length
const xref = []
for (const [index,objet] of objets.entries()) {
  const bloc = Buffer.concat([Buffer.from(`${index+1} 0 obj\n`),Buffer.from(objet),Buffer.from('\nendobj\n')])
  xref.push(String(position).padStart(10,'0') + ' 00000 n \n')
  blocs.push(bloc)
  position += bloc.length
}
blocs.push(Buffer.from(`xref\n0 ${objets.length+1}\n0000000000 65535 f \n` + xref.join('') +
  `trailer\n<< /Size ${objets.length+1} /Root 1 0 R >>\nstartxref\n${position}\n%%EOF\n`))

if (process.argv.length !== 3) throw new Error('CHEMIN_FIXTURE_REQUIS')
await writeFile(process.argv[2], Buffer.concat(blocs), { flag:'wx' })
