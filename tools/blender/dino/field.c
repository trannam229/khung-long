// Fast kernels behind lib.py (compiled on demand with clang, called through ctypes).
// Implicit sculpt: a list of parts (tubes, ellipsoids, plates) combined with smooth union / subtract / emboss.
// The field is mirrored: every query uses |x|, so only the left half (x >= 0) is ever described.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <dispatch/dispatch.h>

enum { H = 32, ST = 17 };            // floats per part header / per station
// header: 0 type(0 tube,1 ellipsoid,2 plate) 1 op(0 union,1 subtract,2 emboss,3 guide) 2 k 3 amp 4 chain 5 first station 6 station count
//         7..9 bbox min 10..12 bbox max 13 cap0 14 cap1 15..17 centre 18..26 axes(row major) 27..29 radii 30 plate edge softness 31 bend
// station: 0..2 pos 3..5 up 6..8 side 9 w 10 up radius 11 down radius 12 superellipse n 13 taper 14..16 tangent
typedef struct { const float *h; int nh; const float *st; } Field;

static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float pw(float x, float n) { return n == 2.f ? x * x : powf(x, n); }

static float tube(const float *h, const float *S, const float *p, float *axis, float *width) {
  int n = (int)h[6]; const float *s0 = S + (int)h[5] * ST;
  float best = 1e30f, bt = 0; int bi = 0, i0 = 0, i1 = n - 1;
  if (n > 20) {                                                         // long tube: every 8th station first, then its neighbourhood
    for (int i = 0; i < n; i += 8) { const float *a = s0 + i * ST; float x = p[0]-a[0], y = p[1]-a[1], z = p[2]-a[2], d = x*x + y*y + z*z; if (d < best) { best = d; bi = i; } }
    i0 = bi > 8 ? bi - 8 : 0; i1 = bi + 8 < n - 1 ? bi + 8 : n - 1; best = 1e30f;
  }
  for (int i = i0; i < i1; i++) {
    const float *a = s0 + i * ST, *b = a + ST;
    float dx = b[0]-a[0], dy = b[1]-a[1], dz = b[2]-a[2], qx = p[0]-a[0], qy = p[1]-a[1], qz = p[2]-a[2];
    float t = clampf((qx*dx + qy*dy + qz*dz) / (dx*dx + dy*dy + dz*dz + 1e-12f), 0, 1);
    qx -= t*dx; qy -= t*dy; qz -= t*dz;
    float d = qx*qx + qy*qy + qz*qz;
    if (d < best) { best = d; bt = t; bi = i; }
  }
  // Smooth parameter: between the station planes, not the polyline's own Voronoi cells (those leave rings on the surface).
  float ax = 0, c = 1, d0 = 0, d1 = 0;
  for (int it = 0; it < 6; it++) {
    const float *a = s0 + bi * ST, *b = a + ST;
    d0 = (p[0]-a[0])*a[14] + (p[1]-a[1])*a[15] + (p[2]-a[2])*a[16]; d1 = (p[0]-b[0])*b[14] + (p[1]-b[1])*b[15] + (p[2]-b[2])*b[16];
    if (d0 < 0 && bi > 0 && bt < .5f) { bi--; bt = 0; if (it) break; } else if (d1 > 0 && bi < n - 2 && bt > .5f) { bi++; bt = 1; if (it) break; } else break;
  }
  if (d0 < 0 && bi == 0) { bt = 0; ax = -d0; c = h[13]; } else if (d1 > 0 && bi == n - 2) { bt = 1; ax = d1; c = h[14]; }
  else if (d0 >= 0 && d1 <= 0) bt = d0 / (d0 - d1 + 1e-12f);
  const float *a = s0 + bi * ST, *b = a + ST; float v[ST];
  for (int j = 0; j < ST; j++) v[j] = a[j] + (b[j] - a[j]) * bt;
  *width = v[9];
  float q[3] = { p[0]-v[0], p[1]-v[1], p[2]-v[2] }; *axis = sqrtf(q[0]*q[0] + q[1]*q[1] + q[2]*q[2]);
  float u = q[0]*v[3] + q[1]*v[4] + q[2]*v[5], s = fabsf(q[0]*v[6] + q[1]*v[7] + q[2]*v[8]);
  float r = u > 0 ? v[10] : v[11], w = v[9] * fmaxf(1.f - v[13] * clampf(u / r, -1.2f, 1.2f), .05f), N = v[12];
  float S1 = s / w, U1 = fabsf(u) / r, A1 = ax / c;
  float sum = pw(S1, N) + pw(U1, N) + pw(A1, N);
  if (sum < 1e-8f) return -fminf(w, r);
  float e = N == 2.f ? sqrtf(sum) : powf(sum, 1.f / N);
  float k = e / sum, gs = pw(S1, N) / (s + 1e-9f), gu = pw(U1, N) / (fabsf(u) + 1e-9f), ga = pw(A1, N) / (ax + 1e-9f);
  float g = k * sqrtf(gs*gs + gu*gu + ga*ga);
  return fmaxf((e - 1.f) / (g + 1e-9f), -fminf(w, r));
}
static float ellipsoid(const float *h, const float *p) {
  float d[3] = { p[0]-h[15], p[1]-h[16], p[2]-h[17] }, k0 = 0, k1 = 0, m = 1e9f;
  for (int i = 0; i < 3; i++) {
    float v = d[0]*h[18+i*3] + d[1]*h[19+i*3] + d[2]*h[20+i*3], r = h[27+i];
    k0 += v*v/(r*r); k1 += v*v/(r*r*r*r); if (r < m) m = r;
  }
  k0 = sqrtf(k0); k1 = sqrtf(k1);
  return k1 < 1e-9f ? -m : fmaxf(k0 * (k0 - 1.f) / k1, -m);
}
static float plate(const float *h, const float *S, const float *p) {   // polygon in the (axis0, axis1) plane, lens thickness along axis2
  float d[3] = { p[0]-h[15], p[1]-h[16], p[2]-h[17] }, v[3];
  for (int i = 0; i < 3; i++) v[i] = d[0]*h[18+i*3] + d[1]*h[19+i*3] + d[2]*h[20+i*3];
  v[2] -= h[31] * v[0] * v[0];                                          // bend
  int n = (int)h[6]; const float *s = S + (int)h[5] * ST; float D = 1e30f, sg = 1;
  for (int i = 0, j = n - 1; i < n; j = i++) {
    const float *a = s + i*ST, *b = s + j*ST;
    float ex = b[0]-a[0], ey = b[1]-a[1], wx = v[0]-a[0], wy = v[1]-a[1];
    float t = clampf((wx*ex + wy*ey) / (ex*ex + ey*ey), 0, 1), bx = wx - ex*t, by = wy - ey*t;
    D = fminf(D, bx*bx + by*by);
    int c1 = v[1] >= a[1], c2 = v[1] < b[1], c3 = ex*wy > ey*wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) sg = -sg;
  }
  D = sg * sqrtf(D);
  float th = h[27] + (h[28] - h[27]) * sqrtf(clampf(-D / h[30], 0, 1));  // rim .. centre half thickness
  float a = D, b = fabsf(v[2]) - th, o = sqrtf(fmaxf(a,0)*fmaxf(a,0) + fmaxf(b,0)*fmaxf(b,0));
  return o + fminf(fmaxf(a, b), 0);
}
static float part(const float *h, const float *S, const float *p, float *axis, float *width) {
  *axis = 0; *width = 0;
  return h[0] == 0 ? tube(h, S, p, axis, width) : h[0] == 1 ? ellipsoid(h, p) : plate(h, S, p);
}
static float field(const Field *F, const float *P, int chain) {
  float p[3] = { fabsf(P[0]), P[1], P[2] }, f = 1e3f, ax, wd;
  for (int i = 0; i < F->nh; i++) {
    const float *h = F->h + i * H; int op = (int)h[1];
    if (op == 3 || (chain >= 0 && (op || (int)h[4] != chain))) continue;   // op 3 = guide, only read by eval_part
    float bx = fmaxf(fmaxf(h[7]-p[0], p[0]-h[10]), 0), by = fmaxf(fmaxf(h[8]-p[1], p[1]-h[11]), 0), bz = fmaxf(fmaxf(h[9]-p[2], p[2]-h[12]), 0);
    float bb = sqrtf(bx*bx + by*by + bz*bz), k = h[2];
    if (op == 0) {
      if (bb * .5f > f + k) continue;                                   // part distances are first-order: keep a margin
      float d = part(h, F->st, p, &ax, &wd), m = k > 0 ? fmaxf(k - fabsf(f - d), 0) / k : 0;
      f = fminf(f, d) - m*m*k*.25f;
    } else if (op == 1) {
      if (bb * .5f > k - f) continue;                                   // max(f,-d) can only matter while -d > f-k
      float d = -part(h, F->st, p, &ax, &wd), m = k > 0 ? fmaxf(k - fabsf(f - d), 0) / k : 0;
      f = fmaxf(f, d) + m*m*k*.25f;
    } else {
      if (bb > 3*k) continue;
      part(h, F->st, p, &ax, &wd); f -= h[3] * wd / k * expf(-(ax*ax) / (k*k));
    }
  }
  return f;
}
#define PAR(n, ...) dispatch_apply(((n) + 2047) / 2048, dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^(size_t _b) { \
  for (long i = _b * 2048; i < (long)fmin((double)(n), (_b + 1) * 2048.0); i++) { __VA_ARGS__ } })

