// Off-GPU host for resolve/OdyFilm.dctl: defines the DCTL names the file uses, then #includes it.
// Usage: odygrade-dctl-host width height frame <params...>   (RGBA8 on stdin, RGB8 on stdout)
// <params> are the DEFINE_UI_PARAMS in file order (19 values; checkboxes 0/1, combos = enum index):
//   grainOn bleachOn vignetteOn labOn ratioOn formatOn
//   grain bleach vignette bloom halation weave flicker dust
//   gauge(0 Classic,1 8,2 16,3 35,4 65) iso(50-500) ratio(0 1.33,1 1.85,2 2.39)
//   format(0 Regular 8,1 Super 8,2 16 mm,3 Super 16,4 35 mm,5 IMAX) perfs
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

typedef unsigned int uint;
struct float3 { float x, y, z; };
static float3 make_float3(float x, float y, float z) { return {x, y, z}; }
struct Plane { int w, h; const float* data; };
#define __DEVICE__ static
#define __TEXTURE__ const Plane*
#define __CONSTANT__ static const
#define __CONSTANTREF__ const
static float _tex2D(__TEXTURE__ t, int x, int y) {
  if (x < 0 || y < 0 || x >= t->w || y >= t->h) { std::fprintf(stderr, "_tex2D out of range %d,%d\n", x, y); std::exit(3); }
  return t->data[y * t->w + x];
}
// Macros (not functions) so they do not collide with MSVC's own _hypotf etc.
#define _powf(a, b) std::pow((float)(a), (float)(b))
#define _sqrtf(a) std::sqrt((float)(a))
#define _fabs(a) std::fabs((float)(a))
#define _sinf(a) std::sin((float)(a))
#define _floorf(a) std::floor((float)(a))
#define _ceilf(a) std::ceil((float)(a))
#define _round(a) std::round((float)(a))
#define _hypotf(a, b) std::hypot((float)(a), (float)(b))
#define _fminf(a, b) std::fmin((float)(a), (float)(b))
#define _fmaxf(a, b) std::fmax((float)(a), (float)(b))
#define _clampf(a, lo, hi) std::fmin(std::fmax((float)(a), (float)(lo)), (float)(hi))
#define _saturatef(a) _clampf(a, 0.0f, 1.0f)
static int min(int a, int b) { return a < b ? a : b; }
static int max(int a, int b) { return a > b ? a : b; }
static int TIMELINE_FRAME_INDEX = 1;

// DEFINE_UI_PARAMS declares a global and registers it so main() can fill it in file order.
static std::vector<float*> g_floats;
static std::vector<int*> g_ints;
static std::vector<bool> g_isFloat;
struct Reg {
  explicit Reg(float* p) { g_floats.push_back(p); g_ints.push_back(nullptr); g_isFloat.push_back(true); }
  explicit Reg(int* p) { g_floats.push_back(nullptr); g_ints.push_back(p); g_isFloat.push_back(false); }
};
#define DCTLUI_SLIDER_FLOAT_T float
#define DCTLUI_SLIDER_INT_T int
#define DCTLUI_CHECK_BOX_T int
#define DCTLUI_COMBO_BOX_T int
#define DEFINE_UI_PARAMS(name, label, type, def, ...) static type##_T name = def; static Reg name##_reg(&name);

#include "../OdyFilm.dctl"

int main(int argc, char** argv) {
  const int count = (int)g_isFloat.size();
  if (argc != 4 + count) { std::fprintf(stderr, "expected width height frame and %d params\n", count); return 2; }
  const int w = std::atoi(argv[1]), h = std::atoi(argv[2]);
  TIMELINE_FRAME_INDEX = std::atoi(argv[3]);
  if (w <= 0 || h <= 0 || w > 16384 || h > 16384) { std::fprintf(stderr, "bad size\n"); return 2; }
  for (int i = 0; i < count; i++) {
    if (g_isFloat[i]) *g_floats[i] = (float)std::atof(argv[4 + i]); else *g_ints[i] = std::atoi(argv[4 + i]);
  }
#ifdef _WIN32
  _setmode(_fileno(stdin), _O_BINARY);
  _setmode(_fileno(stdout), _O_BINARY);
#endif
  const size_t n = (size_t)w * h;
  std::vector<unsigned char> in(n * 4), out(n * 3);
  if (std::fread(in.data(), 1, in.size(), stdin) != in.size()) { std::fprintf(stderr, "short RGBA8 input\n"); return 2; }
  std::vector<float> planes[3];
  for (int c = 0; c < 3; c++) { planes[c].resize(n); for (size_t i = 0; i < n; i++) planes[c][i] = in[i * 4 + c] / 255.0f; }
  const Plane r{w, h, planes[0].data()}, g{w, h, planes[1].data()}, b{w, h, planes[2].data()};
  // Rows are independent (the DCTL only reads the input planes), so split them across threads.
  auto rows = [&](int y0, int step) {
    for (int y = y0; y < h; y += step) for (int x = 0; x < w; x++) {
      const float3 v = transform(w, h, x, y, &r, &g, &b);
      const float rgb[3] = {v.x, v.y, v.z};
      for (int c = 0; c < 3; c++) out[((size_t)y * w + x) * 3 + c] = (unsigned char)std::lround(std::fmin(std::fmax(rgb[c], 0.0f), 1.0f) * 255.0f);
    }
  };
  const int threads = (int)std::max(1u, std::thread::hardware_concurrency());
  std::vector<std::thread> pool;
  for (int t = 0; t < threads; t++) pool.emplace_back(rows, t, threads);
  for (auto& t : pool) t.join();
  std::fwrite(out.data(), 1, out.size(), stdout);
  return 0;
}
