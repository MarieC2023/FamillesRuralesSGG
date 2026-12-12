"""Inspection locale d'un profil DOCX simple. Aucun fichier de l'archive n'est extrait."""
import io
import posixpath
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

class Refus(Exception):
    pass

def exiger(condition, code):
    if not condition:
        raise Refus(code)

def verifier_rels(nom, document, noms):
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
        for entree in infos:
            nom = entree.filename
            exiger(nom == entree.orig_filename and not nom.startswith('/') and
                   all(partie not in ('', '.', '..') for partie in nom.split('/')) and
                   not any(car in nom for car in ('\\', ':', '%', '?', '#')), 'DOCX_CONTENEUR_INVALIDE')
            exiger(nom.endswith(('.xml', '.rels')) and any(nom.startswith(prefixe) for prefixe in
                   ('[Content_Types].xml', '_rels/', 'word/', 'docProps/')) and
                   not any(p in nom.casefold() for p in ('vbaproject', '/embeddings/', '/activex/')),
                   'DOCX_PROFIL_REFUSE')
            exiger(not entree.flag_bits & 1 and entree.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED),
                   'DOCX_CONTENEUR_INVALIDE')
            exiger(0 < entree.file_size <= TAILLE_XML and entree.file_size <= RATIO_MAX * max(1, entree.compress_size),
                   'DOCX_BUDGET')
            with archive.open(entree) as flux:
                texte = flux.read(TAILLE_XML + 1)
            exiger(len(texte) == entree.file_size, 'DOCX_CONTENEUR_INVALIDE')
            xml = texte.decode('utf-8-sig')
            exiger('<!DOCTYPE' not in xml.upper() and '<!ENTITY' not in xml.upper(), 'DOCX_XML_INTERDIT')
            document = ElementTree.fromstring(xml)
            if nom.endswith('.rels'):
                verifier_rels(nom, document, noms)
            if nom == '[Content_Types].xml':
                exiger(document.tag == TYPES + 'Types' and
                       sum(e.get('PartName') == '/word/document.xml' and e.get('ContentType') == MIME_WORD
                           for e in document) == 1 and
                       all('macroenabled' not in e.get('ContentType', '').casefold() for e in document),
                       'DOCX_TYPE_INVALIDE')
            if nom == 'word/document.xml':
                exiger(document.tag == WORD + 'document' and document.find(WORD + 'body') is not None, 'DOCX_TYPE_INVALIDE')
            interdits = {'altChunk', 'object', 'control', 'subDoc', 'instrText', 'fldSimple'}
            exiger(all(e.tag.rsplit('}', 1)[-1] not in interdits for e in document.iter()), 'DOCX_XML_INTERDIT')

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
