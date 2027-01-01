"""Inspection locale d'un profil DOCX simple. Aucun fichier de l'archive n'est extrait."""
import io
import posixpath
import re
import struct
import sys
import zipfile
import zlib
from xml.etree import ElementTree

MIME_WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'
TYPES = '{http://schemas.openxmlformats.org/package/2006/content-types}'
RELS = '{http://schemas.openxmlformats.org/package/2006/relationships}'
WORD = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
OFFICE_DOCUMENT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument'
TAILLE_ARCHIVE = 4_000_000
TAILLE_XML = 1_000_000
TAILLE_CUMULEE = 8_000_000
ENTREES_MAX = 128
RATIO_MAX = 100
IMAGE_REL = OFFICE_DOCUMENT.rsplit('/', 1)[0] + '/image'
MEDIA_PNG = re.compile(r'word/media/[A-Za-z0-9_-]+[.]png')
PIXELS_MEDIA_MAX = 1_000_000
CHUNKS_PNG_MAX = 256

class Refus(Exception):
    pass

def exiger(condition, code):
    if not condition:
        raise Refus(code)

def verifier_png(octets, pixels_restants):
    code = 'DOCX_IMAGE_INVALIDE'
    exiger(octets.startswith(b'\x89PNG\r\n\x1a\n'), code)
    position = 8
    vus = set()
    donnees = bytearray()
    tailles = {b'sRGB': 1, b'gAMA': 4, b'pHYs': 9}
    for index in range(CHUNKS_PNG_MAX):
        exiger(position + 12 <= len(octets), code)
        taille, type_chunk = struct.unpack_from('>I4s', octets, position)
        fin = position + 8 + taille
        exiger(fin + 4 <= len(octets), code)
        valeur = octets[position + 8:fin]
        crc, = struct.unpack_from('>I', octets, fin)
        exiger(zlib.crc32(type_chunk + valeur) == crc, code)
        position = fin + 4
        if index == 0:
            exiger(type_chunk == b'IHDR' and taille == 13, code)
            largeur, hauteur, profondeur, couleur, compression, filtre, entrelacement = struct.unpack('>IIBBBBB', valeur)
            exiger(largeur > 0 and hauteur > 0 and profondeur == 8 and couleur in (2, 6)
                   and compression == filtre == entrelacement == 0, code)
            pixels = largeur * hauteur
            exiger(pixels <= pixels_restants, 'DOCX_BUDGET')
            ligne = 1 + largeur * (3 if couleur == 2 else 4)
        elif type_chunk == b'IDAT':
            donnees.extend(valeur)
        elif type_chunk == b'IEND':
            exiger(taille == 0 and position == len(octets) and donnees, code)
            decodeur = zlib.decompressobj()
            try:
                resultat = decodeur.decompress(donnees, ligne * hauteur + 1)
            except zlib.error as erreur:
                raise Refus(code) from erreur
            exiger(decodeur.eof and not decodeur.unused_data and not decodeur.unconsumed_tail
                   and len(resultat) == ligne * hauteur
                   and all(resultat[i] <= 4 for i in range(0, len(resultat), ligne)), code)
            return pixels
        else:
            exiger(type_chunk in tailles and tailles[type_chunk] == taille
                   and type_chunk not in vus and b'IDAT' not in vus, code)
        vus.add(type_chunk)
    raise Refus(code)

def verifier_rels(nom, document, noms, images):
    exiger(document.tag == RELS + 'Relationships', 'DOCX_RELATION_INVALIDE')
    base = '' if nom == '_rels/.rels' else nom.rsplit('_rels/', 1)[0]
    normalisees = []
    for element in document:
        cible = element.get('Target', '')
        nature = element.get('Type', '')
        exiger(element.tag == RELS + 'Relationship' and
               element.get('TargetMode', 'Internal') == 'Internal' and
               not nature.casefold().endswith(('/externallink', '/oleobject', '/package', '/afchunk', '/control')),
               'DOCX_RELATION_INTERDITE')
        exiger(cible and not any(car in cible for car in ('\\', '%', ':', '?', '#')) and
               not cible.startswith('//'), 'DOCX_RELATION_INTERDITE')
        chemin = posixpath.normpath(cible.lstrip('/') if cible.startswith('/') else posixpath.join(base, cible))
        exiger(chemin in noms, 'DOCX_RELATION_INVALIDE')
        exiger((nature == IMAGE_REL) == (MEDIA_PNG.fullmatch(chemin) is not None), 'DOCX_RELATION_INVALIDE')
        if nature == IMAGE_REL:
            images.add(chemin)
        normalisees.append((nature, chemin))
    if nom == '_rels/.rels':
        exiger(normalisees.count((OFFICE_DOCUMENT, 'word/document.xml')) == 1, 'DOCX_RELATION_INVALIDE')

