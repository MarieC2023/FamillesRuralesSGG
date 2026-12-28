"""Banc noyau hors réseau. Utiliser uniquement dans un conteneur jetable."""

import json
import os
import pathlib
import resource
import signal
import subprocess
import sys
import tempfile

PY = sys.executable
MIO = 1024 * 1024


def essai(script, *arguments, maximum=6):
    return subprocess.run([PY, "-I", "-B", "-c", script, *arguments],
                          timeout=maximum, capture_output=True, check=False)


def verifier():
    heredite = essai("""
import json, os, resource, sys
resource.setrlimit(resource.RLIMIT_AS, (128*1024**2, 128*1024**2))
pid = os.fork()
if pid == 0:
  os.execv(sys.executable, [sys.executable, '-c', 'import json,resource; print(json.dumps(resource.getrlimit(resource.RLIMIT_AS)))'])
assert os.waitpid(pid, 0)[1] == 0
""")
    assert heredite.returncode == 0 and json.loads(heredite.stdout) == [128*MIO]*2
    memoire = essai("""
import mmap, resource
resource.setrlimit(resource.RLIMIT_AS, (128*1024**2, 128*1024**2))
try: mmap.mmap(-1, 256*1024**2)
except (OSError, MemoryError): raise SystemExit(75)
raise SystemExit(1)
""")
    assert memoire.returncode == 75
    cpu = essai("""
import resource
resource.setrlimit(resource.RLIMIT_CPU, (1, 1))
while True: pass
""")
    assert cpu.returncode == -signal.SIGKILL
    with tempfile.TemporaryDirectory() as dossier:
        chemin = pathlib.Path(dossier) / "sortie"
        fichier = essai("""
import errno, os, resource, signal, sys
signal.signal(signal.SIGXFSZ, signal.SIG_IGN)
resource.setrlimit(resource.RLIMIT_FSIZE, (65536, 65536))
with open(sys.argv[1], 'wb', buffering=0) as f:
  assert f.write(b'A'*131072) == 65536
  try: f.write(b'B')
  except OSError as e: assert e.errno == errno.EFBIG
  else: raise AssertionError('fichier non borne')
""", str(chemin))
        assert fichier.returncode == 0 and chemin.stat().st_size == 65536
    assert not chemin.exists()
    parent = subprocess.Popen([PY, "-I", "-B", "-c", """
import os, time
pid=os.fork()
if pid == 0:
    while True: time.sleep(1)
print(pid, flush=True)
while True: time.sleep(1)
"""], stdout=subprocess.PIPE, start_new_session=True)
    try:
        # Le descendant conserve stdout ouvert : communicate ne doit pas revenir avant l’arrêt.
        parent.communicate(timeout=0.25)
        raise AssertionError("groupe non bloque")
    except subprocess.TimeoutExpired as e:
        assert int(e.stdout.strip()) > 0
        os.killpg(parent.pid, signal.SIGKILL)
        parent.communicate(timeout=3)
        assert parent.returncode == -signal.SIGKILL
    finally:
        if parent.poll() is None:
            os.killpg(parent.pid, signal.SIGKILL)
            parent.wait(timeout=3)
    arret_parent = essai("""
import os, subprocess, sys
worker = subprocess.Popen([sys.executable, '-I', '-B',
    '/source/scripts/documents/borner-processus-pdf.py', str(os.getpid()), 'node',
    '/usr/bin/node-22', '--jitless', '--max-old-space-size=96', '--v8-pool-size=1',
    '-e', 'console.log(process.pid); setInterval(()=>{},1000)'], stdout=subprocess.PIPE)
print(worker.stdout.readline().decode().strip(), flush=True)
os._exit(0)
""")
    assert arret_parent.returncode == 0
    pid_worker = int(arret_parent.stdout.strip())
    for _ in range(50):
        etat = pathlib.Path(f"/proc/{pid_worker}/stat")
        try:
            if etat.read_text().split(") ", 1)[1][0] == "Z":
                break
        except FileNotFoundError:
            break
        import time
        time.sleep(0.02)
    else:
        raise AssertionError("worker actif apres disparition du parent")
    print("NOYAU_OK mort-parent heredite memoire cpu fichier delai descendants nettoyage")


if __name__ == "__main__":
    verifier()
