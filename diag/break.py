import sys
A = "android/app/src/main/kotlin/com/getinfinitary/app/"
def change(name, a, b):
    s = open(A + name, encoding="utf-8").read()
    assert s.count(a) == 1, (name, a, s.count(a))
    open(A + name, "w", encoding="utf-8").write(s.replace(a, b))
BODY = ("HomeScreen.kt", "pageHeight(height, density)", "height.dp")
PLACE = ("HomeScreen.kt", "pageHeight(keptHeight, density)", "keptHeight.dp")
STRIP = ("CardFactsStrip.kt", "pageHeight(height, density)", "height.dp")
LIMIT = "(TALLEST_PIXELS / density).dp"
breaks = {
    "today": [BODY, PLACE, STRIP],
    "body-only": [BODY],
    "saved-place-only": [PLACE],
    "status-line-only": [STRIP],
    "limit-in-dp": [("PageHeight.kt", LIMIT, "87_381.dp")],
    "limit-one-pixel-over": [("PageHeight.kt", LIMIT, "((TALLEST_PIXELS + 1) / density).dp")],
    "limit-too-low": [("PageHeight.kt", LIMIT, "65_534.dp / density")],
    "fixed": [],
}
for args in breaks[sys.argv[1]]: change(*args)
