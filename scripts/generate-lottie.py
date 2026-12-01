"""Generuje lekkie animacje Lottie (deszcz i snieg) do assets/. Uruchom: python3 scripts/generate-lottie.py"""
import json, random, os

W, H, FPS, TOTAL = 360, 640, 30, 120
LINEAR = {"i": {"x": 1, "y": 1}, "o": {"x": 0, "y": 0}}


def position_keyframes(x0, slant, period, offset):
    """Pozycja kropli spadajacej cyklicznie; petla jest ciagla (okres dzieli TOTAL)."""
    top, bottom = -20, H + 20
    span = bottom - top

    def pos(frac):
        return [round(x0 - slant * frac, 1), round(top + span * frac, 1), 0]

    kfs = [dict(t=0, s=pos(offset / period), **LINEAR)]
    k = 1
    while k * period - offset <= TOTAL:
        wrap = k * period - offset
        kfs.append({"t": wrap, "s": pos(1.0), "h": 1})
        if wrap + 1 < TOTAL:
            kfs.append(dict(t=wrap + 1, s=pos(0.0), **LINEAR))
        k += 1
    if kfs[-1]["t"] < TOTAL:
        kfs.append({"t": TOTAL, "s": pos(offset / period)})
    return kfs


def layer(index, shape, color, opacity, rotation, kfs):
    tr = {"ty": "tr", "p": {"a": 0, "k": [0, 0]}, "a": {"a": 0, "k": [0, 0]}, "s": {"a": 0, "k": [100, 100]},
          "r": {"a": 0, "k": 0}, "o": {"a": 0, "k": 100}, "sk": {"a": 0, "k": 0}, "sa": {"a": 0, "k": 0}}
    return {
        "ddd": 0, "ind": index, "ty": 4, "nm": f"p{index}", "sr": 1,
        "ks": {"o": {"a": 0, "k": opacity}, "r": {"a": 0, "k": rotation},
               "p": {"a": 1, "k": kfs}, "a": {"a": 0, "k": [0, 0, 0]}, "s": {"a": 0, "k": [100, 100, 100]}},
        "ao": 0,
        "shapes": [{"ty": "gr", "nm": "g", "it": [shape,
                    {"ty": "fl", "c": {"a": 0, "k": color}, "o": {"a": 0, "k": 100}, "r": 1, "nm": "f"}, tr]}],
        "ip": 0, "op": TOTAL, "st": 0, "bm": 0,
    }


def comp(name, layers):
    return {"v": "5.7.4", "fr": FPS, "ip": 0, "op": TOTAL, "w": W, "h": H, "nm": name, "ddd": 0, "assets": [], "layers": layers}


def build_rain(n=70):
    random.seed(7)
    layers = []
    for i in range(n):
        period = random.choice([24, 30, 40])
        shape = {"ty": "rc", "d": 1, "nm": "r", "s": {"a": 0, "k": [1.6, random.choice([14, 18, 24])]},
                 "p": {"a": 0, "k": [0, 0]}, "r": {"a": 0, "k": 1}}
        kfs = position_keyframes(random.uniform(0, W + 60), 40, period, random.randrange(period))
        layers.append(layer(i + 1, shape, [0.78, 0.88, 1, 1], random.choice([45, 60, 75]), 6, kfs))
    return comp("rain", layers)


def build_snow(n=45):
    random.seed(11)
    layers = []
    for i in range(n):
        period = random.choice([60, 120])
        r = random.choice([2, 3, 4, 5])
        shape = {"ty": "el", "d": 1, "nm": "e", "s": {"a": 0, "k": [r * 2, r * 2]}, "p": {"a": 0, "k": [0, 0]}}
        kfs = position_keyframes(random.uniform(0, W + 20), random.choice([-15, 0, 15]), period, random.randrange(period))
        layers.append(layer(i + 1, shape, [1, 1, 1, 1], random.choice([70, 85, 100]), 0, kfs))
    return comp("snow", layers)


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(__file__), "..", "assets")
    for name, data in (("rain", build_rain()), ("snow", build_snow())):
        with open(os.path.join(out, f"{name}.json"), "w") as f:
            json.dump(data, f, separators=(",", ":"))
        print("OK", name)
