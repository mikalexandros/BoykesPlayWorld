import type { MiniId } from '../game/minigames/list';
import { Ambience, bedVoices } from './audioAmbience';
import { EFFECT_VOICES, Effects, FIRST_VOICES } from './audioEffects';
import { BANDS } from './music/bands';
import { Bank } from './music/bank';
import { MINIS } from './music/minis';
import { Mixer } from './music/mixer';
import { opening, Player } from './music/player';
import { SONGS } from './music/songs';
import { onSettings, settings } from './settings';

export type Track = 'menu' | 'board' | 'mini' | 'win';
export type Sound = 'hover' | 'click' | 'hop' | 'dice' | 'hit' | 'boost' | 'slip' | 'win' | 'letter' | 'turn'
  /** Rad: aanzwengelen, een pin die langs de wijzer tikt, stilvallen op een vak. */
  | 'whoosh' | 'tick' | 'land'
  /** Minigames: aftellen, start (de muziek valt in), sprong, plons, klimtik (pitch 0-1 = hoogte), dreun, gemikt (pitch 0-3 = punten), gevangen, goud, uitslag. */
  | 'count' | 'go' | 'jump' | 'splash' | 'climb' | 'bonk' | 'aim' | 'catch' | 'gold' | 'fanfare'
  /** Schatschelp open, iemand komt de kamer binnen, iemand valt weg. */
  | 'chest' | 'join' | 'leave'
  /** Overgang dicht en open (pitch: 0 iris, 1 golf, 2 blad, 3 stoom), menu terug, titel valt op zijn plek, race begint (de muziek valt twee tellen later in), naambord van een nieuw gebied. */
  | 'wipe' | 'unwipe' | 'back' | 'title' | 'start' | 'region'
  /** Zeetrein: fluit (pitch 0-1 = hoe ver weg) en stoompuf (pitch 0-1 = snelheid); kaartje knippen (pitch = de hoeveelste op rij). */
  | 'whistle' | 'chug' | 'punch'
  /** Publiek (pitch 0-1 = hoe groot): juichen, teleurgesteld, schrikken; en één bewoner die iets zegt (pitch = soort, 0-9). */
  | 'crowd' | 'aww' | 'gasp' | 'chirp'
  /** Voetstap (pitch: 0 zand, 1 gras, 2 hout, 3 steen), ballonnetje, vuurpijl en knal (pitch 0-1 = hoe ver weg), tromgeroffel (pitch = seconden), trede van het podium (pitch: 0 derde, 1 tweede, 2 winnaar). */
  | 'step' | 'pop' | 'rocket' | 'firework' | 'roll' | 'podium'
  /** Laatste seconden (pitch: 0 = waarschuwing, 5 tot 1 = aftellen), en het eindsein van een minigame (de muziek stopt). */
  | 'hurry' | 'finish';

/** Een plek: bepaalt het omgevingsgeluid, en met welke instrumenten het bordlied speelt. */
export type Place = 'strand' | 'jungle' | 'kloof' | 'grot' | 'eilanden' | 'top' | 'onderwater' | 'feest';

const FADE = 0.8;
/** Muziek ligt op de standaardinstelling duidelijk onder de effecten, en het omgevingsgeluid ver onder allebei. */
const MUSIC_LEVEL = 0.62, EFFECTS_LEVEL = 1, AMBIENCE_LEVEL = 0.3;
/** Waar je vanuit een gebied naartoe loopt: dat bandje wordt alvast uitgerekend. */
const NEXT: Partial<Record<Place, Place>> = { strand: 'jungle', jungle: 'kloof', kloof: 'grot', grot: 'eilanden', eilanden: 'top' };
const GROUND: Partial<Record<MiniId, Place>> = { golf: 'strand', palm: 'jungle', parel: 'onderwater', vang: 'feest' };
/** Waar het lied begint: in de aanloop, bij het thema, of bij het deel voor na afloop. */
type Phase = 'aanloop' | 'thema' | 'rust';

