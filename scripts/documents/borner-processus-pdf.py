"""Lanceur interne Linux. Applique et relit les limites avant exec."""

import ctypes
import os
import resource
import shutil
import signal
import sys

MIO = 1024 * 1024
PROFILS = {
    "node": (1024 * MIO, 30, 32 * MIO, 128),
    "outil": (320 * MIO, 24, 32 * MIO, 64),
    "docx": (128 * MIO, 4, 1024 * 1024, 32),
}
OUTILS = {"qpdf", "pdfinfo", "pdftocairo", "cwebp"}


def attacher_au_parent(parent):
    if parent <= 1 or os.getppid() != parent:
        raise RuntimeError("PROCESSUS_PARENT_ABSENT")
    # PR_SET_PDEATHSIG est applique avant exec, avec verification de la course.
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.prctl(1, signal.SIGKILL, 0, 0, 0) != 0 or os.getppid() != parent:
        raise RuntimeError("PROCESSUS_PARENT_ABSENT")


def executer(parent, profil, programme, arguments):
    attacher_au_parent(parent)
    if profil == "node":
        if not os.path.isabs(programme) or os.path.basename(programme) not in {"node", "node-22"}:
            raise ValueError("PROGRAMME_REFUSE")
        chemin = programme
    elif profil == "docx":
        if programme != "/usr/bin/python3":
            raise ValueError("PROGRAMME_REFUSE")
        chemin = programme
    else:
        if programme not in OUTILS:
            raise ValueError("PROGRAMME_REFUSE")
        chemin = shutil.which(programme)
        if not chemin or not os.path.isabs(chemin):
            raise ValueError("PROGRAMME_REFUSE")

    limites = (resource.RLIMIT_AS, resource.RLIMIT_CPU, resource.RLIMIT_FSIZE,
               resource.RLIMIT_NOFILE, resource.RLIMIT_CORE)
    for limite, plafond in zip(limites, (*PROFILS[profil], 0)):
        existantes = [n for n in resource.getrlimit(limite) if n != resource.RLIM_INFINITY]
        valeur = min([plafond, *existantes])
        resource.setrlimit(limite, (valeur, valeur))
        if resource.getrlimit(limite) != (valeur, valeur):
            raise RuntimeError("PLAFOND_NON_ATTESTE")
    os.execv(chemin, [chemin, *arguments])


if __name__ == "__main__":
    try:
        parent, profil, programme, *arguments = sys.argv[1:]
        executer(int(parent), profil, programme, arguments)
    except (OSError, ValueError, KeyError, RuntimeError):
        sys.stderr.write("LIMITES_PROCESSUS_PDF_INDISPONIBLES\n")
        sys.exit(125)
