// The guitars, the bass, the clean strings and the throats. Reads events, plays them on plucked strings, an amp and a throat, and writes each on its own track for the desk (desk.py).
//   cc -O3 -march=native -ffast-math -fopenmp -o band band.c -lm ; ./band tracks.f32 seconds < events        tracks: left right lead lead2 bass cleanL cleanR growlL growlR throat pad, 44100 floats
// g track t dur midi vel mute [bend_semitones bend_time vibrato]   tracks: 0 left, 1 right, 2 lead, 3 lead (harmony)
// b t dur midi vel      c t dur midi vel pan      v t dur midi vel open      p t dur midi vel (pad)
// w t dur midi vel vowel vowel consonant          a growled syllable. vowels: 0 ah 1 oh 2 oo 3 eh 4 ee 5 uh 6 er     consonants: 0 none 1 h 2 s 3 a stop 4 a hum 5 f
// A saw bite                                      the amps. saw 1 is a chainsaw pedal, 0 is a tight modern amp; bite is how hard they're driven
// Drums (k s h x n r t) belong to drums.py, and M and V to the desk.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define SR 44100
#define PI 3.14159265358979
#define TRACKS 11
typedef float F; static int N; static unsigned rs = 7; static double rnd(void) { rs = rs * 1664525u + 1013904223u; return (rs >> 8) / 16777216.0 * 2 - 1; }
static F *buf(int n) { F *b = calloc(n + 8, sizeof(F)); if (!b) exit(2); return b; }
typedef struct { double b0, b1, b2, a1, a2, x1, x2, y1, y2; } Bq;
static Bq bq(char k, double f, double q, double g, double sr) { double w = 2 * PI * f / sr, c = cos(w), s = sin(w), al = s / (2 * q), A = pow(10, g / 40), a0; Bq b = {0};
  if (k == 'l') { b.b0 = b.b2 = (1 - c) / 2; b.b1 = 1 - c; a0 = 1 + al; b.a1 = -2 * c; b.a2 = 1 - al; } else if (k == 'h') { b.b0 = b.b2 = (1 + c) / 2; b.b1 = -(1 + c); a0 = 1 + al; b.a1 = -2 * c; b.a2 = 1 - al; }
  else if (k == 'b') { b.b0 = al; b.b1 = 0; b.b2 = -al; a0 = 1 + al; b.a1 = -2 * c; b.a2 = 1 - al; } else { b.b0 = 1 + al * A; b.b1 = -2 * c; b.b2 = 1 - al * A; a0 = 1 + al / A; b.a1 = -2 * c; b.a2 = 1 - al / A; }
  b.b0 /= a0; b.b1 /= a0; b.b2 /= a0; b.a1 /= a0; b.a2 /= a0; return b; }
static inline double run(Bq *b, double x) { double y = b->b0 * x + b->b1 * b->x1 + b->b2 * b->x2 - b->a1 * b->y1 - b->a2 * b->y2; b->x2 = b->x1; b->x1 = x; b->y2 = b->y1; b->y1 = y; return y; }
static double hz(double m) { return 440 * pow(2, (m - 69) / 12); }

// a plucked string: a delay line that loses a little of its brightness each time round
static void string(F *out, double t, double dur, double m, double vel, double mute, double bend, double bt, double vib, double bright, double ring) {
  double f0 = hz(m), P = SR / f0; int L = (int)(P * 1.3) + 8, n0 = (int)(t * SR), len = (int)((dur + .25) * SR); F *d = buf(L * 2 + 8); int cap = L * 2, w = 0;
  double T = mute > 0 ? .42 - .36 * mute : ring, loss = mute > 0 ? .28 + .3 * mute : bright, lp = 0; int ex = (int)P; F *e = buf(ex + 4); double s = 0, k = .25 + .55 * vel, wd = fmin(P * .035, SR * (.00022 + .00016 * (1 - vel))), am = .30 * sqrt(P / wd) * (1 + .06 * rnd()); int c0 = (int)(wd * 3); for (int i = 0; i < ex; i++) { s += k * (rnd() - s); double u = (i - c0) / wd; e[i] = am * exp(-.5 * u * u) + s * .22; } int pp = (int)(P * .14); double mean = 0; for (int i = 0; i < ex; i++) { d[i] = (e[i] - (i >= pp ? e[i - pp] : 0)) * vel; mean += d[i]; } mean /= ex; for (int i = 0; i < ex; i++) d[i] -= mean; w = ex; double off = rnd() * .0006, cents = rnd() * (ring > 5 ? .07 : .035), vr = 5.1 + .7 * rnd();
  for (int i = 0; i < len; i++) { double q = i / (double)SR, b = bt > 0 ? bend * (q < bt ? q / bt : 1) : 0, v = vib * sin(2 * PI * vr * q) * (q > .22 ? 1 : q / .22), per = P * pow(2, -(b + v + cents + .16 * vel * exp(-q * 28)) / 12) - loss / (1 - loss), r = w - per; int ri = (int)floor(r); double fr = r - ri; ri = ((ri % cap) + cap) % cap; double a = d[ri], c = d[(ri + 1) % cap], x = a + (c - a) * fr; double g = pow(10, -3 * per / (SR * T)); lp = x * (1 - loss) + lp * loss; double y = lp * g; if (q > dur) y *= .985; d[w % cap] = y; w = (w + 1) % cap + (w + 1 >= cap ? 0 : 0); int o = n0 + (int)(off * SR) + i; if (o >= 0 && o < N) out[o] += x * (q > dur ? exp(-(q - dur) * 45) : 1); }
  free(d); free(e); }

