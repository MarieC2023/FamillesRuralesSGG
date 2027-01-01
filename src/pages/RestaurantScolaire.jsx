import React from 'react';
import { NavLink } from 'react-router-dom';

import './resto.css';

import Buttons from '@partials/Buttons';
import BlocImageTexte from '@partials/BlocImageTexte';
import CardDocument from "@partials/CardDocument";
import { usePublicationsAdministratives } from '@partials/usePublicationsAdministratives';
import { liensAdministratifsPublies } from '../../shared/emplacements-administratifs.js';
import VisuelCatalogue from '@partials/VisuelCatalogue';
import ProjectionsCatalogue from '@partials/ProjectionsCatalogue';

import extCantine from '@/assets/cantine.webp';
import intCantine from '@/assets/cantine2.webp';
import menu from '@/assets/menu/menu.webp';
import allergenes from '@/assets/menu/allergenes.webp';
//import allergenes2 from '@/assets/menu/allergenes2.webp';

const RestaurantScolaire = () => {
    const publicationsAdministratives = usePublicationsAdministratives();
    return (
        <div className="wrapper resto-page">
                <title>Restauration scolaire - Familles Rurales Saint-Georges-des-Gardes</title>
                <meta
                    name="description"
                    content="Tout savoir sur le service de restauration scolaire&nbsp;: 
                    menus, inscription, fonctionnement, équilibre alimentaire et sensibilisation."
                />

            <h1 className="text-center mb-5">
                Restaurant scolaire
            </h1>

            <section>
                <BlocImageTexte
                    imageSrc={extCantine}
                    imageAlt="Photos du restaurant scolaire"
                >
                    <p>
                        Les petits et grands écoliers sont accueillis avec chaleur par Audrey, Maryline, Sarah, Jessica, Laurence,
                        et toute une équipe de bénévoles dynamiques.
                    </p>
                    <p>
                        Sandra, notre cuisinière, prépare chaque jour des repas équilibrés et savoureux.
                    </p>

                    <h2>Appel aux bénévoles</h2>
                    <p>
                        Vous avez envie de donner un coup de main pour le service, rencontrer les enfants et participer à la vie de l’école&nbsp;?<br />
                        Nous serons ravis de vous accueillir parmi nous&nbsp;!
                    </p>
                </BlocImageTexte>

                <div className="text-center">
                    <Buttons to="/Contact">Nous contacter</Buttons>
                </div>
            </section>

            {/* Visuels planning activités */}
            <section className="plannings mt-5">
                <h2>Menus et allergènes</h2>
                <div className="plannings-container d-flex justify-content-center flex-wrap">
                    <VisuelCatalogue
                        categorie="restauration.menus"
                        images={[menu]}
                    />
                    <VisuelCatalogue
                        categorie="restauration.allergenes"
                        images={[allergenes]}
                    />
                    <ProjectionsCatalogue categorie="restauration.fermetures" titre="Fermetures de la restauration" presentation="visuels" />
                </div>
            </section>

            {/* <section className="plannings mt-5">
                <h2>Menus et allergènes</h2>
                <div className="plannings-container d-flex justify-content-center flex-wrap">
                    <PlanningCarrousel
                        titre="Bonnes vacances"
                        images={[menu]}
                    />
                </div>
            </section> */}


            {/* Documents d’inscription */}
            <section className="documents-section mt-5">
                <h2>Documents pour inscriptions</h2>

                <div className="documents d-flex flex-column flex-md-row justify-content-between gap-4 align-items-start">
                    <CardDocument
                        emoji="🍽️"
                        titre="Restaurant scolaire"
                        description="Téléchargez les documents nécessaires à l’inscription&nbsp;:"
                        fichiers={liensAdministratifsPublies([
                            {
                                href: "/docs/FormulaireAdhesionFamillesRurales.pdf",
                                label: "Formulaire d'adhésion à l'association Familles Rurales",
                            },
                            {
                                href: "/docs/BulletinInscriptionCantine.pdf",
                                label: "Bulletin d’inscription cantine",
                            },
                            {
                                href: "/docs/ReglementInterieur.pdf",
                                label: "Règlement intérieur",
                            },
                            {
                                href: "/docs/RegleDeVie.pdf",
                                label: "Règles de vie",
                            },
                            {
                                href: "/docs/DroitALimage.pdf",
                                label: "Droit à l'image",
                            },
                        ], publicationsAdministratives)}
                    />

                    <img
                        src={intCantine}
                        alt="Salle intérieure du restaurant scolaire"
                        className="img-fluid rounded resto-img-doc"
                    />
                </div>
            </section>
        </div>
    );
};

export default RestaurantScolaire;
