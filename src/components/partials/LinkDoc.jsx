import React from "react";
import { parametresApercu } from './parametresApercu.js';
import "./links.css";

const LinkDoc = ({ href, label }) => {
  // Remplace espace + deux-points par espace insécable + deux-points dans le label
  const labelWithNbsp = label.replace(/ :/g, "\u00A0:");

  const apercu = parametresApercu();
  const lien = apercu && href.startsWith('/docs/') ? '/api/admin/apercu-alias?' +
    new URLSearchParams({ date:apercu.date, fichier:href.slice('/docs/'.length) }) : href;

  return (
    <a href={lien} className="lien-telechargement" download>
      {labelWithNbsp}
    </a>
  );
};

export default LinkDoc;
