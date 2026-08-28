import Phaser from 'phaser';
import { prettyMorse, toMorse } from '@/core/morse';
import type { GameDefinition, PathDef, StepDef } from '@/core/types';
import { TRAVEL_MS, useGameStore, type GameStoreState } from '@/store/gameStore';
import { useSettingsStore } from '@/store/settingsStore';
import {
  ICON_SIZE,
  TEX,
  TILE,
  TILE_SIZE,
  eventIconKey,
  landmarkKey,
  registerTextures,
} from '../gfx/textures';

/** Facteur d'agrandissement du pixel art. La camera reste a un zoom de 1. */
const SCALE = 3;
const TILE_DRAW = TILE_SIZE * SCALE;
/** Distance verticale entre deux etapes, en pixels ecran. */
const STEP_SPACING = 260;
/** Ecartement lateral des trois chemins. */
const PATH_OFFSETS = [-1, 0, 1] as const;
/** Nombre maximum de compagnons dessines, pour ne pas saturer l'ecran. */
const MAX_DRAWN_COMPANIONS = 8;
/** Fenetre de tuiles glissante : assez large pour couvrir n'importe quel ecran. */
const MAP_ROWS = 40;
const MAP_COLS = 64;
/** Hauteur, en fraction de l'ecran, a laquelle se tient la luciole. */
const CAMERA_ANCHOR = 0.55;
/**
 * Place reservee sous la luciole, en pixels : la bulle de consigne s'y loge.
 * Sur un ecran court, la camera remonte pour la preserver.
 */
const BOTTOM_RESERVE = 156;

interface PathVisual {
  curve: Phaser.Curves.QuadraticBezier;
  badge: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
  icon: Phaser.GameObjects.Image | null;
}

export class TraversalScene extends Phaser.Scene {
  private definition: GameDefinition | null = null;
  private unsubscribe: (() => void) | null = null;
  /** Passe a vrai des que la scene est mise hors service : plus aucun rendu. */
  private disposed = false;

  private groundLayer!: Phaser.Tilemaps.TilemapLayer;
  private tilemap!: Phaser.Tilemaps.Tilemap;
  private mapOriginRow = Number.NaN;

  private pathGraphics!: Phaser.GameObjects.Graphics;
  private landmarkGroup!: Phaser.GameObjects.Group;
  private pathVisuals: PathVisual[] = [];

  private firefly!: Phaser.GameObjects.Sprite;
  private fireflyGlow!: Phaser.GameObjects.Image;
  private companions: Phaser.GameObjects.Sprite[] = [];
  /** Historique de positions, pour faire suivre les compagnons en file. */
  private trail: Phaser.Math.Vector2[] = [];

  private renderedStep = -1;
  private renderedPhase: GameStoreState['phase'] | null = null;
  private travelTween: Phaser.Tweens.Tween | null = null;

  constructor() {
    super('traversal');
  }

  create(): void {
    registerTextures(this);
    this.createAnimations();

    this.cameras.main.setBackgroundColor('#0b1610');

    this.tilemap = this.make.tilemap({
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
      width: MAP_COLS,
      height: MAP_ROWS,
    });
    const tileset = this.tilemap.addTilesetImage('tiles', TEX.tiles, TILE_SIZE, TILE_SIZE, 0, 0);
    if (!tileset) throw new Error('Tileset introuvable');
    const layer = this.tilemap.createBlankLayer('ground', tileset, 0, 0);
    if (!layer) throw new Error('Impossible de creer le calque de sol');
    this.groundLayer = layer;
    this.groundLayer.setScale(SCALE).setDepth(0);

    this.pathGraphics = this.add.graphics().setDepth(1);
    this.landmarkGroup = this.add.group();

    this.fireflyGlow = this.add.image(0, 0, TEX.glow).setDepth(4).setScale(2.2).setAlpha(0.75);
    this.firefly = this.add.sprite(0, 0, TEX.firefly, 0).setDepth(5).setScale(SCALE);
    this.firefly.play('firefly-fly');

    this.syncFromStore(useGameStore.getState());
    this.unsubscribe = useGameStore.subscribe((state) => this.syncFromStore(state));

    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    // SHUTDOWN n'est pas emis quand le jeu entier est detruit : sans DESTROY,
    // l'abonnement au store survivrait a la scene et la ferait travailler sur
    // des objets deja liberes.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.dispose, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.dispose, this);
  }

