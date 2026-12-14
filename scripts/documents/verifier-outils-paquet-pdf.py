"""Exécute le prévol de versions du paquet Linux local."""
import os
from pathlib import Path
import subprocess
import sys

racine = Path(sys.argv[1]).resolve()
env = {"PATH": str(racine / "bin"), "LD_LIBRARY_PATH": str(racine / "lib"),
       "FONTCONFIG_PATH": str(racine / "etc/fonts"), "LC_ALL": "C"}
for nom, argument in (("qpdf", "--version"), ("pdfinfo", "-v"), ("pdftocairo", "-v"), ("cwebp", "-version")):
    programme = racine / "bin" / nom
    if not os.access(programme, os.X_OK):
        raise SystemExit("EXECUTABLE_MANQUANT " + nom)
    try:
        reponse = subprocess.run([str(programme), argument], capture_output=True, text=True, timeout=3, env=env)
    except OSError as erreur:
        raise SystemExit("EXECUTABLE_INDISPONIBLE " + nom + " " + str(erreur.errno)) from erreur
    if reponse.returncode:
        raise SystemExit("CHARGEMENT_ELF_REFUSE " + nom + " " + reponse.stderr.splitlines()[0][:180])
    print(nom, (reponse.stdout or reponse.stderr).splitlines()[0])
