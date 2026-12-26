/**
 * Sand on a vibrating metal plate. When a plate rings, sand leaves the parts
 * that move and gathers along the lines that stay still. Each sound has its
 * own set of still lines, known as a Chladni figure.
 */

const GRAINS = 620;
const EDGE = 0.05;

export class Sand {
  /** The figure to gather into, or null to lie scattered. */
  figure: [number, number, 1 | -1] | null = null;
  /** How hard the plate is shaking, from 0 to 1. */
  energy = 0;

  private readonly x = new Float32Array(GRAINS);
  private readonly y = new Float32Array(GRAINS);
  private readonly homeX = new Float32Array(GRAINS);
  private readonly homeY = new Float32Array(GRAINS);
  private readonly ctx: CanvasRenderingContext2D;
  private settledFrames = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly calm: boolean) {
    this.ctx = canvas.getContext('2d')!;
    this.scatter();
    this.x.set(this.homeX);
    this.y.set(this.homeY);
  }

  resize(): void {
    const size = Math.round(this.canvas.clientWidth * Math.min(devicePixelRatio, 2));
    if (this.canvas.width !== size) this.canvas.width = this.canvas.height = size;
    this.wake();
  }

  strike(level: number): void {
    this.energy = Math.max(this.energy, level);
    this.wake();
  }

  show(figure: Sand['figure']): void {
    if (this.figure && !figure) this.scatter();
    this.figure = figure;
    this.wake();
  }

  wake(): void {
    this.settledFrames = 0;
  }

  frame(color: string): void {
    // Sand that has stopped moving doesn't need to be drawn again.
    if (this.settledFrames > 90) return;
    this.settledFrames++;
    const pull = this.calm ? 1 : 0.14;
    const shake = this.calm ? 0 : this.energy * 0.022;
    for (let i = 0; i < GRAINS; i++) {
      if (this.figure) this.gather(i, pull);
      else {
        this.x[i] += (this.homeX[i] - this.x[i]) * pull;
        this.y[i] += (this.homeY[i] - this.y[i]) * pull;
      }
      this.x[i] = clamp(this.x[i] + (Math.random() - 0.5) * shake);
      this.y[i] = clamp(this.y[i] + (Math.random() - 0.5) * shake);
    }
    this.energy *= 0.9;
    this.draw(color);
  }

  /** Steps a grain towards the nearest still line. */
  private gather(i: number, pull: number): void {
    const [n, m, sign] = this.figure!;
    const a = n * Math.PI;
    const b = m * Math.PI;
    const x = this.x[i];
    const y = this.y[i];
    const height = Math.cos(a * x) * Math.cos(b * y) + sign * Math.cos(b * x) * Math.cos(a * y);
    const slopeX = -a * Math.sin(a * x) * Math.cos(b * y) - sign * b * Math.sin(b * x) * Math.cos(a * y);
    const slopeY = -b * Math.cos(a * x) * Math.sin(b * y) - sign * a * Math.cos(b * x) * Math.sin(a * y);
    const scale = (pull * height) / (slopeX * slopeX + slopeY * slopeY + 2);
    this.x[i] = clamp(x - slopeX * scale);
    this.y[i] = clamp(y - slopeY * scale);
  }

  private scatter(): void {
    for (let i = 0; i < GRAINS; i++) {
      this.homeX[i] = EDGE + Math.random() * (1 - 2 * EDGE);
      this.homeY[i] = EDGE + Math.random() * (1 - 2 * EDGE);
    }
  }

  private draw(color: string): void {
    const size = this.canvas.width;
    const grain = Math.max(1, size / 110);
    this.ctx.clearRect(0, 0, size, size);
    this.ctx.fillStyle = color;
    for (let i = 0; i < GRAINS; i++) this.ctx.fillRect(this.x[i] * size, this.y[i] * size, grain, grain);
  }
}

function clamp(value: number): number {
  return Math.min(1 - EDGE, Math.max(EDGE, value));
}
