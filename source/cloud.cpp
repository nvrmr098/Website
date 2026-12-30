// Offline volumetric cloud painter. Writes raw RGBA8: R sunlight, G skylight, B thin edge glow, A coverage.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <thread>
#include <algorithm>
using namespace std; struct v3 { float x, y, z; };
static v3 operator+(v3 a, v3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; } static v3 operator*(v3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static unsigned char P[512]; static float G[256];
static void seed(int s) { srand(s); for (int i = 0; i < 256; i++) { P[i] = i; G[i] = rand() / (float)RAND_MAX; } for (int i = 255; i > 0; i--) swap(P[i], P[rand() % (i + 1)]); for (int i = 0; i < 256; i++) P[256 + i] = P[i]; }
static inline float vn(v3 p) { int X = (int)floorf(p.x), Y = (int)floorf(p.y), Z = (int)floorf(p.z); float x = p.x - X, y = p.y - Y, z = p.z - Z; x = x * x * x * (x * (x * 6 - 15) + 10); y = y * y * y * (y * (y * 6 - 15) + 10); z = z * z * z * (z * (z * 6 - 15) + 10); X &= 255; Y &= 255; Z &= 255;
  auto h = [&](int a, int b, int c) { return G[P[(P[(P[a & 255] + b) & 255] + c) & 255]]; }; auto l = [](float a, float b, float t) { return a + (b - a) * t; };
  return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), x), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), x), y), l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), x), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), x), y), z); }
static inline v3 rot(v3 p) { return {0.36f * p.x + 0.48f * p.y - 0.80f * p.z, -0.80f * p.x + 0.60f * p.y, 0.48f * p.x + 0.64f * p.y + 0.60f * p.z}; }
static inline unsigned hs(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u + 91u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
static float wor(v3 p) { int X = (int)floorf(p.x), Y = (int)floorf(p.y), Z = (int)floorf(p.z); float m = 9; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) { unsigned h = hs(X + i, Y + j, Z + k); float a = X + i + (h & 1023) / 1023.f - p.x, b = Y + j + ((h >> 10) & 1023) / 1023.f - p.y, c = Z + k + ((h >> 20) & 1023) / 1023.f - p.z; m = min(m, a * a + b * b + c * c); } return 1 - min(1.f, sqrtf(m) / 1.0f); }
static float fbm(v3 p, int o) { p = rot(p); float a = .6, s = 0, n = 0; int w = min(o, 3); for (int i = 0; i < w; i++) { s += a * wor(p); n += a; p = rot(p) * 2.13f + v3{1.7f, 9.2f, 3.1f}; a *= .5f; } if (o > 3) { s += (vn(rot(p) * 1.3f) - .5f) * .16f; } return s / n; }
struct B { v3 c; float r; }; static vector<B> bs; static float flatY;
static float dens(v3 p, int o) { float d = 1e9; for (auto &b : bs) { float dx = p.x - b.c.x, dy = (p.y - b.c.y) * 1.08f, dz = p.z - b.c.z; float q = sqrtf(dx * dx + dy * dy + dz * dz) - b.r; float k = .1f, h = max(k - fabsf(d - q), 0.f) / k; d = min(d, q) - h * h * k * .25f; }
  if (d > .16f) return 0; float n = fbm(p * 2.7f, o); float e = d + (n - .46f) * -.42f; float base = (p.y - flatY) / .16f; float x = -e * 9.f; x *= min(1.f, max(0.f, base + .35f + (n - .45f))); return min(1.f, max(0.f, x)); }
int main(int c, char **v) { int W = atoi(v[1]), H = atoi(v[2]), sd = atoi(v[3]), kind = atoi(v[4]); seed(sd); float asp = W / (float)H;
  auto r = [] { return rand() / (float)RAND_MAX; }; flatY = kind ? -.42f : -.55f;
  if (!kind) { bs = {{{0, -.1f, 0}, .46f}, {{-.42f, -.22f, .05f}, .34f}, {{.44f, -.2f, 0}, .36f}, {{.14f, .3f, -.05f}, .34f}, {{-.2f, .18f, .1f}, .33f}, {{-.72f, -.36f, 0}, .2f}, {{.78f, -.34f, .05f}, .22f}, {{.32f, .1f, .25f}, .28f}}; for (int i = 0; i < 16; i++) { float a = r() * 6.28f, e = r(); bs.push_back({{cosf(a) * (.3f + .42f * r()), -.3f + .75f * e * (1 - .3f * r()), sinf(a) * .3f}, .1f + .12f * r()}); } }
  else for (int i = 0; i < 34; i++) { float x = (r() * 2 - 1) * (asp - .42f); float q = 1 - powf(fabsf(x) / (asp - .3f), 2); bs.push_back({{x, -.34f + q * .5f * r(), (r() - .5f) * .5f}, .13f + .22f * q * r()}); }
  v3 L{-.62f, .62f, .48f}; vector<unsigned char> px(W * H * 4); int T = 2; vector<thread> th;
  auto run = [&](int t) { for (int y = t; y < H; y += T) for (int x = 0; x < W; x++) { float u = ((x + .5f) / W * 2 - 1) * asp, w = 1 - (y + .5f) / H * 2; float tr = 1, s = 0, a = 0, g = 0; const int N = 110; float ds = 2.2f / N, sig = 15; float j = ((x * 7919 + y * 104729) % 97) / 97.f;
        for (int i = 0; i < N && tr > .01f; i++) { v3 p{u, w, 1.1f - (i + j) * ds}; float d = dens(p, 5); if (d < .004f) continue; float od = 0, up = 0; for (int k = 1; k <= 7; k++) { float q = .018f * k * k; od += dens(p + L * q, 3) * .036f * k; } for (int k = 1; k <= 3; k++) up += dens(p + v3{0, .11f * k * k, 0}, 2) * .11f * k;
          float dt = d * ds * sig, ab = 1 - expf(-dt); float ls = 0, aa = 1, bb = 1; for (int o = 0; o < 4; o++) { ls += aa * expf(-od * sig * bb); aa *= .55f; bb *= .32f; } ls /= 2.0f; float am = .35f + .65f * expf(-up * 2.2f); am *= .55f + .45f * min(1.f, max(0.f, (p.y - flatY) / 1.1f)); s += tr * ab * ls; a += tr * ab * am; tr *= 1 - ab; }
        float al = 1 - tr; int o = (y * W + x) * 4; float I = al > 1e-3f ? 1 / al : 0; g = 4 * al * (1 - al); auto b = [](float q) { return (unsigned char)min(255.f, max(0.f, q * 255 + .5f)); }; px[o] = b(sqrtf(min(1.f, s * I))); px[o + 1] = b(a * I); px[o + 2] = b(g); px[o + 3] = b(al); } };
  for (int t = 0; t < T; t++) th.emplace_back(run, t); for (auto &t : th) t.join(); fwrite(px.data(), 1, px.size(), stdout); }
