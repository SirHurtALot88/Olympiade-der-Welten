// @ts-check
/**
 * FDLIBM-NACHBILDUNG FUER DIE ARENA-ENGINE (29.12.): atan, atan2, asin, acos, exp, log, log2, expm1, tanh, tan, hypot.
 *
 * Diese Funktionen rechnet Node 22 mit fdlibm (V8 src/base/ieee754.cc); neuere Chromium-Versionen runden sie im letzten Bit
 * anders (gemessen gegen Chromium 159: atan2 21 %, exp 8 %, log 4 %). Ein Bit genuegt, damit ein TDM-Gefecht anders ausgeht.
 * Die Engine rechnet deshalb in Browser UND Node mit dieser Fassung; der Buchungsweg (Node) bleibt damit bitgleich zu vorher.
 * Nur + - * / Math.sqrt und Bit-Zugriffe (IEEE-754-genau, ueberall gleich). `tests/arena-engine-mathe.test.ts` vergleicht gegen Node.
 *
 * Lizenz: fdlibm, Copyright (C) 1993-2004 Sun Microsystems, Inc. -- "Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice is preserved."
 */

const puffer = new ArrayBuffer(8);
const f64 = new Float64Array(puffer);
const u32 = new Uint32Array(puffer);
f64[0] = 1;
const HOCH = u32[1] === 0x3ff00000 ? 1 : 0;
const NIEDRIG = 1 - HOCH;

/** @param {number} x */
function hi(x) {
  f64[0] = x;
  return u32[HOCH] | 0;
}
/** @param {number} x */
function lo(x) {
  f64[0] = x;
  return u32[NIEDRIG] >>> 0;
}
/** @param {number} h @param {number} l */
function doppel(h, l) {
  u32[HOCH] = h >>> 0;
  u32[NIEDRIG] = l >>> 0;
  return f64[0];
}
/** @param {number} x @param {number} h */
function mitHoch(x, h) {
  return doppel(h, lo(x));
}
/** @param {number} x */
function ohneNiedrig(x) {
  return doppel(hi(x), 0);
}

