#!/usr/bin/env python3
"""Parse an RSS 2.0 document from stdin with the standard XML parser; print JSON.

Exit 0 + JSON on success. Exit 2 + {"parse_error": ...} when the XML is not
well-formed or the root is not rss 2.0. Used by the P3 tests as a real
well-formedness check (no npm packages).
"""
import json
import sys
import xml.etree.ElementTree as ET

ATOM = "{http://www.w3.org/2005/Atom}"


def text_of(element, tag):
    child = element.find(tag)
    if child is None:
        return None
    return child.text or ""


def main():
    data = sys.stdin.buffer.read()
    try:
        root = ET.fromstring(data)
    except ET.ParseError as err:
        print(json.dumps({"parse_error": str(err)}))
        return 2
    if root.tag != "rss" or root.get("version") != "2.0":
        print(json.dumps({"parse_error": "root is not <rss version=2.0>"}))
        return 2
    channel = root.find("channel")
    if channel is None:
        print(json.dumps({"parse_error": "no <channel>"}))
        return 2
    self_link = channel.find(ATOM + "link")
    out = {
        "channel": {
            "title": text_of(channel, "title"),
            "link": text_of(channel, "link"),
            "description": text_of(channel, "description"),
            "language": text_of(channel, "language"),
            "lastBuildDate": text_of(channel, "lastBuildDate"),
            "self": self_link.get("href") if self_link is not None else None,
            "self_rel": self_link.get("rel") if self_link is not None else None,
        },
        "items": [],
    }
    for item in channel.findall("item"):
        guid = item.find("guid")
        out["items"].append({
            "title": text_of(item, "title"),
            "link": text_of(item, "link"),
            "description": text_of(item, "description"),
            "pubDate": text_of(item, "pubDate"),
            "guid": guid.text if guid is not None else None,
            "guid_isPermaLink": guid.get("isPermaLink") if guid is not None else None,
        })
    print(json.dumps(out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
