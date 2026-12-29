"""Verify the pinned PDF archive without extracting files or running its binaries."""

import argparse
import hashlib
import json
import posixpath
import re
import sys
import tarfile
from pathlib import Path

REQUIRED_BINARIES = ("bin/qpdf", "bin/pdfinfo", "bin/pdftocairo", "bin/cwebp")
MAX_BYTES = 86_000_000
MAX_METADATA_BYTES = 1_000_000


def require(condition, code):
    if not condition:
        raise ValueError(code)


def safe_path(name):
    return re.fullmatch(r"[A-Za-z0-9._+/-]+", name) and all(
        part not in ("", ".", "..") for part in name.split("/")
    )


def metadata(archive, member):
    require(member.isfile() and member.size <= MAX_METADATA_BYTES, "METADONNEES_REFUSEES")
    with archive.extractfile(member) as stream:
        return json.load(stream)


def inspect_bundle(filename, expected_hash):
    require(re.fullmatch(r"[a-f\d]{64}", expected_hash) and filename.stat().st_size <= MAX_BYTES,
            "ARCHIVE_REFUSEE")
    with filename.open("rb") as stream:
        require(hashlib.file_digest(stream, "sha256").hexdigest() == expected_hash,
                "EMPREINTE_ARCHIVE_REFUSEE")
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode="r:gz") as archive:
            members = {}
            total_bytes = 0
            for member in archive:
                name = member.name.rstrip("/")
                require(safe_path(name) and name not in members and len(members) < 1000,
                        "CHEMIN_ARCHIVE_REFUSE")
                require(name in ("manifeste.json", "provenance.json", "paquet") or name.startswith("paquet/"),
                        "CONTENU_ARCHIVE_INATTENDU")
                require(member.isdir() or member.isfile() or member.issym(), "TYPE_ARCHIVE_REFUSE")
                total_bytes += member.size
                require(total_bytes <= MAX_BYTES + 2 * MAX_METADATA_BYTES, "BUDGET_ARCHIVE")
                members[name] = member

            manifest = metadata(archive, members["manifeste.json"])
            provenance = metadata(archive, members["provenance.json"])
            files = {name[7:]: member for name, member in members.items()
                     if name.startswith("paquet/") and not member.isdir()}
            require(isinstance(manifest, list) and len(manifest) == len(files), "INVENTAIRE_REFUSE")
            entries = {}
            for entry in manifest:
                name = entry["chemin"]
                require(safe_path(name) and name in files and name not in entries, "MANIFESTE_REFUSE")
                entries[name] = entry

            for name, member in files.items():
                entry = entries[name]
                if member.issym():
                    target = posixpath.normpath(posixpath.join(posixpath.dirname(name), member.linkname))
                    require(member.linkname == entry.get("lien") and not member.linkname.startswith("/") and
                            target in files and files[target].isfile(), "LIEN_ARCHIVE_REFUSE")
                    continue
                require("lien" not in entry and member.size == entry.get("octets"), "TAILLE_REFUSEE")
                with archive.extractfile(member) as content:
                    require(hashlib.file_digest(content, "sha256").hexdigest() == entry.get("sha256"),
                            "EMPREINTE_FICHIER_REFUSEE")

            for name in REQUIRED_BINARIES:
                member = files[name]
                require(member.isfile() and member.mode & 0o111, "BINAIRE_NON_EXECUTABLE")
                with archive.extractfile(member) as content:
                    header = content.read(20)
                require(len(header) == 20 and header[:6] == b"\x7fELF\x02\x01" and
                        int.from_bytes(header[18:20], "little") == 62, "ABI_PDF_REFUSEE")
            notices = sorted(name for name in files if name.startswith("notices/"))
            size = sum(member.size for member in files.values() if member.isfile())
            require(bool(notices) and size <= MAX_BYTES, "NOTICES_OU_BUDGET_REFUSE")
            return {
                "fichiers": len(files), "octets": size, "binairesLinuxX64": list(REQUIRED_BINARIES),
                "notices": notices, "validationPublicationConsignee": provenance.get("publication_autorisee") is True
            }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("sha256")
    args = parser.parse_args()
    try:
        print(json.dumps(inspect_bundle(args.archive, args.sha256), ensure_ascii=True))
    except (OSError, ValueError, KeyError, TypeError, tarfile.TarError) as error:
        code = str(error)
        print(code if re.fullmatch(r"[A-Z_]+", code) else "VERIFICATION_ARCHIVE_PDF_REFUSEE",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