const ATANHI = [4.6364760900080609352e-1, 7.85398163397448278999e-1, 9.8279372324732905408e-1, 1.57079632679489655800];
const ATANLO = [2.2698777452961687092e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [
  3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.1111110405462355788e-1,
  9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2,
  4.97687799461593236017e-2, -3.6531572744216915527e-2, 1.62858201153657823623e-2,
];

/** @param {number} x */
export function atan(x) {
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  let id;
  if (ix >= 0x44100000) {
    if (ix > 0x7ff00000 || (ix === 0x7ff00000 && lo(x) !== 0)) return x + x;
    return hx > 0 ? ATANHI[3] + ATANLO[3] : -ATANHI[3] - ATANLO[3];
  }
  if (ix < 0x3fdc0000) {
    if (ix < 0x3e400000) return x;
    id = -1;
  } else {
    x = Math.abs(x);
    if (ix < 0x3ff30000) {
      if (ix < 0x3fe60000) {
        id = 0;
        x = (2.0 * x - 1) / (2 + x);
      } else {
        id = 1;
        x = (x - 1) / (x + 1);
      }
    } else if (ix < 0x40038000) {
      id = 2;
      x = (x - 1.5) / (1 + 1.5 * x);
    } else {
      id = 3;
      x = -1.0 / x;
    }
  }
  const z = x * x;
  const w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  if (id < 0) return x - x * (s1 + s2);
  const r = ATANHI[id] - (x * (s1 + s2) - ATANLO[id] - x);
  return hx < 0 ? -r : r;
}

const PI_O_4 = 7.8539816339744827900e-1;
const PI_O_2 = 1.5707963267948965580;
const PI = 3.1415926535897931160;
const PI_LO = 1.2246467991473531772e-16;

/** @param {number} y @param {number} x */
export function atan2(y, x) {
  if (Number.isNaN(x) || Number.isNaN(y)) return x + y;
  const hx = hi(x);
  const lx = lo(x);
  const ix = hx & 0x7fffffff;
  const hy = hi(y);
  const ly = lo(y);
  const iy = hy & 0x7fffffff;
  if (x === 1) return atan(y);
  const m = ((hy >> 31) & 1) | ((hx >> 30) & 2);
  if ((iy | ly) === 0) {
    if (m === 0 || m === 1) return y;
    return m === 2 ? PI : -PI;
  }
  if ((ix | lx) === 0) return hy < 0 ? -PI_O_2 : PI_O_2;
  if (ix === 0x7ff00000) {
    if (iy === 0x7ff00000) return [PI_O_4, -PI_O_4, 3.0 * PI_O_4, -3.0 * PI_O_4][m];
    return [0, -0, PI, -PI][m];
  }
  if (iy === 0x7ff00000) return hy < 0 ? -PI_O_2 : PI_O_2;
  const k = (iy - ix) >> 20;
  let z;
  let mm = m;
  if (k > 60) {
    z = PI_O_2 + 0.5 * PI_LO;
    mm &= 1;
  } else if (hx < 0 && k < -60) z = 0.0;
  else z = atan(Math.abs(y / x));
  switch (mm) {
    case 0:
      return z;
    case 1:
      return -z;
    case 2:
      return PI - (z - PI_LO);
    default:
      return z - PI_LO - PI;
  }
}

const PIO2_HI = 1.57079632679489655800;
const PIO2_LO = 6.12323399573676603587e-17;
const PIO4_HI = 7.85398163397448278999e-1;
const PS = [1.66666666666666657415e-1, -3.25565818622400915405e-1, 2.01212532134862925881e-1, -4.00555345006794114027e-2, 7.91534994289814532176e-4, 3.47933107596021167570e-5];
const QS = [-2.40339491173441421878, 2.02094576023350569471, -6.88283971605453293030e-1, 7.70381505559019352791e-2];
/** @param {number} t */
function asinPoly(t) {
  const p = t * (PS[0] + t * (PS[1] + t * (PS[2] + t * (PS[3] + t * (PS[4] + t * PS[5])))));
  const q = 1 + t * (QS[0] + t * (QS[1] + t * (QS[2] + t * QS[3])));
  return p / q;
}

/** @param {number} x */
export function asin(x) {
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (((ix - 0x3ff00000) | lo(x)) === 0) return x * PIO2_HI + x * PIO2_LO;
    return NaN;
  }
  if (ix < 0x3fe00000) {
    if (ix < 0x3e400000) return x;
    const t = x * x;
    return x + x * asinPoly(t);
  }
  let w = 1 - Math.abs(x);
  let t = w * 0.5;
  let r = asinPoly(t);
  const s = Math.sqrt(t);
  if (ix >= 0x3fef3333) {
    t = PIO2_HI - (2.0 * (s + s * r) - PIO2_LO);
  } else {
    w = ohneNiedrig(s);
    const c = (t - w * w) / (s + w);
    const p = 2.0 * s * r - (PIO2_LO - 2.0 * c);
    const q = PIO4_HI - 2.0 * w;
    t = PIO4_HI - (p - q);
  }
  return hx > 0 ? t : -t;
}

/** @param {number} x */
export function acos(x) {
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (((ix - 0x3ff00000) | lo(x)) === 0) return hx > 0 ? 0 : PI + 2.0 * PIO2_LO;
    return NaN;
  }
  if (ix < 0x3fe00000) {
    if (ix <= 0x3c600000) return PIO2_HI + PIO2_LO;
    const r = asinPoly(x * x);
    return PIO2_HI - (x - (PIO2_LO - x * r));
  }
  if (hx < 0) {
    const z = (1 + x) * 0.5;
    const s = Math.sqrt(z);
    const w = asinPoly(z) * s - PIO2_LO;
    return PI - 2.0 * (s + w);
  }
  const z = (1 - x) * 0.5;
  const s = Math.sqrt(z);
  const df = ohneNiedrig(s);
  const c = (z - df * df) / (s + df);
  const w = asinPoly(z) * s + c;
  return 2.0 * (df + w);
}

