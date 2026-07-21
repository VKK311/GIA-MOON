"""
Build script за LUNARA премиум модул ("Лунна котва").

Слива pristine index_moon.html (оригиналният лунен календар) с четирите
фрагмента на премиум модула, на три анкера:
  1. </style>   -> инжектира pw.css      (стилове)
  2. </aside>   -> инжектира pw_card.html (CTA карта в дясната колона на таблото)
  3. </body>    -> инжектира pw_modal.html + pw.js (модал + логика)

ВАЖНО: index_moon.html съдържа window.LUNAR — предсметнати ефемериди за
цялата 2026 (~4.3MB в един ред). Затова НИКОГА не редактираме index_moon.html
директно с view/str_replace — само с целенасочени string replacements тук,
без да е нужно да зареждаме огромния ред в контекста на модела.

Употреба:
    python3 assemble.py
Изход:
    ../dist/index_moon_premium.html
"""

import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE_DIR, "index_moon.html")
OUT = os.path.join(BASE_DIR, "..", "dist", "index_moon_premium.html")

with open(SRC, encoding="utf-8") as f:
    html = f.read()

with open(os.path.join(BASE_DIR, "pw.css"), encoding="utf-8") as f:
    pw_css = f.read()
with open(os.path.join(BASE_DIR, "pw_card.html"), encoding="utf-8") as f:
    pw_card = f.read()
with open(os.path.join(BASE_DIR, "pw_modal.html"), encoding="utf-8") as f:
    pw_modal = f.read()
with open(os.path.join(BASE_DIR, "pw.js"), encoding="utf-8") as f:
    pw_js = f.read()

# --- анкер 1: CSS, точно преди единствения </style> ---
n1 = html.count("</style>")
assert n1 == 1, f"анкер </style> count != 1: {n1}"
html = html.replace("</style>", pw_css + "\n</style>", 1)

# --- анкер 2: CTA карта, точно преди единствения </aside> (затваряне на дясната колона) ---
n2 = html.count("</aside>")
assert n2 == 1, f"анкер </aside> count != 1: {n2}"
html = html.replace("</aside>", pw_card + "\n  </aside>", 1)

# --- анкер 3: модал HTML + JS, точно преди единствения </body> ---
n3 = html.count("</body>")
assert n3 == 1, f"анкер </body> count != 1: {n3}"
html = html.replace("</body>", pw_modal + "\n" + pw_js + "\n</body>", 1)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    f.write(html)

print("OK — записано в", OUT, "| размер:", len(html.encode("utf-8")), "байта")
