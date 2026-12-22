export type CocoMood = 'idle' | 'listening' | 'thinking' | 'happy' | 'oops' | 'sleepy' | 'reading' | 'flying';
export type CocoTrigger = 'correct' | 'combo' | 'wrong' | 'hello' | 'point' | 'stamp' | 'finish' | 'tapped' | 'fly' | 'land'
  | 'tilt' | 'look' | 'ruffle' | 'scratch';
export interface CocoOptions {
  /** Coco's height in CSS pixels (default 160). The canvas is larger, to leave room for wings and jumps. */
  size?: number;
  /** Address of coco.webp. Default: next to coco.js. */
  src?: string;
  mood?: CocoMood; facing?: 'left' | 'right';
  /** true/false forces the calm version on or off. Default: follows the device's reduce-motion setting. */
  calm?: boolean;
  /** Tap or click plays 'tapped' (default true). */
  tap?: boolean;
  /** Head tilts, ruffles and so on now and then while idle (default true). */
  idleExtras?: boolean;
  autoplay?: boolean; label?: string; crossOrigin?: string; random?: () => number;
}
declare class Coco {
  static create(element: HTMLElement, options?: CocoOptions): Promise<Coco>;
  static src: string; static readonly moods: CocoMood[]; static readonly triggers: CocoTrigger[];
  readonly canvas: HTMLCanvasElement;
  mood: CocoMood; talking: boolean;
  /** 0 to 100. null lets Coco move his beak in his own rhythm. */
  mouthOpen: number | null;
  /** -100 (behind him) to 100 (ahead) */ lookX: number;
  /** -100 (down) to 100 (up) */ lookY: number;
  calm: boolean;
  trigger(name: CocoTrigger, options?: { side?: 'left' | 'right'; seconds?: number; hold?: boolean }): Promise<'done' | 'stopped'>;
  release(): void;
  wear(item: 'backpack' | 'sunglasses', on?: boolean): void;
  follow(node: AudioNode): () => void;
  on(event: 'start' | 'end' | 'mood', handler: (name: string) => void): () => void;
  resize(size: number): void; update(seconds: number): void; draw(): void; destroy(): void;
}
export default Coco;
