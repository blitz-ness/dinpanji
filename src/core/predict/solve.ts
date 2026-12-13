/** Solves a x = b for a small dense system by Gauss-Jordan elimination with partial pivoting; a and b are changed. */
export function solve(a: number[][], b: number[]): number[] {
  const k = b.length;
  for (let c = 0; c < k; c++) {
    let pivot = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(a[r]![c]!) > Math.abs(a[pivot]![c]!)) pivot = r;
    [a[c], a[pivot]] = [a[pivot]!, a[c]!];
    [b[c], b[pivot]] = [b[pivot]!, b[c]!];
    const p = a[c]![c]!;
    if (Math.abs(p) < 1e-9) continue;
    for (let j = c; j < k; j++) a[c]![j]! /= p;
    b[c]! /= p;
    for (let r = 0; r < k; r++) {
      if (r === c) continue;
      const f = a[r]![c]!;
      if (f === 0) continue;
      for (let j = c; j < k; j++) a[r]![j]! -= f * a[c]![j]!;
      b[r]! -= f * b[c]!;
    }
  }
  return b;
}