const LN2_HI = 6.93147180369123816490e-1;
const LN2_LO = 1.90821492927058770002e-10;
const INVLN2 = 1.44269504088896338700;
const O_SCHWELLE = 7.09782712893383973877e2;
const P1 = 1.66666666666666019037e-1;
const P2 = -2.77777777770155933842e-3;
const P3 = 6.61375632143793436117e-5;
const P4 = -1.65339022054652515390e-6;
const P5 = 4.13813679705723846039e-8;
const E = 2.718281828459045;
const ZWEI_HOCH_1023 = 8.98846567431158e307;
const TWOM1000 = 9.33263618503218878990e-302;

/** @param {number} x */
export function exp(x) {
  let hx = hi(x);
  const xsb = (hx >>> 31) & 1;
  hx &= 0x7fffffff;
  if (hx >= 0x40862e42) {
    if (hx >= 0x7ff00000) {
      if (((hx & 0xfffff) | lo(x)) !== 0) return x + x;
      return xsb === 0 ? x : 0.0;
    }
    if (x > O_SCHWELLE) return Infinity;
    if (x < -7.45133219101941108420e2) return 0;
  }
  let h = 0;
  let l = 0;
  let k = 0;
  if (hx > 0x3fd62e42) {
    if (hx < 0x3ff0a2b2) {
      if (x === 1.0) return E;
      h = x - (xsb ? -LN2_HI : LN2_HI);
      l = xsb ? -LN2_LO : LN2_LO;
      k = 1 - xsb - xsb;
    } else {
      k = (INVLN2 * x + (xsb ? -0.5 : 0.5)) | 0;
      h = x - k * LN2_HI;
      l = k * LN2_LO;
    }
    x = h - l;
  } else if (hx < 0x3e300000) {
    return 1 + x;
  }
  const t = x * x;
  const zweiK = k >= -1021 ? doppel(0x3ff00000 + (k << 20), 0) : doppel(0x3ff00000 + ((k + 1000) << 20), 0);
  const c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  if (k === 0) return 1 - ((x * c) / (c - 2.0) - x);
  const y = 1 - (l - (x * c) / (2.0 - c) - h);
  if (k >= -1021) {
    if (k === 1024) return y * 2.0 * ZWEI_HOCH_1023;
    return y * zweiK;
  }
  return y * zweiK * TWOM1000;
}

const TWO54 = 1.80143985094819840000e16;
const LG1 = 6.666666666666735130e-1;
const LG2 = 3.999999999940941908e-1;
const LG3 = 2.857142874366239149e-1;
const LG4 = 2.222219843214978396e-1;
const LG5 = 1.818357216161805012e-1;
const LG6 = 1.531383769920937332e-1;
const LG7 = 1.479819860511658591e-1;

/** @param {number} x */
export function log(x) {
  let hx = hi(x);
  const lx = lo(x);
  let k = 0;
  if (hx < 0x00100000) {
    if (((hx & 0x7fffffff) | lx) === 0) return -Infinity;
    if (hx < 0) return NaN;
    k -= 54;
    x *= TWO54;
    hx = hi(x);
  }
  if (hx >= 0x7ff00000) return x + x;
  k += (hx >> 20) - 1023;
  hx &= 0x000fffff;
  let i = (hx + 0x95f64) & 0x100000;
  x = mitHoch(x, hx | (i ^ 0x3ff00000));
  k += i >> 20;
  const f = x - 1.0;
  if ((0x000fffff & (2 + hx)) < 3) {
    if (f === 0) return k === 0 ? 0 : k * LN2_HI + k * LN2_LO;
    const R = f * f * (0.5 - 0.33333333333333333 * f);
    return k === 0 ? f - R : k * LN2_HI - (R - k * LN2_LO - f);
  }
  const s = f / (2.0 + f);
  const dk = k;
  const z = s * s;
  i = hx - 0x6147a;
  const w = z * z;
  const j = 0x6b851 - hx;
  const t1 = w * (LG2 + w * (LG4 + w * LG6));
  const t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
  i |= j;
  const R = t2 + t1;
  if (i > 0) {
    const hfsq = 0.5 * f * f;
    if (k === 0) return f - (hfsq - s * (hfsq + R));
    return dk * LN2_HI - (hfsq - (s * (hfsq + R) + dk * LN2_LO) - f);
  }
  if (k === 0) return f - s * (f - R);
  return dk * LN2_HI - (s * (f - R) - dk * LN2_LO - f);
}

