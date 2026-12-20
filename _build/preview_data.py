"""Consume the public archive contract as data. Never import archive code."""
import json

from jsonschema import Draft202012Validator


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Repeated preview key {key}")
        result[key] = value
    return result


def read_map(archive, name):
    schema = archive / "schemas" / f"{name}.schema.json"
    data = archive / "cards" / f"{name}s.json"
    if not data.is_file() or not schema.is_file():
        raise ValueError(f"Update the engineering-notes checkout for {name} previews")
    rules = json.loads(schema.read_text(encoding="utf-8"))
    cards = json.loads(data.read_text(encoding="utf-8"), object_pairs_hook=unique_keys)
    Draft202012Validator(rules).validate(cards)
    return cards


class Previews:
    def __init__(self, archive, site):
        self.notes = read_map(archive, "research-note")
        self.reports = read_map(archive, "contribution")
        self.by_path = {}
        for key, card in self.notes.items():
            mark = site / "brands" / "notes" / (card["mark"] + ".svg")
            if not mark.is_file():
                raise ValueError(f"Missing mark for {key} at {mark}")

    def paper(self, key):
        if key not in self.notes:
            raise ValueError(f"Missing research preview for Wiki page {key}")
        return self.notes.pop(key)

    def report(self, path, project, number, url, source):
        if not number and not url:
            return  # Wiki-only investigation
        if not number or not url.endswith("/pull/" + number) or url not in self.reports:
            raise ValueError(f"Check the index, byline and preview for {path} ({url})")
        card = dict(self.reports.pop(url))
        for quote in card.pop("evidence", []):
            if quote not in source:
                raise ValueError(f"Stale preview for {path} ({quote!r})")
        self.by_path[path] = dict(project=project, pr=int(number), pr_url=url, url=path, **card)

    def render(self, paths):
        if self.notes or self.reports:
            raise ValueError(f"Unindexed previews {sorted(self.notes)} {sorted(self.reports)}")
        output = [self.by_path[path] for path in paths if path in self.by_path]
        if len(output) != len(self.by_path) or len({row["url"] for row in output}) != len(output):
            raise ValueError("Contribution preview links do not match the feed")
        return json.dumps(output, ensure_ascii=False, indent=2) + "\n"
