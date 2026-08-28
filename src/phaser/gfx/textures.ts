import Phaser from 'phaser';
import type { EventKind, LandmarkKind } from '@/core/types';

/**
 * Tous les visuels du jeu sont dessines a l'execution, pixel par pixel.
 * Ce sont des placeholders : remplacer ce module par un chargement d'atlas PNG
 * ne demande aucun changement dans les scenes, seules les cles comptent.
 */

export const TILE_SIZE = 16;
export const SPRITE_SIZE = 16;
export const LANDMARK_SIZE = 32;
export const ICON_SIZE = 16;

export const TEX = {
  tiles: 'tex-tiles',
  firefly: 'tex-firefly',
  companion: 'tex-companion',
  glow: 'tex-glow',
  pathDot: 'tex-path-dot',
} as const;

export const landmarkKey = (kind: LandmarkKind) => `tex-landmark-${kind}`;
export const eventIconKey = (kind: EventKind) => `tex-event-${kind}`;

/** Indices de tuiles du tileset genere. */
export const TILE = {
  grass: 0,
  grassTuft: 1,
  dirt: 2,
  moss: 3,
  water: 4,
  stone: 5,
  fern: 6,
  shadow: 7,
} as const;

export const TILE_COUNT = 8;

const PALETTE = {
  grassDark: '#1b3a24',
  grassMid: '#245231',
  grassLight: '#2f6b3d',
  dirtDark: '#3a2a1c',
  dirtMid: '#4d3826',
  dirtLight: '#63492f',
  water: '#1d4a5c',
  waterLight: '#2f7089',
  stone: '#3f4650',
  stoneLight: '#59616d',
  bark: '#3a2618',
  barkLight: '#4d3421',
  leaf: '#1f4d2b',
  leafLight: '#2d6b39',
  bodyDark: '#241c14',
  bodyMid: '#3a2e20',
  wing: '#b9d9e8',
  glowOuter: '#7fc244',
  glowMid: '#bff05e',
  glowCore: '#f4ffb0',
  white: '#f2f5ee',
  red: '#b8433a',
  blue: '#4a7fb5',
  gold: '#d8a441',
  shadow: '#0a1410',
} as const;

/** Petite surface de dessin en coordonnees pixel, sans lissage. */
class PixelCanvas {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D indisponible');
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  px(x: number, y: number, color: string): this {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, 1, 1);
    return this;
  }

  rect(x: number, y: number, w: number, h: number, color: string): this {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
    return this;
  }

  /** Disque approxime en pixels entiers. */
  disc(cx: number, cy: number, radius: number, color: string): this {
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= radius * radius) this.px(x, y, color);
      }
    }
    return this;
  }

  /** Peint une carte de caracteres ; l'espace et le point laissent transparent. */
  map(rows: readonly string[], palette: Record<string, string>, offsetX = 0, offsetY = 0): this {
    rows.forEach((row, y) => {
      row.split('').forEach((key, x) => {
        const color = palette[key];
        if (color) this.px(offsetX + x, offsetY + y, color);
      });
    });
    return this;
  }

  /** Halo radial doux, utilise pour la lueur de la luciole. */
  radialGlow(cx: number, cy: number, radius: number, color: string): this {
    const gradient = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);
    return this;
  }
}