// four-times oversampled gain: a chainsaw pedal (big at 90 Hz, 1 and 1.3 kHz) into a loud amp and a 4x12
static double saw = 1, bite = 1;
static void amp(F *x, double gain, int lead, int take) {
  enum { R = 22 }; Bq rip[R]; unsigned z = 77 + 1009 * take; for (int j = 0; j < R; j++) { double u[3]; for (int i = 0; i < 3; i++) { z = z * 1664525u + 1013904223u; u[i] = (z >> 8) / 16777216.0; } rip[j] = bq('p', 260 * pow(6200 / 260., (j + u[0]) / R), 3 + 7 * u[1], (u[2] - .55) * (j < 6 ? 7 : 13), SR); }
  enum { O = 4, K = 48 }; double h[K]; double sum = 0; for (int i = 0; i < K; i++) { double q = i - (K - 1) / 2.0, z = q / O * .86; h[i] = (fabs(z) < 1e-9 ? 1 : sin(PI * z) / (PI * z)) * (.42 - .5 * cos(2 * PI * i / (K - 1)) + .08 * cos(4 * PI * i / (K - 1))); sum += h[i]; } for (int i = 0; i < K; i++) h[i] /= sum;
  double sr = SR * O; Bq in = bq('h', lead ? 160 : 95 + 35 * (1 - saw), .7, 0, SR), tight = bq('p', 720 + 180 * (1 - saw), .6, lead ? 7 : 5, SR), l1 = bq('p', 92, .9, lead ? 0 : 7 * saw, sr), m1 = bq('p', 960, 1.1, lead ? 7 : 8 * saw, sr), m2 = bq('p', 1310, 1.2, lead ? 5 : 7 * saw, sr), dc = bq('h', 40, .7, 0, sr), f1 = bq('l', 7200, .7, 0, sr);
  Bq c1 = bq('h', 82, .8, 0, SR), c2 = bq('p', lead ? 118 : 118 + 40 * (1 - saw), lead ? .9 : .75, lead ? 0 : 10 + 2 * (1 - saw), SR), c3 = bq('p', lead ? 560 : 780, lead ? .7 : .5, lead ? -1 : -10, SR), c4 = bq('p', 2900, .7, lead ? 1.5 : 6.5, SR), c5 = bq('l', lead ? 4700 : 5000 + 500 * (1 - saw), .75, 0, SR), c6 = bq('l', lead ? 5200 : 5400 + 2200 * (1 - saw), .9, 0, SR), c7 = bq('p', 3500, 3, -4, SR); double u[K] = {0}, dn[K] = {0}; int ui = 0, di = 0; double env = 0;
  for (int i = 0; i < N; i++) { double s = run(&tight, run(&in, x[i])); double a = fabs(s); env += (a > env ? .05 : .0022) * (a - env); double th = lead ? .004 : .03, gate = env < th ? env / th : 1; double out = 0; for (int o = 0; o < O; o++) { u[ui] = o ? 0 : s * O; double y = 0; for (int k = 0; k < K; k++) y += h[k] * u[(ui - k + K) % K]; ui = (ui + 1) % K; y = tanh(y * gain * 2.2 + .12) - .119; y = run(&m2, run(&m1, run(&l1, run(&dc, y)))); y = tanh(y * (lead ? 1.6 : 2.1)); y = run(&f1, y); dn[di] = y; if (o == O - 1) { for (int k = 0; k < K; k++) out += h[k] * dn[(di - k + K) % K]; } di = (di + 1) % K; }
    double o_ = run(&c7, run(&c6, run(&c5, run(&c4, run(&c3, run(&c2, run(&c1, out * gate * gate))))))); for (int j = 0; j < R; j++) o_ = run(&rip[j], o_); x[i] = o_; } }


