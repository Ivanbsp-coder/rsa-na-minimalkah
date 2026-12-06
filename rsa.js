(() => {
  'use strict';

  const primes = [2, 3, 5, 7, 11, 13];

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      [a, b] = [b, a % b];
    }
    return a;
  }

  function powMod(base, exponent, modulus) {
    let result = 1 % modulus;
    let factor = ((base % modulus) + modulus) % modulus;
    while (exponent > 0) {
      if (exponent % 2 === 1) result = (result * factor) % modulus;
      factor = (factor * factor) % modulus;
      exponent = Math.floor(exponent / 2);
    }
    return result;
  }

  function analyze(p, q, e) {
    const n = p * q;
    const phi = (p - 1) * (q - 1);
    const L = phi / gcd(p - 1, q - 1);
    const valid = gcd(e, L) === 1;
    let d = null;
    if (valid) {
      for (let k = 1; k < L; k++) {
        if ((e * k) % L === 1) {
          d = k;
          break;
        }
      }
    }
    const rows = Array.from({ length: p }, (_, a) => powMod(a, e, p));
    const cols = Array.from({ length: q }, (_, b) => powMod(b, e, q));
    return { n, L, phi, d, valid, factor: gcd(e, n), rows, cols };
  }

  function board(p, q) {
    const cells = Array.from({ length: p }, () => Array(q));
    for (let x = 0; x < p * q; x++) {
      cells[x % p][x % q] = x;
    }
    return cells;
  }

  function classify(x, e, n) {
    const c = powMod(x, e, n);
    if (c === x) return 'fixed';
    if (powMod(c, e, n) === x) return 'pair';
    return 'long';
  }

  globalThis.RSA = { primes, gcd, powMod, analyze, board, classify };
})();
