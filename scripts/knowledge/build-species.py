"""Build the offline species answer banks from the published checklists.

Usage: python scripts/knowledge/build-species.py <AviList JSON> <MDD CSV> <AmphibiaWeb TSV>
The input editions and credits are recorded in public/data-sources.txt.
"""

import csv
import json
import re
import sys
from pathlib import Path


BINOMIAL = re.compile(r"[A-Z][a-z-]+ [a-z-]+")


def scientific_name(text):
    return " ".join((text or "").replace("_", " ").split())


def alias_names(names):
    return [name.strip() for name in names if name and name.strip()]


def species(scientific, common, aliases, group=None):
    scientific = scientific_name(scientific)
    if not BINOMIAL.fullmatch(scientific):
        raise ValueError(f"Unexpected scientific name: {scientific!r}")
    common = (common or "").strip() or scientific
    aliases = list(dict.fromkeys(name for name in alias_names(aliases) if name != common))
    row = [scientific, common, aliases]
    if group:
        row.append(group)
    return row


def bird_rows(path):
    # Columns from the v2026 AviList Explorer release manifest.
    for row in json.loads(path.read_text(encoding="utf-8-sig")):
        if row[1] == "species":
            protonym = scientific_name(row[25])
            synonyms = [row[9], row[10]]
            if BINOMIAL.fullmatch(protonym):
                synonyms.append(protonym)
            yield species(row[5], row[8], synonyms)


def mammal_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            name = scientific_name(row["sciName"])
            group = None
            if row["order"] == "Monotremata":
                group = "monotremes"
            elif row["infraclass"] == "Marsupialia":
                group = "marsupials"
            elif row["family"] == "Hominidae":
                group = "great_apes"
            elif row["genus"] == "Panthera" or name == "Acinonyx jubatus":
                group = "big_cats"
            yield species(name, row["mainCommonName"], row["otherCommonNames"].split("|"), group)


def amphibian_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream, delimiter="\t", quoting=csv.QUOTE_NONE):
            common = alias_names(row["common_name"].split(","))
            synonyms = [
                name for name in alias_names(row["synonymies"].split(","))
                if BINOMIAL.fullmatch(name)
            ]
            yield species(
                f'{row["genus"]} {row["species"]}',
                common[0] if common else None,
                [*common[1:], *synonyms],
            )


def main():
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    bird_path, mammal_path, amphibian_path = map(Path, sys.argv[1:])
    banks = {
        "lex_bird": list(bird_rows(bird_path)),
        "lex_mammal": list(mammal_rows(mammal_path)),
        "amphibians": list(amphibian_rows(amphibian_path)),
    }
    for bank, rows in banks.items():
        if len(rows) < 1000 or len({row[0] for row in rows}) != len(rows):
            raise ValueError(f"Unexpected or duplicate species records in {bank}")
        print(f"{bank}: {len(rows)} species")
    output = Path(__file__).resolve().parents[2] / "src" / "knowledge" / "species.json"
    output.write_text(json.dumps(banks, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