// a throat: rough pulses with every other one weak, breath, and a mouth that opens
static void throat(F *o, double t, double dur, double m, double vel, double open) { int n0 = t * SR, len = (dur + .5) * SR; double ph = 0, f0 = hz(m), amt = 1; Bq a = bq('b', 480 + 260 * open, 3, 0, SR), b = bq('b', 1050 + 350 * open, 4, 0, SR), c = bq('b', 2500, 3.5, 0, SR), lp = bq('l', 5200, .7, 0, SR), hp = bq('h', 90, .7, 0, SR); int odd = 0; double jit = 0;
  for (int i = 0; i < len && n0 + i < N; i++) { double q = i / (double)SR, e = q < .09 ? q / .09 : q < dur ? 1 - .25 * (q / dur) : (.75) * exp(-(q - dur) * 9), g = 1 + .16 * sin(PI * fmin(1, q / dur)) - .3 * q / dur; jit += .003 * (rnd() - jit); ph += f0 * g * (1 + jit * 2.2) / SR; if (ph >= 1) { ph -= 1; odd ^= 1; amt = (odd ? .45 : 1) * (1 + .5 * rnd()); } double s = (pow(1 - ph, 5) - .16) * amt + rnd() * (.16 + .3 * (1 - ph)); s = tanh(s * 3); double y = run(&a, s) * 1.5 + run(&b, s) * 1.15 + run(&c, s) * .7 + s * .1; y = run(&hp, run(&lp, tanh(y * 2.6))); if (n0 + i >= 0) o[n0 + i] += y * e * vel; } }

// a growl: the folds above the cords flap at half speed and tear the breath up; the mouth moves from one vowel to another behind whatever consonant came first
static const double VOW[7][3] = {{690, 1080, 2450}, {490, 840, 2350}, {360, 700, 2250}, {560, 1430, 2500}, {340, 1820, 2700}, {590, 1000, 2400}, {470, 1180, 1750}};
static void growl(F *o, double t, double dur, double m, double vel, int v0, int v1, int con) {
  int n0 = t * SR, len = (dur + .22) * SR; double ph = rnd() * .5 + .5, f0 = hz(m), amt = 1, jit = 0, wob = 0, s1 = 0, tail = 0; int beat = 0; Bq f[3] = {{0}}, hp = bq('h', 75, .7, 0, SR), lp = bq('l', 6200, .7, 0, SR), br = bq('b', 3200, .5, 0, SR), sib = bq('h', 4600, .8, 0, SR);
  double on = con == 0 ? .012 : con == 3 ? .004 : .03, lead = con == 2 || con == 5 ? .085 : con == 1 ? .05 : con == 4 ? .06 : con == 3 ? .012 : 0;
  for (int i = 0; i < len && n0 + i < N; i++) { double q = i / (double)SR, k = fmin(1, fmax(0, (q / dur - .15) / .6)), e = q < lead ? 0 : q < lead + on ? (q - lead) / on : q < dur ? 1 - .2 * (q / dur) : .8 * exp(-(q - dur) * 26);
    if (con == 4 && q < lead) e = .35 * q / lead;
    if (i % 64 == 0) for (int j = 0; j < 3; j++) { double x1 = f[j].x1, x2 = f[j].x2, y1 = f[j].y1, y2 = f[j].y2; f[j] = bq('b', (VOW[v0][j] + (VOW[v1][j] - VOW[v0][j]) * k) * (1 + .02 * wob), j == 0 ? 2.6 : j == 1 ? 3.6 : 3.2, 0, SR); if (i) { f[j].x1 = x1; f[j].x2 = x2; f[j].y1 = y1; f[j].y2 = y2; } }
    jit += .004 * (rnd() - jit); wob += .0006 * (rnd() - wob) * 20; double g = 1 + .1 * exp(-q / .05) - .14 * q / dur; ph += f0 * g * (1 + jit * 3.5) / SR; if (ph >= 1) { ph -= 1; beat = (beat + 1) % 4; amt = (beat == 0 ? 1.15 : beat == 2 ? .85 : .5) * (1 + .45 * rnd()); }
    double open = pow(1 - ph, 3.2), breath = rnd(), s = (open - .24) * amt * 1.25 + breath * (.1 + .75 * open * amt); s = tanh(s * 2.6); s1 += .75 * (s - s1);
    double y = run(&f[0], s1) * 1.7 + run(&f[1], s1) * 1.35 + run(&f[2], s1) * .75 + s1 * .13; y = tanh(run(&hp, y) * 2.3) * e; tail = run(&br, breath);
    double c = 0; if (con == 2 && q < lead + .02) c = run(&sib, breath) * .5 * sin(PI * fmin(1, q / (lead + .02))); if (con == 5 && q < lead + .02) c = tail * .5 * sin(PI * fmin(1, q / (lead + .02))); if (con == 1 && q < lead + .03) c = tail * .55 * (q / (lead + .03)); if (con == 3 && q < .02) c = tail * 1.4 * exp(-q / .006);
    y = run(&lp, y + c); if (n0 + i >= 0) o[n0 + i] += y * vel; } }