/** log2 ueber fdlibm-log; V8 nimmt hier die glibc des Systems, deshalb eine eigene, ueberall gleiche Formel. @param {number} x */
export function log2(x) {
  return log(x) / Math.LN2;
}

const Q1 = -3.33333333333331316428e-2;
const Q2 = 1.58730158725481460165e-3;
const Q3 = -7.93650757867487942473e-5;
const Q4 = 4.00821782732936239552e-6;
const Q5 = -2.01099218183624371326e-7;

/** @param {number} x */
export function expm1(x) {
  let y;
  let h;
  let l;
  let c = 0;
  let k;
  let hx = hi(x);
  const xsb = hx & 0x80000000;
  hx &= 0x7fffffff;
  if (hx >= 0x4043687a) {
    if (hx >= 0x40862e42) {
      if (hx >= 0x7ff00000) {
        if (((hx & 0xfffff) | lo(x)) !== 0) return x + x;
        return xsb === 0 ? x : -1.0;
      }
      if (x > O_SCHWELLE) return Infinity;
    }
    if (xsb !== 0) return -1.0;
  }
  if (hx > 0x3fd62e42) {
    if (hx < 0x3ff0a2b2) {
      if (xsb === 0) {
        h = x - LN2_HI;
        l = LN2_LO;
        k = 1;
      } else {
        h = x + LN2_HI;
        l = -LN2_LO;
        k = -1;
      }
    } else {
      k = (INVLN2 * x + (xsb === 0 ? 0.5 : -0.5)) | 0;
      const t = k;
      h = x - t * LN2_HI;
      l = t * LN2_LO;
    }
    x = h - l;
    c = h - x - l;
  } else if (hx < 0x3c900000) {
    return x;
  } else k = 0;
  const hfx = 0.5 * x;
  const hxs = x * hfx;
  const r1 = 1 + hxs * (Q1 + hxs * (Q2 + hxs * (Q3 + hxs * (Q4 + hxs * Q5))));
  let t = 3.0 - r1 * hfx;
  let e = hxs * ((r1 - t) / (6.0 - x * t));
  if (k === 0) return x - (x * e - hxs);
  const zweiK = doppel(0x3ff00000 + (k << 20), 0);
  e = x * (e - c) - c;
  e -= hxs;
  if (k === -1) return 0.5 * (x - e) - 0.5;
  if (k === 1) {
    if (x < -0.25) return -2.0 * (e - (x + 0.5));
    return 1 + 2.0 * (x - e);
  }
  if (k <= -2 || k > 56) {
    y = 1 - (e - x);
    if (k === 1024) y = y * 2.0 * ZWEI_HOCH_1023;
    else y *= zweiK;
    return y - 1;
  }
  if (k < 20) {
    t = doppel(0x3ff00000 - (0x200000 >> k), 0);
    y = t - (e - x);
    y *= zweiK;
  } else {
    t = doppel((0x3ff - k) << 20, 0);
    y = x - (e + t);
    y += 1;
    y *= zweiK;
  }
  return y;
}

/** @param {number} x */
export function tanh(x) {
  const jx = hi(x);
  const ix = jx & 0x7fffffff;
  if (ix >= 0x7ff00000) return jx >= 0 ? 1 / x + 1 : 1 / x - 1;
  let z;
  if (ix < 0x40360000) {
    if (ix < 0x3e300000) return x;
    if (ix >= 0x3ff00000) {
      const t = expm1(2 * Math.abs(x));
      z = 1 - 2 / (t + 2);
    } else {
      const t = expm1(-2 * Math.abs(x));
      z = -t / (t + 2);
    }
  } else z = 1;
  return jx >= 0 ? z : -z;
}

const T = [
  3.33333333333334091986e-1, 1.33333333333201242699e-1, 5.39682539762260521972e-2, 2.18694882948595424599e-2,
  8.86323982359930005737e-3, 3.59207910759131235356e-3, 1.45620945432529025516e-3, 5.88041240820264096874e-4,
  2.46463134818469906812e-4, 7.81794442939557092300e-5, 7.14072491382608190305e-5, -1.85586374855275456654e-5,
  2.59073051863633712884e-5,
];
const PIO4 = 7.85398163397448278999e-1;
const PIO4LO = 3.06161699786838301793e-17;