/** Bruit deterministe : les textures sont identiques d'une session a l'autre. */
function noise(x: number, y: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function drawTileset(): HTMLCanvasElement {
  const sheet = new PixelCanvas(TILE_SIZE * TILE_COUNT, TILE_SIZE);
  const at = (index: number) => index * TILE_SIZE;

  const speckle = (index: number, base: string, spots: Array<[string, number]>) => {
    sheet.rect(at(index), 0, TILE_SIZE, TILE_SIZE, base);
    for (let y = 0; y < TILE_SIZE; y += 1) {
      for (let x = 0; x < TILE_SIZE; x += 1) {
        const n = noise(x + index * 37, y + index * 91);
        let threshold = 0;
        for (const [color, density] of spots) {
          threshold += density;
          if (n < threshold) {
            sheet.px(at(index) + x, y, color);
            break;
          }
        }
      }
    }
  };

  speckle(TILE.grass, PALETTE.grassDark, [
    [PALETTE.grassMid, 0.28],
    [PALETTE.grassLight, 0.08],
  ]);

  speckle(TILE.grassTuft, PALETTE.grassDark, [[PALETTE.grassMid, 0.2]]);
  [
    [3, 11],
    [4, 10],
    [4, 12],
    [9, 7],
    [10, 6],
    [10, 8],
    [12, 13],
    [13, 12],
  ].forEach(([x, y]) => sheet.px(at(TILE.grassTuft) + x, y, PALETTE.grassLight));

  speckle(TILE.dirt, PALETTE.dirtMid, [
    [PALETTE.dirtDark, 0.24],
    [PALETTE.dirtLight, 0.16],
  ]);

  speckle(TILE.moss, PALETTE.grassMid, [
    [PALETTE.grassLight, 0.3],
    [PALETTE.leafLight, 0.1],
  ]);

  speckle(TILE.water, PALETTE.water, [[PALETTE.waterLight, 0.18]]);
  for (let x = 0; x < TILE_SIZE; x += 1) {
    sheet.px(at(TILE.water) + x, 4 + Math.round(Math.sin(x / 2.2) * 1.2), PALETTE.waterLight);
    sheet.px(at(TILE.water) + x, 11 + Math.round(Math.cos(x / 2.6) * 1.2), PALETTE.waterLight);
  }

  speckle(TILE.stone, PALETTE.stone, [[PALETTE.stoneLight, 0.22]]);

  speckle(TILE.fern, PALETTE.grassDark, [[PALETTE.grassMid, 0.18]]);
  for (let i = 0; i < 5; i += 1) {
    const baseX = 2 + i * 3;
    for (let h = 0; h < 6; h += 1) {
      sheet.px(at(TILE.fern) + baseX, 14 - h, h > 3 ? PALETTE.leafLight : PALETTE.leaf);
    }
  }

  sheet.rect(at(TILE.shadow), 0, TILE_SIZE, TILE_SIZE, PALETTE.shadow);

  return sheet.canvas;
}

const FIREFLY_BODY = [
  '................',
  '................',
  '......dddd......',
  '.....dbbbbd.....',
  '.....db..bd.....',
  '.....dbbbbd.....',
  '......dddd......',
  '......dddd......',
  '.....dgggd......',
  '.....gGGGg......',
  '.....gGCGg......',
  '.....gGGGg......',
  '......ggg.......',
  '................',
  '................',
  '................',
];

const FIREFLY_PALETTE: Record<string, string> = {
  d: PALETTE.bodyDark,
  b: PALETTE.bodyMid,
  g: PALETTE.glowOuter,
  G: PALETTE.glowMid,
  C: PALETTE.glowCore,
  w: PALETTE.wing,
};

/** Positions des ailes par frame : l'animation est un simple battement. */
const WING_FRAMES: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [
    [3, 6],
    [2, 7],
    [1, 8],
    [12, 6],
    [13, 7],
    [14, 8],
  ],
  [
    [3, 5],
    [2, 5],
    [1, 6],
    [12, 5],
    [13, 5],
    [14, 6],
  ],
  [
    [3, 4],
    [3, 3],
    [2, 4],
    [12, 4],
    [12, 3],
    [13, 4],
  ],
  [
    [3, 5],
    [2, 6],
    [1, 7],
    [12, 5],
    [13, 6],
    [14, 7],
  ],
];

function drawFirefly(dim: boolean): HTMLCanvasElement {
  const frames = WING_FRAMES.length;
  const sheet = new PixelCanvas(SPRITE_SIZE * frames, SPRITE_SIZE);
  const palette = dim
    ? { ...FIREFLY_PALETTE, g: '#4f7d2e', G: '#7fb03f', C: '#c4e07a' }
    : FIREFLY_PALETTE;

  WING_FRAMES.forEach((wings, index) => {
    const offsetX = index * SPRITE_SIZE;
    wings.forEach(([x, y]) => sheet.px(offsetX + x, y, PALETTE.wing));
    sheet.map(FIREFLY_BODY, palette, offsetX, 0);
    // Le halo pulse legerement d'une frame a l'autre.
    if (index % 2 === 1) {
      sheet.px(offsetX + 4, 10, palette.g);
      sheet.px(offsetX + 10, 10, palette.g);
    }
  });

  return sheet.canvas;
}

function drawGlow(): HTMLCanvasElement {
  const glow = new PixelCanvas(64, 64);
  glow.radialGlow(32, 32, 32, 'rgba(191, 240, 94, 0.55)');
  return glow.canvas;
}

function drawPathDot(): HTMLCanvasElement {
  const dot = new PixelCanvas(6, 6);
  dot.disc(2.5, 2.5, 2.6, 'rgba(232, 255, 176, 0.85)');
  return dot.canvas;
}

