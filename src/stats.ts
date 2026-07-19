export class RunningStats {
  private n = 0;
  private meanValue = 0;
  private m2 = 0; // sum of squared deviations from the mean
  private ewma: number | null = null;
  private readonly ewmaAlpha: number;

  constructor(ewmaAlpha = 0.2) {
    if (ewmaAlpha <= 0 || ewmaAlpha > 1) {
      throw new RangeError("ewmaAlpha must be in (0, 1]");
    }
    this.ewmaAlpha = ewmaAlpha;
  }

  /* Feed new sample into the running statistics. */
  update(value: number): void {
    this.n += 1;
    const delta = value - this.meanValue;
    this.meanValue += delta / this.n;
    const delta2 = value - this.meanValue;
    this.m2 += delta * delta2;

    this.ewma = this.ewma === null ? value : this.ewmaAlpha * value + (1 - this.ewmaAlpha) * this.ewma;
  }

  get count(): number {
    return this.n;
  }

  get mean(): number {
    return this.meanValue;
  }

  /* Population variance, returns 0 until at least 2 samples have been seen */
  get variance(): number {
    return this.n < 2 ? 0 : this.m2 / this.n;
  }

  get stdDev(): number {
    return Math.sqrt(this.variance);
  }

  get exponentialMovingAverage(): number | null {
    return this.ewma;
  }

  zScore(value: number): number {
    if (this.n < 2 || this.stdDev === 0) return 0;
    return (value - this.mean) / this.stdDev;
  }

  toJSON() {
    return {
      count: this.n,
      mean: this.meanValue,
      stdDev: this.stdDev,
      ewma: this.ewma,
    };
  }
}