void eval_field(const float *h, int nh, const float *st, const float *P, long n, int chain, float *out) {
  Field F = { h, nh, st }; PAR(n, out[i] = field(&F, P + i*3, chain););
}
void eval_part(const float *h, int idx, const float *st, const float *P, long n, float *out, float *axis) {
  PAR(n, float p[3] = { fabsf(P[i*3]), P[i*3+1], P[i*3+2] }; float wd; out[i] = part(h + idx*H, st, p, axis + i, &wd););
}
static void grad(const Field *F, const float *p, float e, float *g) {
  static const float T[4][3] = { {1,-1,-1}, {-1,-1,1}, {-1,1,-1}, {1,1,1} };
  g[0] = g[1] = g[2] = 0;
  for (int k = 0; k < 4; k++) { float q[3] = { p[0]+e*T[k][0], p[1]+e*T[k][1], p[2]+e*T[k][2] }, f = field(F, q, -1); for (int j = 0; j < 3; j++) g[j] += f * T[k][j] / (4*e); }
}
// Move points onto the surface (Newton), at most maxd away, and return the surface normal.
void project(const float *h, int nh, const float *st, float *P, long n, int iters, float eps, float maxd, float *N) {
  Field F = { h, nh, st };
  PAR(n, float *p = P + i*3; float o[3] = { p[0], p[1], p[2] }; float g[3];
    for (int it = 0; it < iters; it++) {
      if (it != 1) grad(&F, p, eps, g); float f = field(&F, p, -1), gg = fmaxf(g[0]*g[0]+g[1]*g[1]+g[2]*g[2], .2f);
      for (int j = 0; j < 3; j++) p[j] = clampf(p[j] - f*g[j]/gg, o[j]-maxd, o[j]+maxd);
    }
    grad(&F, p, eps, g); float l = sqrtf(g[0]*g[0]+g[1]*g[1]+g[2]*g[2]) + 1e-9f;
    for (int j = 0; j < 3; j++) N[i*3+j] = g[j]/l;);
}
// Ambient occlusion from the field: 14 cosine-weighted directions, 5 steps up to maxd.
void ao(const float *h, int nh, const float *st, const float *P, const float *N, long n, float maxd, float *out) {
  Field F = { h, nh, st };
  PAR(n, const float *p = P + i*3; const float *N3 = N + i*3; float occ = 0;
    float t[3] = { fabsf(N3[1]) < .9f ? -N3[2] : 0, fabsf(N3[1]) < .9f ? 0 : N3[2], fabsf(N3[1]) < .9f ? N3[0] : -N3[1] };
    float l = sqrtf(t[0]*t[0]+t[1]*t[1]+t[2]*t[2]) + 1e-9f; for (int j = 0; j < 3; j++) t[j] /= l;
    float b[3] = { N3[1]*t[2]-N3[2]*t[1], N3[2]*t[0]-N3[0]*t[2], N3[0]*t[1]-N3[1]*t[0] };
    for (int k = 0; k < 14; k++) {
      float r = sqrtf((k + .5f) / 14), a = k * 2.399963f, c = sqrtf(1 - r*r), v = 1;
      float d[3]; for (int j = 0; j < 3; j++) d[j] = t[j]*r*cosf(a) + b[j]*r*sinf(a) + N3[j]*c;
      for (int s = 1; s <= 5; s++) { float x = maxd * s * s / 25.f; float q[3] = { p[0]+d[0]*x, p[1]+d[1]*x, p[2]+d[2]*x };
        if (q[1] < 0) { v = fminf(v, .75f); break; }                    // the ground occludes a little
        v = fminf(v, clampf(.5f + field(&F, q, -1) / (x * .5f), 0, 1)); if (v <= 0) break; }
      occ += v;
    }
    out[i] = occ / 14;);
}

