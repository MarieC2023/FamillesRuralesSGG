import { VisuelsPublications } from '@/components/partials/ProjectionsCatalogue'

export default function ApercuFichierDocument({ apercu, titre = apercu.title }) {
  return <VisuelsPublications modeAdministration titre={titre} publications={[{ ...apercu, id: apercu.documentId }]} />
}
