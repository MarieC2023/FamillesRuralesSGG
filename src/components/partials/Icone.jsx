const dessins = {
  tableau: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  repas: 'M4 3v6a3 3 0 0 0 6 0V3 M7 3v18 M17 3c-3 3-3 7 0 9h3V3z M20 12v9',
  loisirs: 'M12 2l2.8 6.7L22 9.3l-5.5 4.7 1.7 7-6.2-3.8L5.8 21l1.7-7L2 9.3l7.2-.6z',
  fichier: 'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8m-8 4h8',
  corbeille: 'M3 6h18 M8 6V3h8v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7',
  compte: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21a8 8 0 0 1 16 0',
  accueil: 'M3 11l9-8 9 8 M5 10v11h14V10 M10 21v-6h4v6',
  sortie: 'M12 3H4v18h8 M10 12h11m-4-4 4 4-4 4',
  cloche: 'M18 8a6 6 0 0 0-12 0c0 6-2 8-2 8h16s-2-2-2-8 M10 20h4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  check: 'M4 12l5 5L20 6',
  calendrier: 'M4 6h16v15H4z M8 3v6m8-6v6 M4 11h16',
  horloge: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0z M12 6v6l4 2',
  plus: 'M12 5v14M5 12h14',
  fleche: 'M4 12h15m-5-5 5 5-5 5',
  crayon: 'M4 20l4-.8 11-11-3.2-3.2-11 11z M14.5 6.5l3 3',
  ordre: 'M8 20V4m-4 4 4-4 4 4M16 4v16m-4-4 4 4 4-4',
  monter: 'M12 20V4M6 10l6-6 6 6',
  descendre: 'M12 4v16m-6-6 6 6 6-6',
  oeilBarre: 'M3 3l18 18 M10 6a13 13 0 0 1 2-.15c6 0 10 6.15 10 6.15a19 19 0 0 1-3 3 M16 17.5a11 11 0 0 1-4 .5c-6 0-10-6-10-6a18 18 0 0 1 4-4 M10 10a2.8 2.8 0 0 0 4 4',
  oeil: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0z'
}

export default function Icone({ nom, taille = 20 }) {
  return <svg aria-hidden="true" width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={dessins[nom]} /></svg>
}
