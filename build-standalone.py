#!/usr/bin/env python3
"""Packs site/ into one HTML file that can be opened offline or sent by e-mail.

Usage: python3 tools/build-standalone.py [output.html]
"""
import base64
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site"


def main() -> None:
    out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist" / "mineos-standalone.html"
    html = (SITE / "index.html").read_text(encoding="utf-8")
    css = (SITE / "css" / "style.css").read_text(encoding="utf-8")

    def font(match: re.Match) -> str:
        data = (SITE / "css" / match.group(1)).read_bytes()
        return "url('data:font/woff2;base64," + base64.b64encode(data).decode() + "')"

    css = re.sub(r"url\('(\.\./fonts/[^']+)'\)", font, css)
    html = html.replace('<link rel="stylesheet" href="css/style.css">', "<style>\n" + css + "\n</style>")

    def script(match: re.Match) -> str:
        code = (SITE / match.group(1)).read_text(encoding="utf-8")
        return "<script>\n" + code.replace("</script", "<\\/script") + "\n</script>"

    html = re.sub(r'<script src="([^"]+)"></script>', script, html)

    # The licences of the embedded third-party components must travel with the file.
    notices = "\n\n".join(
        (SITE / path).read_text(encoding="utf-8")
        for path in ("vendor/three.LICENSE.txt", "fonts/VT323.LICENSE.txt")
    )
    html = html.replace("</body>", "<!--\nThird-party licences\n\n" + notices.replace("--", "- -") + "\n-->\n</body>")

    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print(f"{out} ({out.stat().st_size / 1024:.0f} KiB)")


if __name__ == "__main__":
    main()
