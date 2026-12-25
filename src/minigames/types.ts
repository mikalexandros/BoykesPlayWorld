import type { PerspectiveCamera, Scene, ToneMapping, WebGLRenderer } from 'three';
import type { Pane } from '../core/Engine';
import type { CharacterDef } from '../characters/roster';
import type { Quality } from '../core/settings';
import type { GameId, MinigameSetup, MiniResult, Mode } from '../game/minigame-rules';
import type { Portraits } from '../ui/screens';
import type { PlayerInput, Sim, SimConfig, SimEvent } from './sim';
import type { Synth } from './synth';

/** Welke bediening een game nodig heeft. */
export interface ControlSpec {
  /** 'free' = vrij lopen, 'sides' = alleen links en rechts, 'none' = alleen knoppen. */
  stick: 'free' | 'sides' | 'none';
  /** Opschrift van de actieknop, bijvoorbeeld 'Pompen'. Zonder opschrift is er geen knop. */
  a?: string;
  b?: string;
  /** Opschrift bij het lopen (anders 'Lopen', of 'Kiezen' bij alleen links en rechts). */
  move?: string;
  /** Je kijkt door de ogen van je personage en draait met muis, rechterstick of vinger. Hoort bij stick 'free'. */
  look?: boolean;
}

/** Tekst en kleuren die al nodig zijn voordat de game zelf geladen is. */
export interface GameMeta {
  id: GameId;
  /** 3D door de ogen van je personage, of een snelle game in 2D. */
  kind: '3d' | '2d';
  title: string;
  tagline: string;
  /** Het doel in één zin. */
  goal: string;
  /** Twee of drie korte spelregels. */
  how: string[];
  /** Wat er per speelvorm anders is, in één zin. */
  modes: Record<Mode, string>;
  controls: ControlSpec;
  /** Wat de doorslag geeft bij gelijke punten, als vervolg op 'Dan telt'. */
  tie: string;
  /** Donker, vol en licht; voor de aankondiging, de lijst met games en het geladen scherm. */
  colors: [string, string, string];
  /** Embleem: inhoud van een SVG met viewBox 0 0 100 100. Gebruik ids die beginnen met de game-id. */
  emblem: string;
}

/** Een deelnemer. De plek in de lijst is de `seat` waarmee de simulatie rekent. */
export interface Cast { seat: number; player: number; def: CharacterDef; name: string; /** Speelt iemand op dit apparaat deze plek? Bots en medespelers online zijn `false`. */ human: boolean; team: number; color: string; /** Kleur van het team bij 2v2, anders de eigen kleur. */ teamColor: string }

export type StagePhase = 'intro' | 'countdown' | 'play' | 'outro';

export interface ViewContext<S extends Sim = Sim> {
  sim: S;
  setup: MinigameSetup;
  cast: Cast[];
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  synth: Synth;
  /** Gezicht van elk personage als plaatje, op id. */
  portraits: Portraits;
  quality: Quality;
  /** De speler wil weinig beweging: geen camerageschud of snelle vluchten. */
  still: boolean;
  /** Waar een speler op dit apparaat op dit moment heen kijkt (alleen bij `controls.look`), zonder vertraging. Null voor bots en spelers elders. */
  look(seat: number): { yaw: number; pitch: number } | null;
  /** Eigen laag voor extra HUD van deze game, onder de gedeelde onderdelen. */
  layer: HTMLElement;
  /** Portret van elk personage, op id. */
  portraits: Portraits;
  /** Omroeper: grote tekst midden boven in beeld. */
  say(text: string, color?: string, ms?: number): void;
}

/** Het beeld van een minigame. Leest de simulatie, maar verandert er nooit iets aan. */
export interface MiniView {
  scene: Scene;
  toneMapping: ToneMapping;
  exposure: number;
  /** Gebeurtenissen uit de simulatie, voor deeltjes, geluid en reacties van personages. */
  handle(event: SimEvent): void;
  /** Elk beeld. `t` = seconden in deze fase. Zet ook de camera. */
  update(dt: number, time: number, phase: StagePhase, t: number): void;
  /** Vakken van een gedeeld scherm, meestal uit `Eyes`. Null = de ene `camera` van de context vult het beeld. */
  panes?(): readonly Pane[] | null;
  /** Past de invoer van de mensen op dit apparaat aan voordat de simulatie hem krijgt, bijvoorbeeld omdat het beeld gedraaid is. */
  steer?(inputs: PlayerInput[]): PlayerInput[];
  /** De uitslag is bekend; `winners` zijn seats. */
  finish(winners: number[]): void;
  dispose(): void;
}

/** Wat elke game-map als `default` exporteert. */
export interface GameModule<S extends Sim = Sim> {
  createSim(config: SimConfig): S;
  createView(ctx: ViewContext<S>): MiniView;
}

export type { MiniResult };