  /** Coupe tout lien avec l'exterieur. Idempotent, appelable avant la destruction. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
  }

  private createAnimations(): void {
    if (this.anims.exists('firefly-fly')) return;
    this.anims.create({
      key: 'firefly-fly',
      frames: this.anims.generateFrameNumbers(TEX.firefly, { start: 0, end: 3 }),
      frameRate: 12,
      repeat: -1,
    });
    this.anims.create({
      key: 'companion-fly',
      frames: this.anims.generateFrameNumbers(TEX.companion, { start: 0, end: 3 }),
      frameRate: 9,
      repeat: -1,
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const step = useGameStore.getState().currentStep;
    this.refreshStepVisuals(true);
    this.renderedStep = step;
    this.cameras.main.setScroll(0, this.stepY(step) - this.cameraOffset());
    if (useGameStore.getState().phase !== 'traveling') {
      this.firefly.setX(this.centerX());
    }
  }

  // --- Geometrie de la traversee ---------------------------------------------

  private centerX(): number {
    return this.scale.width / 2;
  }

  /**
   * Position verticale de la luciole a l'ecran. Le plafond garantit qu'il reste
   * toujours assez de place en dessous pour la bulle de consigne, y compris sur
   * une fenetre basse ou le clavier mange l'essentiel de la hauteur.
   */
  private cameraOffset(): number {
    const height = this.scale.height;
    return height * Phaser.Math.Clamp(1 - BOTTOM_RESERVE / height, 0.3, CAMERA_ANCHOR);
  }

  private stepY(index: number): number {
    return -index * STEP_SPACING;
  }

  private pathCurve(stepIndex: number, pathIndex: number): Phaser.Curves.QuadraticBezier {
    const cx = this.centerX();
    const spread = Math.min(140, this.scale.width * 0.3);
    const from = new Phaser.Math.Vector2(cx, this.stepY(stepIndex) - 30);
    const to = new Phaser.Math.Vector2(cx, this.stepY(stepIndex + 1) + 30);
    const control = new Phaser.Math.Vector2(
      cx + PATH_OFFSETS[pathIndex] * spread,
      (from.y + to.y) / 2,
    );
    return new Phaser.Curves.QuadraticBezier(from, control, to);
  }

  // --- Fond en tilemap --------------------------------------------------------

  /** Tuile deterministe pour une case du monde : sentier sinueux et sous-bois. */
  private tileAt(col: number, row: number): number {
    const centerCol = MAP_COLS / 2;
    const meander = Math.sin(row / 7) * 2.4 + Math.sin(row / 17) * 3.2;
    const distance = Math.abs(col - (centerCol + meander));
    if (distance < 1.6) return TILE.dirt;
    if (distance < 2.6) return TILE.moss;

    const n = Math.abs(Math.sin(col * 91.7 + row * 47.3) * 43758.5453) % 1;
    if (n < 0.06) return TILE.water;
    if (n < 0.14) return TILE.stone;
    if (n < 0.3) return TILE.fern;
    if (n < 0.55) return TILE.grassTuft;
    return TILE.grass;
  }

  /**
   * Le calque de sol est une fenetre de taille fixe que l'on fait glisser avec
   * la camera : une traversee de 130 etapes coute autant de memoire qu'une de 10.
   * Le motif ne depend que des coordonnees monde, le raccord est donc invisible.
   */
  private updateTilemapWindow(): void {
    const originRow = Math.floor(this.cameras.main.scrollY / TILE_DRAW) - 4;

    if (originRow !== this.mapOriginRow) {
      this.mapOriginRow = originRow;
      for (let row = 0; row < MAP_ROWS; row += 1) {
        for (let col = 0; col < MAP_COLS; col += 1) {
          this.groundLayer.putTileAt(this.tileAt(col, originRow + row), col, row);
        }
      }
    }

    // Le sentier dessine dans le motif reste aligne sur le centre de l'ecran.
    this.groundLayer.setPosition(
      Math.round(this.centerX() - (MAP_COLS * TILE_DRAW) / 2),
      originRow * TILE_DRAW,
    );
  }

