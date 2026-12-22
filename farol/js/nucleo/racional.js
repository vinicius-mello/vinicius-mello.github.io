// Números racionais exatos (BigInt), usados pelos motores do núcleo.

function mdc(a        , b        )         {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

export class Racional {
           num        ;
           den        ;

  constructor(num                 , den                  = 1n) {
    let n = BigInt(num);
    let d = BigInt(den);
    if (d === 0n) throw new RangeError("denominador zero");
    if (d < 0n) { n = -n; d = -d; }
    const g = mdc(n, d) || 1n;
    this.num = n / g;
    this.den = d / g;
  }

  static          ZERO = new Racional(0n);
  static          UM = new Racional(1n);

  soma(o          )           { return new Racional(this.num * o.den + o.num * this.den, this.den * o.den); }
  sub(o          )           { return new Racional(this.num * o.den - o.num * this.den, this.den * o.den); }
  mul(o          )           { return new Racional(this.num * o.num, this.den * o.den); }
  div(o          )           { return new Racional(this.num * o.den, this.den * o.num); }
  neg()           { return new Racional(-this.num, this.den); }
  get sinal()             { return this.num === 0n ? 0 : this.num > 0n ? 1 : -1; }
  ehZero()          { return this.num === 0n; }
  igual(o          )          { return this.num === o.num && this.den === o.den; }
  toString()         { return this.den === 1n ? `${this.num}` : `${this.num}/${this.den}`; }
}

export const r = (n                 , d                  = 1n) => new Racional(n, d);