/** Alle geluid wordt in de browser berekend: eerst elk instrument één keer als opname, daarna spelen we die af. Geen audiobestanden nodig. */
class Audio {
  private ctx: AudioContext | null = null; private mixer!: Mixer; private effects!: Effects; private ambience!: Ambience;
  private bank = new Bank(); private player: Player | null = null; private woken = 0;
  private track: Track | null = null; private game: MiniId = 'palm'; private phase: Phase = 'aanloop'; private playing: string | null = null;
  private visits: Record<string, number> = {}; private mark = { pass: 0, part: 0 };
  /** Waar we zijn, waar we op het bord waren, en wat er het laatst is gevraagd. */
  private where: Place | null = 'strand'; private home: Place | null = 'strand'; private asked: Place | null = null; private cave = false;

  /** Browsers staan geluid pas toe na een aanraking of toets. */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) { this.woken = performance.now(); void this.ctx.resume(); } return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    this.woken = performance.now();
    this.mixer = new Mixer(this.ctx); this.effects = new Effects(this.mixer, this.bank); this.ambience = new Ambience(this.mixer, this.bank);
    const loud = () => this.mixer.volume(settings.music * MUSIC_LEVEL, settings.effects * EFFECTS_LEVEL, settings.effects * AMBIENCE_LEVEL), apply = () => { loud(); this.prepare(); this.follow(); };
    loud();
    onSettings(apply);
    // Eerst de klank van de aanraking zelf; de muziek mag een oogwenk later.
    setTimeout(() => { apply(); setInterval(() => this.tick(), 90); }, 40);
    document.addEventListener('visibilitychange', () => void (document.hidden ? this.ctx!.suspend() : this.ctx!.resume()));
  }

  /** Welke muziek er speelt; mag al voor de eerste aanraking worden gekozen. Elke minigame heeft zijn eigen nummer: `scene('mini', 'golf')`. */
  scene(track: Track, game?: MiniId) {
    if (this.track === track && (track !== 'mini' || (game ?? this.game) === this.game)) return;
    if (this.track === 'board') this.home = this.where;
    if (track === 'menu') { this.home = 'strand'; this.mark = { pass: 0, part: 0 }; }
    this.track = track; this.phase = 'aanloop'; if (game) this.game = game;
    // Elke scène begint op zijn eigen plek; wie het anders wil, zegt het daarna met `place`.
    this.where = track === 'mini' ? game ? GROUND[game] ?? 'feest' : this.where : track === 'win' ? 'feest' : this.home;
    // Voor de eerste aanraking kan er al gerekend worden: de eerste klik meteen, de rest pas na de laadanimatie, zodat die soepel blijft.
    if (this.ctx) this.follow(); else { if (settings.effects > 0) this.bank.want(FIRST_VOICES, true, true); setTimeout(() => this.prepare(), 1500); }
  }
  /** Waar we zijn: golfjes, krekels, druppels of een feestende menigte, en het bordlied in de klank van dat gebied. Mag elk beeld worden aangeroepen. */
  place(where: Place | null) {
    if (where === this.asked) return;
    this.asked = where; if (where === this.where) return;
    this.where = where; if (this.ctx) this.follow();
  }
  /** Oplopende spanning, van 0 tot 1: meer slagwerk, dan sneller, dan een halve toon hoger. Mag elk beeld worden aangeroepen. */
  tension(level: number) {
    if (level > 0 && this.track === 'mini' && this.phase === 'aanloop') this.turn('thema', 0);
    this.player?.tension(this.phase === 'rust' ? 0 : Math.min(1, Math.max(0, level)));
  }

  /** Zet het rekenwerk klaar, het belangrijkste vooraan. */
  private prepare() {
    if (settings.effects > 0) { this.bank.want(EFFECT_VOICES, false, true); this.bank.want(FIRST_VOICES, true, true); }
    if (settings.music > 0 && this.track && !this.player) this.bank.want(opening(this.song()));
  }
  private song() { return this.track === 'board' ? BANDS[this.where ?? 'strand'] : this.track === 'mini' ? MINIS[this.game] ?? MINIS.palm : SONGS[this.track === 'win' ? 'win' : 'menu']; }

  /** Brengt de muziek in lijn met waar we zijn. Staat de muziek uit, dan wordt er ook niets berekend. */
  private follow() {
    const now = this.ctx!.currentTime, want = settings.music > 0 && this.track ? this.track + (this.track === 'mini' ? this.game : '') : null;
    if (want !== this.playing) {
      if (this.playing === 'board' && this.player) this.mark = this.player.bookmark;
      this.player?.stop(now, want === 'win' ? 0.3 : FADE); this.player = null; this.playing = want;
      if (want) {
        const song = this.song(), visit = this.visits[want] ?? 0, { pass, part } = want === 'board' ? this.mark : { pass: visit, part: this.phase === 'thema' ? song.loopFrom : this.phase === 'rust' ? song.rest ?? 0 : 0 };
        this.visits[want] = visit + 1; this.player = new Player(this.mixer, this.bank, song, pass, part);
      }
    } else if (want === 'board') this.player!.recast(this.song(), now);
    // Wie bijna boven is, kan zo winnen; en het volgende gebied is nooit ver weg.
    if (want === 'board') { const ahead = this.where && NEXT[this.where]; if (ahead) this.bank.want([...opening(BANDS[ahead]), ...bedVoices(ahead)], false); else if (this.where === 'top') this.bank.want(opening(SONGS.win), false); }
    this.tick();
  }
  private tick() {
    const { player } = this, c = this.ctx!, now = c.currentTime;
    if (c.state !== 'running') return;
    const place = settings.effects > 0 && this.track ? this.where : null, cave = this.where === 'grot' || this.where === 'onderwater';
    this.mixer.build(this.bank); if (cave !== this.cave) this.mixer.enter(this.cave = cave);
    this.ambience.tick(place, now, this.key(now), player);
    if (!player) return;
    // De winnaarsfanfare valt meteen in; de andere nummers komen in de overgang op.
    if (!player.started && player.ready) player.start(now + 0.06, this.track === 'win' ? 0 : this.phase === 'aanloop' ? FADE : 0.05);
    player.schedule(now);
  }
  private key(now: number) { return this.player?.key(now) ?? this.song().key; }
  /** Laat de muziek over `wait` seconden invallen bij het thema of bij het deel voor na afloop. */
  private turn(to: 'thema' | 'rust', wait: number, fade = 0) {
    this.phase = to; if (!this.player) return;
    const now = this.ctx!.currentTime; this.player.jump(to, now, now + Math.max(0.03, wait), fade);
  }

  play(name: Sound, pitch = 0) {
    const c = this.ctx, now = c?.currentTime ?? 0, key = name === 'win' ? 5 : this.key(now), sign = this.song().sign ?? 'marimba';
    // Sommige seinen sturen de muziek: die moeten ook aankomen als de effecten uit staan.
    if (name === 'go' && this.track === 'mini') this.turn('thema', 0);
    if (name === 'start' && this.track === 'board') this.turn('thema', 1.25);
    if (name === 'finish' && this.track === 'mini') this.turn('rust', 3.6, 1.2);
    if (name === 'fanfare' && this.track === 'mini') this.turn('rust', 2.1, 1);
    if (!c || settings.effects === 0) return;
    // De allereerste tik wekt de context; die ene klank mag vast klaarstaan.
    if (c.state !== 'running' && (document.hidden || performance.now() - this.woken > 400)) return;
    // De winklank start net voor het winlied en speelt daarom alvast in de toonsoort daarvan (F).
    this.effects.play(name, pitch, now, key, sign);
  }
}
export const audio = new Audio();
