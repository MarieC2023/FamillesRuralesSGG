
import React from "react";
import { NavLink } from "react-router-dom";
import '@partials/buttons.css';

const addNbspBeforePunct = (text) => {
  if (typeof text !== 'string') return text;
  return text
    .replace(/ ([!:?])/g, '\u00A0$1'); // espace insécable avant :, !, ?
};

export function ActionPrincipale({ to, children, className = '', ...props }) {
  const classes = 'bouton bouton-action ' + className;
  return to ? <NavLink to={to} className={classes} {...props}>{children}</NavLink> :
    <button type="button" className={classes} {...props}>{children}</button>;
}

const Buttons = ({ to, children, className = "" }) => {
  
  const processedChildren = typeof children === "string" ? addNbspBeforePunct(children) : children;

  return (
    <div className={`mt-4 ${className}`}>
      <NavLink to={to} className="bouton">
        {processedChildren}
      </NavLink>
    </div>
  );
};

export default Buttons;
