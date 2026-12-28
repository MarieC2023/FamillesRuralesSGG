"""Prouve la fin du seul worker synthétique après arrêt brutal de son parent."""
import ctypes
import os
import re
import select
import signal
import subprocess
import sys
import time

LIBC = ctypes.CDLL(None, use_errno=True)
PR_SET_PDEATHSIG = 1
PR_SET_CHILD_SUBREAPER = 36


def attendre(pid, secondes):
    fin = time.monotonic() + secondes
    while time.monotonic() < fin:
        termine, etat = os.waitpid(pid, os.WNOHANG)
        if termine == pid:
            return etat
        time.sleep(0.01)
    raise RuntimeError("FIN_NON_ATTESTEE")


def parent_worker(superviseur, sortie, node, lanceur, worker):
    if os.getppid() != superviseur or LIBC.prctl(PR_SET_PDEATHSIG, signal.SIGKILL, 0, 0, 0):
        os._exit(125)
    if os.getppid() != superviseur:
        os._exit(125)
    enfant = subprocess.Popen(
        [sys.executable, "-I", "-B", lanceur, str(os.getpid()), "node", node,
         "--jitless", "--max-old-space-size=96", "--max-semi-space-size=4",
         "--v8-pool-size=1", worker],
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
    )
    if enfant.stdout.readline(32) != b"WORKER_BORNE\n":
        os._exit(125)
    os.write(sortie, str(enfant.pid).encode("ascii") + b"\n")
    enfant.wait()
    os._exit(125)


def sonder(node, lanceur, worker):
    if LIBC.prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0):
        raise RuntimeError("SUPERVISION_INDISPONIBLE")
    lecture, sortie = os.pipe()
    superviseur = os.getpid()
    parent = os.fork()
    if parent == 0:
        os.close(lecture)
        try:
            parent_worker(superviseur, sortie, node, lanceur, worker)
        except (OSError, RuntimeError):
            os._exit(125)

    os.close(sortie)
    parent_recolte = False
    try:
        if not select.select([lecture], [], [], 3)[0]:
            raise RuntimeError("DEMARRAGE_NON_ATTESTE")
        valeur = os.read(lecture, 32)
        if not re.fullmatch(rb"[1-9][0-9]{0,9}\n", valeur):
            raise RuntimeError("WORKER_NON_ATTESTE")
        enfant = int(valeur)
        if enfant <= 1 or enfant in (superviseur, parent):
            raise RuntimeError("WORKER_NON_ATTESTE")
        os.kill(parent, signal.SIGKILL)
        etat = attendre(parent, 1)
        parent_recolte = True
        if not os.WIFSIGNALED(etat) or os.WTERMSIG(etat) != signal.SIGKILL:
            raise RuntimeError("ARRET_PARENT_NON_ATTESTE")
        # Le subreaper a adopté le worker, sa fin doit être observable sans
        # lui envoyer de signal. Un délai ou la disparition du suivi échoue.
        etat = attendre(enfant, 1)
        if not os.WIFSIGNALED(etat) or os.WTERMSIG(etat) != signal.SIGKILL:
            raise RuntimeError("ARRET_WORKER_NON_ATTESTE")
    finally:
        os.close(lecture)
        if not parent_recolte:
            try:
                if os.waitpid(parent, os.WNOHANG)[0] == 0:
                    os.kill(parent, signal.SIGKILL)
                    attendre(parent, 1)
            except (OSError, RuntimeError):
                pass


if __name__ == "__main__":
    try:
        sonder(*sys.argv[1:])
    except (OSError, TypeError, RuntimeError):
        sys.exit(125)
    print("LIMITES_ET_FIN_ATTESTEES")
