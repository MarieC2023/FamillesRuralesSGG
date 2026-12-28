import hashlib, os, pathlib, subprocess, sys, tarfile
base=pathlib.Path('/tmp/runtime')
for nom, destination, taille, sha in [
 ('paquet-webp160-qpdf-12.4.4-notices-local.tar.gz',base/'pdf',10634300,'9f1b54b4bd64e3bb3d3013ce8fb1d43a57352d0498ed6953a39de2101eeb2ae8'),
 ('codecs-linux-x64.tar.gz',base/'codec'/'node_modules',8559926,'c017efb552e1242e1524bfe6656203da1e64101fc8ea975e3e2050b51097c9e4')]:
    source=pathlib.Path('/archives')/nom
    assert source.stat().st_size == taille and hashlib.sha256(source.read_bytes()).hexdigest() == sha
    destination.mkdir(parents=True)
    with tarfile.open(source) as archive:
        for entree in archive:
            cible=(destination/entree.name).resolve()
            if destination.resolve() not in (cible, *cible.parents):
                raise ValueError('Chemin archive refuse')
            if entree.issym():
                lien=(cible.parent/entree.linkname).resolve()
                if destination.resolve() not in lien.parents:
                    raise ValueError('Lien archive refuse')
            elif not (entree.isdir() or entree.isfile()):
                raise ValueError('Type archive refuse')
            archive.extract(entree,destination)
subprocess.run(['/usr/bin/node','/source/tests/integration/verification-mesure-pdf-bornee.mjs',str(base/'pdf'/'paquet'), *sys.argv[1:]],check=True)

if pathlib.Path('/corpus/recette-deux-pages.pdf').is_file():
    paquet=base/'pdf'/'paquet'
    environnement={
        'PATH':str(paquet/'bin'), 'LD_LIBRARY_PATH':str(paquet/'lib'),
        'FONTCONFIG_PATH':str(paquet/'etc'/'fonts'), 'LC_ALL':'C',
        'MALLOC_ARENA_MAX':'2', 'UV_THREADPOOL_SIZE':'1'
    }
    subprocess.run(['/usr/bin/python3','-I','-B','/source/scripts/documents/borner-processus-pdf.py',
                    str(os.getpid()),'node','/usr/bin/node-22','--jitless','--max-old-space-size=96','--max-semi-space-size=4',
                    '--v8-pool-size=1','/source/tests/integration/verification-corpus-pdf-borne.mjs'],
                   env=environnement,check=True)
