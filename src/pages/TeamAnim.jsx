import { useEffect, useState } from "react";
import teamData from "../data/team.json";
import TeamCard from "@partials/TeamCard";
import "./teamanim.css";

const catalogueConnecte = import.meta.env.VITE_FR_CATALOGUE_CONNECTE === true;
const equipeHistorique = catalogueConnecte ? [] : teamData;

const TeamAnim = () => {
  const dynamique = catalogueConnecte || Boolean(document.querySelector('meta[name="catalogue-public"][content="actif"]'));
  const [membres, setMembres] = useState(null);
  const [indisponible, setIndisponible] = useState(false);

  useEffect(() => {
    if (!dynamique) return;
    const controleur = new AbortController();
    async function lireEquipe() {
      const reponse = await fetch('/api/documents/equipe', {
        signal: controleur.signal, credentials: 'omit', cache: 'no-store', redirect: 'error'
      });
      if (!reponse.ok) throw new Error('Equipe indisponible');
      const resultat = await reponse.json();
      if (!Array.isArray(resultat.membres)) throw new Error('Equipe invalide');
      if (!controleur.signal.aborted) setMembres(resultat.membres);
    }
    let enCours = false;
    async function actualiser() {
      if (enCours || document.visibilityState === 'hidden') return;
      enCours = true;
      try {
        await lireEquipe();
        if (!controleur.signal.aborted) setIndisponible(false);
      } catch {
        if (!controleur.signal.aborted) setIndisponible(true);
      } finally {
        enCours = false;
      }
    }
    void actualiser();
    const intervalle = window.setInterval(actualiser, 30_000);
    window.addEventListener('pageshow', actualiser);
    document.addEventListener('visibilitychange', actualiser);
    return () => {
      controleur.abort();
      window.clearInterval(intervalle);
      window.removeEventListener('pageshow', actualiser);
      document.removeEventListener('visibilitychange', actualiser);
    };
  }, [dynamique]);

  return (
    <main className="teamanim-wrapper">
        <title>Équipe d'animation - Familles Rurales Saint-Georges-des-Gardes</title>
        <meta
          name="description"
          content="Rencontrez l’équipe d’animation qui encadre les enfants au centre, 
          en périscolaire et lors des activités. Dynamisme et bienveillance au rendez-vous&nbsp;!"
        />

      <h1>L'équipe salariée</h1>
      <p className="intro">
        Voici les personnes qui accompagnent vos enfants au quotidien&nbsp;: à la
        cantine, en périscolaire et au centre de loisirs.
      </p>
      {dynamique && !membres && <p role="status">{indisponible ?
        'La présentation de l’équipe est temporairement indisponible.' : 'Chargement de l’équipe…'}</p>}
      <div className="team-grid">
        {dynamique ? membres?.map(membre => (
          <TeamCard key={membre.id} prenom={membre.prenom} fonction={membre.fonction}
            presentation={membre.citation} photo={membre.photo} typeImage="photo" />
        )) : equipeHistorique.map(personne => (
          <TeamCard key={personne.image} {...personne} />
        ))}
      </div>
    </main>
  );
}

export default TeamAnim;