int main(int c, char **v) {
  if (c < 3) return 1; double sec = atof(v[2]); N = sec * SR; F *g[6], *bass = buf(N), *cl = buf(N), *cr = buf(N), *vox = buf(N), *vl = buf(N), *vr = buf(N), *pad = buf(N); int used[6] = {0}; for (int i = 0; i < 6; i++) g[i] = buf(N); char ln[256];
  while (fgets(ln, sizeof ln, stdin)) { char k = ln[0]; double a[9] = {0}; int n = sscanf(ln + 1, "%lf %lf %lf %lf %lf %lf %lf %lf %lf", a, a + 1, a + 2, a + 3, a + 4, a + 5, a + 6, a + 7, a + 8); if (n < 1) continue;
    if (k == 'A') { saw = a[0]; bite = a[1]; }
    if (k == 'g') { int q = a[0]; for (int z = q; z < 6; z += q < 2 ? 4 : 9) { used[z] = 1; double late = q < 2 ? rnd() * .003 + .006 * (q != (z > 3)) + .002 * (z > 3) : rnd() * .003 + (q == 3 ? .011 : .004); string(g[z], a[1] + late, a[2], a[3], a[4] * (1 + .09 * rnd()), a[5], a[6], a[7], a[8], q >= 2 ? .2 : .16, q >= 2 ? 6 : 4.5); } }
    else if (k == 'b') { string(bass, a[0], a[1], a[2], a[3], 0, 0, 0, 0, .3, 2.6); }
    else if (k == 'c') { F *t = buf(N < 1 ? 1 : N); int n0 = a[0] * SR; string(t, a[0], a[1], a[2], a[3], 0, 0, 0, 0, .32, 5); int e = (a[0] + a[1] + .6) * SR; double p = (a[4] + 1) * PI / 4; for (int i = n0 < 0 ? 0 : n0; i < e && i < N; i++) { cl[i] += t[i] * cos(p); cr[i] += t[i] * sin(p); } free(t); }
    else if (k == 'w') { int V0 = (int)a[4] % 7, V1 = (int)a[5] % 7; growl(vl, a[0], a[1], a[2], a[3], V0, V1, a[6]); growl(vr, a[0] + .011, a[1], a[2] - .35, a[3] * .92, V0, V1, a[6]); }
    else if (k == 'v') throat(vox, a[0], a[1], a[2], a[3], a[4]);
    else if (k == 'p') { int n0 = a[0] * SR, e = (a[0] + a[1] + 2.5) * SR; double f = hz(a[2]); Bq lp = bq('l', 700 + 900 * a[3], .7, 0, SR); double ph[5] = {0, .2, .5, .7, .9}; for (int i = n0; i < e && i < N; i++) { double q = (i - n0) / (double)SR, en = fmin(1, q / 1.4) * (q > a[1] ? exp(-(q - a[1]) * 1.6) : 1), s = 0; for (int j = 0; j < 5; j++) { ph[j] += f * (1 + (j - 2) * .0032) / SR; ph[j] -= floor(ph[j]); s += 2 * ph[j] - 1; } if (i >= 0) pad[i] += run(&lp, s * .2) * en * a[3]; } } }
  static const double GAIN[6] = {3.6, 3.4, 1.7, 1.9, 2, 2.2};
  #pragma omp parallel for schedule(dynamic, 1)
  for (int q = 0; q < 6; q++) if (used[q]) amp(g[q], GAIN[q] * bite, q == 2 || q == 3, q);
  Bq b1 = bq('l', 3200, .7, 0, SR), b2 = bq('h', 36, .8, 0, SR); for (int i = 0; i < N; i++) { g[0][i] = g[0][i] * .8 + g[4][i] * .6; g[1][i] = g[1][i] * .8 + g[5][i] * .6; bass[i] = run(&b2, run(&b1, tanh(bass[i] * 2.2) * .6 + bass[i] * .6)); }
  F *out[TRACKS] = {g[0], g[1], g[2], g[3], bass, cl, cr, vl, vr, vox, pad}; FILE *f = fopen(v[1], "wb"); if (!f) return 2; float one[TRACKS]; for (int i = 0; i < N; i++) { for (int j = 0; j < TRACKS; j++) one[j] = out[j][i]; fwrite(one, 4, TRACKS, f); } return fclose(f) ? 3 : 0; }