  // --- Synchronisation avec le store -----------------------------------------

  private syncFromStore(state: GameStoreState): void {
    if (this.disposed) return;
    if (!state.definition) {
      this.definition = null;
      return;
    }

    const isNewGame = this.definition?.seed !== state.definition.seed;
    this.definition = state.definition;

    if (isNewGame) {
      this.renderedStep = -1;
      this.trail = [];
      this.placeFirefly(this.centerX(), this.stepY(0) + 40);
      this.cameras.main.setScroll(0, this.stepY(0) - this.cameraOffset());
    }

    this.syncCompanions(state.companions);

    if (state.currentStep !== this.renderedStep) {
      this.refreshStepVisuals(true);
      this.renderedStep = state.currentStep;
      this.tweenCameraToStep(state.currentStep, isNewGame);
    } else if (state.phase !== this.renderedPhase) {
      this.refreshStepVisuals(false);
    }

    if (state.phase === 'traveling' && this.renderedPhase !== 'traveling' && state.chosenPath !== null) {
      this.travelAlong(state.currentStep, state.chosenPath);
    }

    this.renderedPhase = state.phase;
  }

  private tweenCameraToStep(stepIndex: number, immediate: boolean): void {
    const targetY = this.stepY(stepIndex) - this.cameraOffset();
    if (immediate) {
      this.cameras.main.setScroll(0, targetY);
      return;
    }
    this.tweens.add({
      targets: this.cameras.main,
      scrollY: targetY,
      duration: 520,
      ease: 'Sine.easeInOut',
    });
  }

  private placeFirefly(x: number, y: number): void {
    this.firefly.setPosition(x, y);
    this.fireflyGlow.setPosition(x, y);
    this.trail = Array.from({ length: 48 }, () => new Phaser.Math.Vector2(x, y));
  }

  private syncCompanions(count: number): void {
    const drawn = Math.min(count, MAX_DRAWN_COMPANIONS);
    while (this.companions.length < drawn) {
      const sprite = this.add
        .sprite(this.firefly.x, this.firefly.y, TEX.companion, 0)
        .setDepth(3)
        .setScale(SCALE * 0.8)
        .setAlpha(0.9);
      sprite.play('companion-fly');
      this.companions.push(sprite);
    }
    while (this.companions.length > drawn) {
      this.companions.pop()?.destroy();
    }
  }

  // --- Etapes, chemins et evenements -----------------------------------------

  private clearStepVisuals(): void {
    this.pathGraphics.clear();
    this.pathVisuals.forEach((visual) => visual.badge.destroy());
    this.pathVisuals = [];
  }

  private refreshStepVisuals(rebuildLandmarks: boolean): void {
    const definition = this.definition;
    if (!definition) return;
    const state = useGameStore.getState();
    const step = definition.steps[state.currentStep];
    if (!step) return;

    if (rebuildLandmarks) this.rebuildLandmarks(state.currentStep);
    this.clearStepVisuals();

    const isLast = state.currentStep === definition.steps.length - 1;
    const selectable = state.phase === 'choosing';

    step.paths.forEach((path, index) => {
      const curve = this.pathCurve(step.index, index);
      this.drawPath(curve, selectable, state.chosenPath === index);
      this.pathVisuals.push(this.createPathBadge(step, path, curve, index, selectable, isLast));
    });
  }

  private drawPath(curve: Phaser.Curves.QuadraticBezier, selectable: boolean, chosen: boolean): void {
    const points = curve.getPoints(26);
    const color = chosen ? 0xe8ffb0 : 0x9fd08a;
    const alpha = selectable || chosen ? 0.85 : 0.35;
    points.forEach((point, index) => {
      const radius = index % 2 === 0 ? 3 : 2;
      this.pathGraphics.fillStyle(color, alpha);
      this.pathGraphics.fillCircle(point.x, point.y, radius);
    });
  }