static inline uint32_t hash3(int x, int y, int z) { uint32_t h = (uint32_t)x*374761393u + (uint32_t)y*668265263u + (uint32_t)z*2147483647u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2246822519u; return h ^ (h >> 13); }
static float perlin(float x, float y, float z) {
  int X = (int)floorf(x), Y = (int)floorf(y), Z = (int)floorf(z); x -= X; y -= Y; z -= Z;
  float u = x*x*x*(x*(x*6-15)+10), v = y*y*y*(y*(y*6-15)+10), w = z*z*z*(z*(z*6-15)+10), r = 0;
  for (int i = 0; i < 8; i++) {
    int a = i & 1, b = i >> 1 & 1, c = i >> 2; uint32_t h = hash3(X+a, Y+b, Z+c) % 12;
    float dx = x-a, dy = y-b, dz = z-c, p = h < 8 ? dx : dy, q = h < 4 ? dy : (h == 8 || h == 10) ? dx : dz;
    if (h >= 8 && h < 12) { p = dy; q = (h & 1) ? dz : dx; if (h >= 10) { p = dz; q = (h & 1) ? dy : dx; } }
    r += ((h & 1 ? -p : p) + (h & 2 ? -q : q)) * (a ? u : 1-u) * (b ? v : 1-v) * (c ? w : 1-w);
  }
  return r;
}
void fbm(const float *P, long n, int oct, float gain, int ridged, float *out) {
  PAR(n, float a = 1; float s = 0; float f = 1; float t = 0;
    for (int o = 0; o < oct; o++) { float v = perlin(P[i*3]*f + o*17.3f, P[i*3+1]*f + o*9.1f, P[i*3+2]*f - o*5.7f); s += a * (ridged ? 1 - 2*fabsf(v)*1.4f : v); t += a; a *= gain; f *= 2.03f; }
    out[i] = s / t;);
}
// 3D voronoi: F1, F2-F1 style true edge distance, random id per cell. jitter 0..1
void voronoi(const float *P, long n, float jitter, float *F1, float *E, float *id) {
  PAR(n, const float *p = P + i*3; int c[3]; float f[3]; for (int j = 0; j < 3; j++) { c[j] = (int)floorf(p[j]); f[j] = p[j] - c[j]; }
    float b1 = 9; float m[3] = {0,0,0}; uint32_t bid = 0; float R[27][3]; int k = 0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++, k++) {
      uint32_t h = hash3(c[0]+x, c[1]+y, c[2]+z);
      R[k][0] = x + .5f + jitter*((h & 1023)/1023.f - .5f) - f[0]; R[k][1] = y + .5f + jitter*((h >> 10 & 1023)/1023.f - .5f) - f[1]; R[k][2] = z + .5f + jitter*((h >> 20 & 1023)/1023.f - .5f) - f[2];
      float d = R[k][0]*R[k][0] + R[k][1]*R[k][1] + R[k][2]*R[k][2];
      if (d < b1) { b1 = d; bid = h; memcpy(m, R[k], 12); } }
    float e = 9; for (k = 0; k < 27; k++) { float d[3] = { R[k][0]-m[0], R[k][1]-m[1], R[k][2]-m[2] }; float l = d[0]*d[0]+d[1]*d[1]+d[2]*d[2];
      if (l > 1e-6f) e = fminf(e, .5f * ((R[k][0]+m[0])*d[0] + (R[k][1]+m[1])*d[1] + (R[k][2]+m[2])*d[2]) / sqrtf(l)); }
    F1[i] = sqrtf(b1); E[i] = e; id[i] = (hash3(bid, 7, 3) & 65535) / 65535.f;);
}
// Rasterise UV triangles: attributes A[nt*3*c] -> img[res*res*c], tri id per texel (-1 empty). v axis up in uv, row 0 = v 1 (image order).
void raster(const float *uv, const float *A, long nt, int c, int res, float *img, int *tri) {
  for (long i = 0; i < (long)res*res; i++) tri[i] = -1;
  dispatch_apply(res / 32, dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^(size_t band) {
    int r0 = band * 32, r1 = r0 + 32;
    for (int pass = 0; pass < 2; pass++) for (long t = 0; t < nt; t++) {        // pass 0 exact, pass 1 half-texel skirt
      float x[3], y[3]; for (int k = 0; k < 3; k++) { x[k] = uv[t*6+k*2]*res - .5f; y[k] = (1 - uv[t*6+k*2+1])*res - .5f; }
      float ymin = fminf(y[0], fminf(y[1], y[2])), ymax = fmaxf(y[0], fmaxf(y[1], y[2]));
      int a = (int)fmaxf(floorf(ymin), r0), b = (int)fminf(ceilf(ymax), r1 - 1); if (a > b) continue;
      int l = (int)fmaxf(floorf(fminf(x[0], fminf(x[1], x[2]))), 0), r = (int)fminf(ceilf(fmaxf(x[0], fmaxf(x[1], x[2]))), res - 1);
      float D = (x[1]-x[0])*(y[2]-y[0]) - (x[2]-x[0])*(y[1]-y[0]); if (fabsf(D) < 1e-9f) continue;
      float tol = pass ? .75f * (fabsf(x[1]-x[0]) + fabsf(y[1]-y[0]) + fabsf(x[2]-x[0]) + fabsf(y[2]-y[0])) / fabsf(D) : 0; if (tol > .5f) tol = .5f;
      for (int Y = a; Y <= b; Y++) for (int X = l; X <= r; X++) {
        long o = (long)Y*res + X; if (tri[o] >= 0) continue;
        float w1 = ((X-x[0])*(y[2]-y[0]) - (x[2]-x[0])*(Y-y[0])) / D, w2 = ((x[1]-x[0])*(Y-y[0]) - (X-x[0])*(y[1]-y[0])) / D, w0 = 1 - w1 - w2;
        if (w0 < -tol || w1 < -tol || w2 < -tol) continue;
        tri[o] = (int)t; const float *q = A + t*3*c; for (int k = 0; k < c; k++) img[o*c+k] = w0*q[k] + w1*q[c+k] + w2*q[2*c+k];
      } } });
}
// Grow filled texels outward (island padding).
void dilate(float *img, int *tri, int res, int c, int iters) {
  int *t2 = malloc(sizeof(int) * res * res);
  for (int it = 0; it < iters; it++) {
    memcpy(t2, tri, sizeof(int) * res * res);
    dispatch_apply(res, dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^(size_t y) {
      for (int x = 0; x < res; x++) { long o = (long)y*res + x; if (t2[o] >= 0) continue; int n = 0; float s[8] = {0};
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { int X = x+dx, Y = (int)y+dy; if (X < 0 || Y < 0 || X >= res || Y >= res) continue; long q = (long)Y*res + X; if (t2[q] >= 0) { n++; for (int k = 0; k < c; k++) s[k] += img[q*c+k]; } }
        if (n) { tri[o] = 0x7fffffff; for (int k = 0; k < c; k++) img[o*c+k] = s[k]/n; } } });
  }
  free(t2);
}
