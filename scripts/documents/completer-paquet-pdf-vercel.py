"""Complète une archive PDF épinglée à partir d'une image AL2023 de référence."""

import argparse
import gzip
import json
from pathlib import Path
import runpy
import subprocess
import tarfile
import tempfile


assembleur = runpy.run_path(str(Path(__file__).with_name("assembler-pdf-vercel.py")))
bibliotheques = assembleur["bibliotheques"]
digest = assembleur["digest"]
placer = assembleur["placer"]
glibc = assembleur["GLIBC"]
empreinte_source = "9f1b54b4bd64e3bb3d3013ce8fb1d43a57352d0498ed6953a39de2101eeb2ae8"
outils = ("qpdf", "pdfinfo", "pdftocairo", "cwebp")


def relever_paquet(source):
    for chemin in (source, source.resolve()):
        resultat = subprocess.run(
            ["rpm", "-qf", "--qf", "%{NAME}|%{VERSION}-%{RELEASE}|%{ARCH}", str(chemin)],
            capture_output=True, text=True, check=False,
        )
        champs = resultat.stdout.strip().split("|")
        if resultat.returncode == 0 and len(champs) == 3 and all(champs):
            return champs
    raise SystemExit("PROVENANCE_RPM_NON_ATTESTEE")


def ajouter_licences(racine, paquet):
    fichiers = subprocess.check_output(["rpm", "-q", "--licensefiles", paquet], text=True)
    for ligne in fichiers.splitlines():
        notice = Path(ligne)
        if notice.is_absolute() and ".." not in notice.parts and notice.is_file():
            cible = racine / "notices" / "rpm" / notice.relative_to("/")
            cible.parent.mkdir(parents=True, exist_ok=True)
            placer(notice, cible)


def completer(racine):
    lib = racine / "lib"
    paquets = {}
    liens = {}
    for nom in outils:
        for soname, source in bibliotheques(racine / "bin" / nom, lib):
            if glibc.fullmatch(soname) or source.resolve().is_relative_to(lib):
                continue
            if Path(soname).name != soname or not source.is_file():
                raise SystemExit("BIBLIOTHEQUE_REFUSEE")
            placer(source, lib / soname)
            paquet, version, arch = relever_paquet(source)
            if paquet not in paquets:
                ajouter_licences(racine, paquet)
                paquets[paquet] = {"version": version, "architecture": arch}
            liens[soname] = paquet
    for nom in outils:
        for soname, source in bibliotheques(racine / "bin" / nom, lib):
            if not glibc.fullmatch(soname) and not source.resolve().is_relative_to(lib):
                raise SystemExit("FERMETURE_ELF_INCOMPLETE")
    return liens, paquets


def normaliser(entree):
    entree.uid = entree.gid = entree.mtime = 0
    entree.uname = entree.gname = ""
    return entree


def ecrire_json(chemin, donnees):
    chemin.write_text(json.dumps(donnees, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def produire(source, sortie):
    if digest(source) != empreinte_source:
        raise SystemExit("ARCHIVE_SOURCE_NON_ATTESTEE")
    with tempfile.TemporaryDirectory(prefix="peri-paquet-elf-") as temporaire:
        dossier = Path(temporaire)
        with tarfile.open(source, "r:gz") as archive:
            archive.extractall(dossier)
        racine = dossier / "paquet"
        liens, paquets = completer(racine)
        manifeste = []
        for chemin in sorted(racine.rglob("*")):
            relatif = chemin.relative_to(racine).as_posix()
            if chemin.is_symlink():
                manifeste.append({"chemin": relatif, "lien": chemin.readlink().as_posix()})
            elif chemin.is_file():
                manifeste.append({"chemin": relatif, "octets": chemin.stat().st_size, "sha256": digest(chemin)})
        ecrire_json(dossier / "manifeste.json", manifeste)
        provenance = dossier / "provenance.json"
        ecrire_json(provenance, {
            **json.loads(provenance.read_text(encoding="utf-8")),
            "archive_source_sha256": empreinte_source,
            "bibliotheques_ajoutees": liens,
            "rpm_bibliotheques": paquets,
        })
        with sortie.open("xb") as fichier, gzip.GzipFile(filename="", fileobj=fichier, mode="wb", mtime=0) as compresse:
            with tarfile.open(fileobj=compresse, mode="w") as archive:
                for nom in ("paquet", "manifeste.json", "provenance.json"):
                    archive.add(dossier / nom, arcname=nom, filter=normaliser)
        print(json.dumps({
            "archive": sortie.name, "archive_sha256": digest(sortie),
            "octets_archive": sortie.stat().st_size, "manifeste_sha256": digest(dossier / "manifeste.json"),
            "octets_paquet": sum(entree.get("octets", 0) for entree in manifeste),
            "bibliotheques_ajoutees": len(liens), "rpm_documentes": len(paquets),
        }))


if __name__ == "__main__":
    analyseur = argparse.ArgumentParser(description=__doc__)
    analyseur.add_argument("source", type=Path)
    analyseur.add_argument("sortie", type=Path)
    arguments = analyseur.parse_args()
    produire(arguments.source, arguments.sortie)