  /** Pastille cliquable d'un chemin : lettre ou code morse, plus l'evenement a venir. */
  private createPathBadge(
    step: StepDef,
    path: PathDef,
    curve: Phaser.Curves.QuadraticBezier,
    index: number,
    selectable: boolean,
    isLast: boolean,
  ): PathVisual {
    const point = curve.getPoint(0.45);
    const container = this.add.container(point.x, point.y).setDepth(6);

    const background = this.add
      .rectangle(0, 0, 76, isLast ? 44 : 62, 0x0d1a12, 0.86)
      .setStrokeStyle(2, selectable ? 0xbff05e : 0x3d5a3f);
    container.add(background);

    const mode = path.mode;
    const showMorse = useSettingsStore.getState().showMorseInListen;
    const text =
      mode === 'listen' && !showMorse
        ? '♪'
        : mode === 'listen'
          ? prettyMorse(toMorse(path.letter))
          : path.letter;

    const label = this.add
      .text(0, isLast ? 0 : -12, text, {
        fontFamily: '"Courier New", monospace',
        fontSize: mode === 'listen' && !showMorse ? '22px' : '18px',
        color: '#f2f5ee',
      })
      .setOrigin(0.5);
    container.add(label);

    let icon: Phaser.GameObjects.Image | null = null;
    if (path.event) {
      icon = this.add
        .image(0, 14, eventIconKey(path.event.kind))
        .setDisplaySize(ICON_SIZE * 1.6, ICON_SIZE * 1.6);
      container.add(icon);
    }

    if (selectable) {
      container
        .setSize(84, 70)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => background.setStrokeStyle(2, 0xf4ffb0))
        .on('pointerout', () => background.setStrokeStyle(2, 0xbff05e))
        .on('pointerdown', () => useGameStore.getState().choosePath(index));
      this.tweens.add({
        targets: container,
        y: point.y - 6,
        duration: 900 + index * 120,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else {
      container.setAlpha(0.55);
    }

    void step;
    return { curve, badge: container, label, icon };
  }

  private rebuildLandmarks(currentStep: number): void {
    const definition = this.definition;
    if (!definition) return;
    this.landmarkGroup.clear(true, true);

    // On ne dessine que le voisinage immediat : la traversee peut faire 130 etapes.
    for (let index = Math.max(0, currentStep - 1); index <= Math.min(definition.steps.length - 1, currentStep + 2); index += 1) {
      const step = definition.steps[index];
      const sprite = this.add
        .image(this.centerX(), this.stepY(index), landmarkKey(step.landmark))
        .setDepth(2)
        .setScale(SCALE)
        .setAlpha(index === currentStep ? 1 : 0.7);
      this.landmarkGroup.add(sprite);
    }
  }

  private travelAlong(stepIndex: number, pathIndex: number): void {
    const curve = this.pathCurve(stepIndex, pathIndex);
    this.travelTween?.remove();
    const tracker = { t: 0 };
    this.travelTween = this.tweens.add({
      targets: tracker,
      t: 1,
      duration: TRAVEL_MS,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const point = curve.getPoint(tracker.t);
        this.firefly.setPosition(point.x, point.y);
      },
    });
  }

  update(): void {
    this.updateTilemapWindow();

    this.fireflyGlow.setPosition(this.firefly.x, this.firefly.y);
    this.fireflyGlow.setAlpha(0.55 + Math.sin(this.time.now / 320) * 0.2);

    // File d'attente de positions : chaque compagnon suit avec un decalage.
    this.trail.unshift(new Phaser.Math.Vector2(this.firefly.x, this.firefly.y));
    if (this.trail.length > 128) this.trail.length = 128;

    this.companions.forEach((sprite, index) => {
      const target = this.trail[Math.min(this.trail.length - 1, (index + 1) * 9)];
      const wobble = Math.sin(this.time.now / 420 + index) * 10;
      sprite.setPosition(target.x + wobble, target.y + Math.cos(this.time.now / 380 + index) * 6);
    });
  }
}