/** Kern von tan auf [-pi/4, pi/4]; `iy` 1 = tan, -1 = -1/tan. @param {number} x @param {number} y @param {number} iy */
function kernelTan(x, y, iy) {
  let z;
  let w;
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  if (ix < 0x3e300000) {
    if ((x | 0) === 0) {
      if ((ix | lo(x) | (iy + 1)) === 0) return 1 / Math.abs(x);
      if (iy === 1) return x;
      w = x + y;
      const z2 = ohneNiedrig(w);
      const v2 = y - (z2 - x);
      const a2 = -1 / w;
      const t2 = ohneNiedrig(a2);
      const s2 = 1 + t2 * z2;
      return t2 + a2 * (s2 + t2 * v2);
    }
  }
  if (ix >= 0x3fe59428) {
    if (hx < 0) {
      x = -x;
      y = -y;
    }
    z = PIO4 - x;
    w = PIO4LO - y;
    x = z + w;
    y = 0.0;
  }
  z = x * x;
  w = z * z;
  let r = T[1] + w * (T[3] + w * (T[5] + w * (T[7] + w * (T[9] + w * T[11]))));
  let v = z * (T[2] + w * (T[4] + w * (T[6] + w * (T[8] + w * (T[10] + w * T[12])))));
  let s = z * x;
  r = y + z * (s * (r + v) + y);
  r += T[0] * s;
  w = x + r;
  if (ix >= 0x3fe59428) {
    v = iy;
    return (1 - ((hx >> 30) & 2)) * (v - 2.0 * (x - ((w * w) / (w + v) - r)));
  }
  if (iy === 1) return w;
  z = ohneNiedrig(w);
  v = r - (z - x);
  const a = -1.0 / w;
  const t = ohneNiedrig(a);
  s = 1.0 + t * z;
  return t + a * (s + t * v);
}

/** tan; die Engine ruft es nur mit kleinen Winkeln auf (Reduktion nach Cody-Waite reicht, |x| < 1e5). @param {number} x */
export function tan(x) {
  const ix = hi(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kernelTan(x, 0, 1);
  if (ix >= 0x7ff00000) return x - x;
  const n = Math.round(x * 6.36619772367581382433e-1);
  let r = x - n * 1.57079632673412561417;
  let w = n * 6.07710050650619224932e-11;
  let y0 = r - w;
  const j = ix >> 20;
  if (j - ((hi(y0) >> 20) & 0x7ff) > 16) {
    let t = r;
    w = n * 6.07710050630396597660e-11;
    r = t - w;
    w = n * 2.02226624879595063154e-21 - (t - r - w);
    y0 = r - w;
    if (j - ((hi(y0) >> 20) & 0x7ff) > 49) {
      t = r;
      w = n * 2.02226624871116645580e-21;
      r = t - w;
      w = n * 8.47842766036889956997e-32 - (t - r - w);
      y0 = r - w;
    }
  }
  const y1 = r - y0 - w;
  return kernelTan(y0, y1, 1 - ((n & 1) << 1));
}

/** Wie V8s Math.hypot: Maximum herausziehen, Quadrate mit Kahan-Ausgleich summieren. @param {...number} werte */
export function hypot(...werte) {
  const n = werte.length;
  let max = 0;
  let unendlich = false;
  let nan = false;
  const betraege = new Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = Math.abs(Number(werte[i]));
    betraege[i] = a;
    if (a === Infinity) unendlich = true;
    else if (a !== a) nan = true;
    else if (a > max) max = a;
  }
  if (unendlich) return Infinity;
  if (nan) return NaN;
  if (max === 0) return 0;
  let summe = 0;
  let ausgleich = 0;
  for (let i = 0; i < n; i += 1) {
    const q = betraege[i] / max;
    const s = q * q - ausgleich;
    const vor = summe + s;
    ausgleich = vor - summe - s;
    summe = vor;
  }
  return Math.sqrt(summe) * max;
}