def verifier(octets):
    exiger(len(octets) <= TAILLE_ARCHIVE, 'DOCX_BUDGET')
    fin = octets.rfind(b'PK\x05\x06')
    exiger(fin >= 0 and len(octets) - fin == 22, 'DOCX_CONTENEUR_INVALIDE')
    _, disque, central, entrees, total, taille, position, commentaire = struct.unpack_from('<4s4H2IH', octets, fin)
    exiger(disque == central == commentaire == 0 and 0 < entrees == total <= ENTREES_MAX and
           position + taille == fin and octets.startswith(b'PK\x03\x04'), 'DOCX_CONTENEUR_INVALIDE')
    with zipfile.ZipFile(io.BytesIO(octets)) as archive:
        infos = archive.infolist()
        exiger(len(infos) == entrees and sum(x.file_size for x in infos) <= TAILLE_CUMULEE, 'DOCX_BUDGET')
        noms = {x.filename for x in infos}
        exiger(len({nom.casefold() for nom in noms}) == entrees and
               {'[Content_Types].xml', 'word/document.xml', '_rels/.rels'} <= noms, 'DOCX_CONTENEUR_INVALIDE')
        images = {nom for nom in noms if MEDIA_PNG.fullmatch(nom)}
        noms_images = {nom.casefold() for nom in images}
        images_liees = set()
        pixels_restants = PIXELS_MEDIA_MAX
        for entree in infos:
            nom = entree.filename
            exiger(nom == entree.orig_filename and not nom.startswith('/') and
                   all(partie not in ('', '.', '..') for partie in nom.split('/')) and
                   not any(car in nom for car in ('\\', ':', '%', '?', '#')), 'DOCX_CONTENEUR_INVALIDE')
            exiger((nom in images or (nom.endswith(('.xml', '.rels')) and not nom.casefold().startswith('word/media/')
                   and any(nom.startswith(prefixe) for prefixe in ('[Content_Types].xml', '_rels/', 'word/', 'docProps/')))) and
                   not any(p in nom.casefold() for p in ('vbaproject', '/embeddings/', '/activex/')),
                   'DOCX_PROFIL_REFUSE')
            exiger(not entree.flag_bits & 1 and entree.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED),
                   'DOCX_CONTENEUR_INVALIDE')
            exiger(0 < entree.file_size <= TAILLE_XML and entree.file_size <= RATIO_MAX * max(1, entree.compress_size),
                   'DOCX_BUDGET')
            with archive.open(entree) as flux:
                texte = flux.read(TAILLE_XML + 1)
            exiger(len(texte) == entree.file_size, 'DOCX_CONTENEUR_INVALIDE')
            if nom in images:
                pixels_restants -= verifier_png(texte, pixels_restants)
                continue
            xml = texte.decode('utf-8-sig')
            exiger('<!DOCTYPE' not in xml.upper() and '<!ENTITY' not in xml.upper(), 'DOCX_XML_INTERDIT')
            document = ElementTree.fromstring(xml)
            if nom.endswith('.rels'):
                verifier_rels(nom, document, noms, images_liees)
            if nom == '[Content_Types].xml':
                exiger(document.tag == TYPES + 'Types' and
                       sum(e.get('PartName') == '/word/document.xml' and e.get('ContentType') == MIME_WORD
                           for e in document) == 1 and
                       all('macroenabled' not in e.get('ContentType', '').casefold() for e in document),
                       'DOCX_TYPE_INVALIDE')
                if images:
                    png = [e for e in document if e.get('Extension', '').casefold() == 'png']
                    exiger(len(png) == 1 and png[0].tag == TYPES + 'Default'
                           and png[0].get('ContentType') == 'image/png'
                           and not any(e.get('PartName', '').lstrip('/').casefold() in
                                       noms_images for e in document),
                           'DOCX_TYPE_INVALIDE')
            if nom == 'word/document.xml':
                exiger(document.tag == WORD + 'document' and document.find(WORD + 'body') is not None, 'DOCX_TYPE_INVALIDE')
            interdits = {'altChunk', 'object', 'control', 'subDoc', 'instrText', 'fldSimple'}
            exiger(all(e.tag.rsplit('}', 1)[-1] not in interdits for e in document.iter()), 'DOCX_XML_INTERDIT')

        exiger(images == images_liees, 'DOCX_RELATION_INVALIDE')

if __name__ == '__main__':
    try:
        verifier(sys.stdin.buffer.read(TAILLE_ARCHIVE + 1))
        print('OK')
    except Refus as erreur:
        print(erreur.args[0])
        sys.exit(1)
    except (zipfile.BadZipFile, UnicodeError, ElementTree.ParseError, RuntimeError, EOFError, ValueError, zlib.error):
        print('DOCX_CONTENEUR_INVALIDE')
        sys.exit(1)
