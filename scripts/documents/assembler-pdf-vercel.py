"""Assemble un banc PDF synthétique sur l'image AL2023 locale. Sortie hors dépôt."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import tarfile
import zipfile

QPDF_SHA = "97a6a97d983827e9e89694b02936c41bd832af0646a7dd0058825cb4f6da4f04"
WEBP_SHA = "1c5ffab71efecefa0e3c23516c3a3a1dccb45cc310ae1095c6f14ae268e38067"
NOTICES_WEBP = {
    'COPYING': '5aec868f669e384a22372a4e8a1a6cd7d44c64cd451f960ca69cc170d1e13acf',
    'PATENTS': 'cc3273e0694ea5896145e0677699b53471b03ea43021ddc50e7923fbb9f5023c',
}
FIXTURES = ("annexe-synthetique.pdf", "pages-distinctes.pdf", "programme-synthetique-152.pdf")
GLIBC = re.compile(r"(?:ld-linux-x86-64|lib(?:c|m|pthread|dl|rt|resolv|util))\.so\.\d+$")


def digest(path):
    resultat = hashlib.sha256()
    with path.open("rb") as stream:
        for bloc in iter(lambda: stream.read(1024 * 1024), b""):
            resultat.update(bloc)
    return resultat.hexdigest()


def placer(source, cible):
    if not cible.exists():
        shutil.copy2(source, cible)
    elif digest(source) != digest(cible):
        raise SystemExit("BIBLIOTHEQUE_HOMONYME")


def bibliotheques(programme, lib):
    resultat = subprocess.run(["/usr/bin/ldd", str(programme)], text=True,
                              capture_output=True, env={"LD_LIBRARY_PATH": str(lib)}, check=False)
    if "not found" in resultat.stdout:
        raise SystemExit("BIBLIOTHEQUE_MANQUANTE")
    if resultat.returncode and not any(libelle in resultat.stderr + resultat.stdout
                                      for libelle in ("not a dynamic executable", "statically linked")):
        raise SystemExit("DEPENDANCES_ELF_NON_VERIFIEES")
    for ligne in resultat.stdout.splitlines():
        champs = ligne.split()
        if len(champs) >= 3 and champs[1] == "=>" and champs[2].startswith("/"):
            yield champs[0], Path(champs[2])


def assembler(outils, fixtures, dossier, sortie, structure_seulement=False, webp_archive=None, notices_webp=None):
    racine = dossier / "paquet"
    for nom in ("bin", "lib", "fixtures", "notices", "etc/fonts", "share/fonts"):
        (racine / nom).mkdir(parents=True, exist_ok=False)
    qpdf = outils / "qpdf-12.4.4-bin-linux-x86_64.zip"
    webp = webp_archive or outils / "libwebp-1.6.0-linux-x86-64.tar.gz"
    if digest(qpdf) != QPDF_SHA:
        raise SystemExit("EMPREINTE_QPDF_REFUSEE")
    with zipfile.ZipFile(qpdf) as archive:
        for entree in archive.infolist():
            chemin = Path(entree.filename)
            if chemin != Path("bin/qpdf") and not (
                chemin.parent == Path("lib") and re.fullmatch(r"lib[\w.+-]+\.so(?:\.\d+)+", chemin.name)
            ):
                continue
            cible = racine / chemin
            octets = archive.read(entree)
            if stat.S_ISLNK(entree.external_attr >> 16):
                if chemin != Path("lib/libqpdf.so.30") or octets != b"libqpdf.so.30.4.4":
                    raise SystemExit("LIEN_ARCHIVE_REFUSE")
                cible.symlink_to(octets.decode("ascii"))
            else:
                cible.write_bytes(octets)
                cible.chmod(0o755)
    sources_rpm = {Path("/usr/bin/pdfinfo"), Path("/usr/bin/pdftocairo")}
    if structure_seulement:
        sources_rpm.add(Path("/usr/bin/cwebp"))
    try:
        if not structure_seulement:
            if digest(webp) != WEBP_SHA:
                raise SystemExit("EMPREINTE_WEBP_REFUSEE")
            ajouter_webp(webp, racine)
            if not notices_webp:
                raise SystemExit('NOTICES_WEBP_REQUISES')
            for nom, empreinte in NOTICES_WEBP.items():
                if digest(notices_webp / nom) != empreinte:
                    raise SystemExit('EMPREINTE_NOTICE_WEBP_REFUSEE')
                placer(notices_webp / nom, racine / ('notices/libwebp-1.6.0-' + nom))
    except (OSError, EOFError, tarfile.TarError, KeyError) as erreur:
        raise SystemExit("ARCHIVE_WEBP_INCOMPLETE") from erreur
    preparer_paquet(racine, dossier, sortie, sources_rpm, fixtures, qpdf, webp, structure_seulement)


def ajouter_webp(webp, racine):
    with tarfile.open(webp, "r:gz") as archive:
        prefixe = "libwebp-1.6.0-linux-x86-64/"
        entree = archive.getmember(prefixe + "bin/cwebp")
        if not entree.isfile():
            raise SystemExit("WEBP_ARCHIVE_REFUSEE")
        (racine / "bin/cwebp").write_bytes(archive.extractfile(entree).read())
        (racine / "bin/cwebp").chmod(0o755)
        for nom in ("COPYING", "PATENTS", "LICENSE"):
            try:
                notice = archive.getmember(prefixe + nom)
            except KeyError:
                continue
            if notice.isfile():
                (racine / ("notices/libwebp-1.6.0-" + nom)).write_bytes(archive.extractfile(notice).read())
def preparer_paquet(racine, dossier, sortie, sources_rpm, fixtures, qpdf, webp, structure_seulement):
    for programme in sources_rpm.copy():
        placer(programme, racine / "bin" / programme.name)
    for programme in sorted((racine / "bin").iterdir()):
        for soname, source in bibliotheques(programme, racine / "lib"):
            if not GLIBC.fullmatch(soname) and source.parent != racine / "lib":
                placer(source, racine / "lib" / soname)
                sources_rpm.add(source)
    poppler = Path("/usr/share/poppler")
    if poppler.is_dir():
        shutil.copytree(poppler, racine / "share/poppler")
    police = next(Path("/usr/share/fonts").glob("**/DejaVuSans.ttf"), None)
    if police:
        placer(police, racine / "share/fonts" / police.name)
        sources_rpm.add(police)
    (racine / "etc/fonts/fonts.conf").write_text(
        '<?xml version="1.0"?><fontconfig><dir prefix="relative">../../share/fonts</dir>'
        '<cachedir>/tmp/fr-pdf-fonts</cachedir></fontconfig>', encoding="utf-8"
    )
    licences_collectees = set()
    for source in sorted(sources_rpm):
        paquet = subprocess.run(["rpm", "-qf", "--qf", "%{NAME}", str(source)], capture_output=True, text=True)
        if paquet.returncode or paquet.stdout in licences_collectees:
            continue
        licences_collectees.add(paquet.stdout)
        notices = subprocess.check_output(["rpm", "-q", "--licensefiles", paquet.stdout], text=True)
        for ligne in notices.splitlines():
            notice = Path(ligne)
            if notice.is_file():
                cible = racine / "notices/rpm" / notice.relative_to("/")
                cible.parent.mkdir(parents=True, exist_ok=True)
                placer(notice, cible)
    for nom in FIXTURES:
        placer(fixtures / nom, racine / "fixtures" / nom)
    manifeste = []
    for chemin in sorted(racine.rglob("*")):
        relatif = chemin.relative_to(racine).as_posix()
        if chemin.is_symlink():
            manifeste.append({"chemin": relatif, "lien": os.readlink(chemin)})
        elif chemin.is_file():
            manifeste.append({"chemin": relatif, "octets": chemin.stat().st_size, "sha256": digest(chemin)})
    (dossier / "manifeste.json").write_text(json.dumps(manifeste, indent=2) + "\n", encoding="utf-8")
    (dossier / "provenance.json").write_text(json.dumps({
        "qpdf": digest(qpdf), "webp": digest(webp),
        "rpm": sorted(licences_collectees), "publication_autorisee": False,
        "structure_seulement": structure_seulement
    }, indent=2) + "\n", encoding="utf-8")
    if sortie.exists():
        raise SystemExit("SORTIE_DEJA_PRESENTE")
    with tarfile.open(sortie, "x:gz") as archive:
        for nom in ("paquet", "manifeste.json", "provenance.json"):
            archive.add(dossier / nom, arcname=nom)
    print("PAQUET_LOCAL", len(manifeste), sum(entree.get("octets", 0) for entree in manifeste))


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    for nom in ('outils', 'fixtures', 'dossier', 'sortie'):
        cli.add_argument(nom, type=Path)
    cli.add_argument('--structure-seulement', action='store_true')
    cli.add_argument('--webp-archive', type=Path)
    cli.add_argument('--notices-webp', type=Path)
    assembler(**vars(cli.parse_args()))
