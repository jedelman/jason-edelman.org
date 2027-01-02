"""Where bring_back.py's map stops: the last size at which giving one more person back what they'd lose costs no more than a car does.

Each step of its design adds a line. The price of the next person is taken over eight lines either side, because one line alone jumps about.

    python3 reach/pick_size.py raw/whole/back.pkl          # from data/; prints millions of dollars a year, rounded up so that size is included
"""
import math, pickle, sys
CAR, WINDOW = 6600, 8                                                       # dollars a year for a car (scripts/car_cost.py), and lines either side

if __name__ == "__main__":
    q = pickle.load(open(sys.argv[1], "rb"))["steps"]; n = len(q); price = []
    for i in range(n):
        a, b = q[max(0, i - WINDOW)], q[min(n - 1, i + WINDOW)]; price.append((b["dollars"] - a["dollars"]) / max(1.0, a["either"] - b["either"]))
    over = next((i for i in range(n) if all(p > CAR for p in price[i:i + 4])), n); i = max(0, over - 1)
    print(f"{math.ceil(q[i]['dollars'] / 1e5) / 10:g}"); print(f"{len(q[i]['lines'])} lines, {q[i]['either']:.0f} people still worse off, the next one ${price[i]:.0f} a year" + ("" if over < n else " (the design ended before the price got there)"), file=sys.stderr)
