// Use the same interpolation as the rendered car. Sum distance per physics
// step so bends, reverse, and slow frames all count the actual path travelled.
export class Speedometer {
  private total = 0;
  private segment = 0;
  private last = 0;
  private reading = 0;

  advance(x: number, z: number, nextX: number, nextZ: number) {
    this.segment = Math.hypot(nextX - x, nextZ - z);
    this.total += this.segment;
  }

  sample(alpha: number, seconds: number) {
    if (seconds <= 0) return this.reading;
    const visible = this.total - (1 - alpha) * this.segment;
    this.reading = Math.max(0, visible - this.last) / seconds;
    this.last = visible;
    return this.reading;
  }
}