function drawLandmark(kind: LandmarkKind): HTMLCanvasElement {
  const c = new PixelCanvas(LANDMARK_SIZE, LANDMARK_SIZE);
  // Ombre portee commune, qui ancre l'element au sol.
  c.rect(6, 28, 20, 3, 'rgba(6, 14, 10, 0.45)');

  switch (kind) {
    case 'tree':
      c.rect(14, 16, 4, 13, PALETTE.bark);
      c.rect(14, 16, 1, 13, PALETTE.barkLight);
      c.disc(16, 12, 9, PALETTE.leaf);
      c.disc(12, 10, 5, PALETTE.leafLight);
      c.disc(21, 13, 4, PALETTE.leafLight);
      break;
    case 'rock':
      c.disc(16, 21, 9, PALETTE.stone);
      c.disc(13, 18, 5, PALETTE.stoneLight);
      c.rect(7, 24, 18, 6, PALETTE.stone);
      break;
    case 'stream':
      c.rect(2, 16, 28, 12, PALETTE.water);
      for (let x = 2; x < 30; x += 1) {
        c.px(x, 19 + Math.round(Math.sin(x / 2.4) * 1.6), PALETTE.waterLight);
        c.px(x, 25 + Math.round(Math.cos(x / 3.1) * 1.4), PALETTE.waterLight);
      }
      c.rect(2, 15, 28, 1, PALETTE.grassMid);
      break;
    case 'cave':
      c.disc(16, 20, 12, PALETTE.stone);
      c.rect(4, 20, 24, 10, PALETTE.stone);
      c.disc(16, 22, 7, '#0b0f13');
      c.rect(9, 22, 14, 8, '#0b0f13');
      break;
    case 'mushroom':
      c.rect(14, 18, 4, 11, '#d9d2be');
      c.disc(16, 15, 9, PALETTE.red);
      c.rect(7, 15, 18, 3, PALETTE.red);
      [
        [11, 12],
        [19, 13],
        [15, 9],
      ].forEach(([x, y]) => c.disc(x, y, 1.6, PALETTE.white));
      break;
    case 'log':
      c.rect(3, 18, 26, 10, PALETTE.bark);
      c.rect(3, 18, 26, 2, PALETTE.barkLight);
      c.disc(5, 23, 4.4, PALETTE.barkLight);
      c.disc(5, 23, 2.2, PALETTE.bark);
      c.rect(8, 16, 14, 2, PALETTE.leafLight);
      break;
  }
  return c.canvas;
}

function drawEventIcon(kind: EventKind): HTMLCanvasElement {
  const c = new PixelCanvas(ICON_SIZE, ICON_SIZE);
  switch (kind) {
    case 'meeting':
      c.disc(6, 6, 3, PALETTE.glowMid);
      c.disc(10, 9, 3, PALETTE.glowOuter);
      c.px(6, 6, PALETTE.glowCore);
      break;
    case 'thirst':
      c.disc(8, 10, 4.4, PALETTE.waterLight);
      c.rect(7, 2, 2, 6, PALETTE.waterLight);
      c.px(6, 9, PALETTE.white);
      break;
    case 'hunger':
      c.disc(8, 9, 5, PALETTE.red);
      c.rect(7, 2, 2, 3, PALETTE.leafLight);
      c.px(6, 7, PALETTE.white);
      break;
    case 'blocked':
      c.rect(2, 7, 12, 3, PALETTE.bark);
      c.rect(4, 4, 3, 3, PALETTE.barkLight);
      c.rect(9, 10, 3, 3, PALETTE.barkLight);
      break;
    case 'attacked':
      c.disc(8, 8, 3.2, '#241c14');
      [
        [3, 4],
        [13, 4],
        [2, 8],
        [14, 8],
        [4, 13],
        [12, 13],
      ].forEach(([x, y]) => c.px(x, y, '#241c14'));
      c.px(6, 7, PALETTE.red).px(10, 7, PALETTE.red);
      break;
    case 'wounded':
      c.rect(3, 6, 10, 4, '#e8dcc0');
      c.rect(6, 3, 4, 10, '#e8dcc0');
      c.rect(6, 6, 4, 4, PALETTE.gold);
      break;
  }
  return c.canvas;
}

/** Ajoute toutes les textures generees au gestionnaire de la scene. */
export function registerTextures(scene: Phaser.Scene): void {
  const textures = scene.textures;
  if (textures.exists(TEX.firefly)) return;

  textures.addCanvas(TEX.tiles, drawTileset());
  textures.addSpriteSheet(TEX.firefly, drawFirefly(false) as unknown as HTMLImageElement, {
    frameWidth: SPRITE_SIZE,
    frameHeight: SPRITE_SIZE,
  });
  textures.addSpriteSheet(TEX.companion, drawFirefly(true) as unknown as HTMLImageElement, {
    frameWidth: SPRITE_SIZE,
    frameHeight: SPRITE_SIZE,
  });
  textures.addCanvas(TEX.glow, drawGlow());
  textures.addCanvas(TEX.pathDot, drawPathDot());

  (['tree', 'rock', 'stream', 'cave', 'mushroom', 'log'] as LandmarkKind[]).forEach((kind) => {
    textures.addCanvas(landmarkKey(kind), drawLandmark(kind));
  });

  (['meeting', 'thirst', 'hunger', 'blocked', 'attacked', 'wounded'] as EventKind[]).forEach((kind) => {
    textures.addCanvas(eventIconKey(kind), drawEventIcon(kind));
  });
}
