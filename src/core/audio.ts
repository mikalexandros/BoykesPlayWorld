import { Effects, EFFECT_VOICES } from './audioEffects';
import { Mixer, Player, songVoices } from './music/player';
import { Bank } from './music/bank';
import { onSettings, settings } from './settings';

export type Track = 'menu' | 'board' | 'mini' | 'win';
export type Sound = 'hover' | 'click' | 'hop' | 'dice' | 'hit' | 'boost' | 'slip' | 'win' | 'letter' | 'turn'
  /** Rad: aanzwengelen, een pin die langs de wijzer tikt, stilvallen op een vak. */
  | 'whoosh' | 'tick' | 'land'
  /** Minigames: aftellen, start, sprong, plons, klimtik (pitch 0-1 = hoogte), dreun, gemikt (pitch 0-3 = punten), gevangen, goud, uitslag. */
  | 'count' | 'go' | 'jump' | 'splash' | 'climb' | 'bonk' | 'aim' | 'catch' | 'gold' | 'fanfare'
  /** Schatschelp open, iemand komt de kamer binnen, iemand valt weg. */
  | 'chest' | 'join' | 'leave'
  /** Overgang dicht en open, menu terug, titel valt op zijn plek, race begint, naambord van een nieuw gebied. */
  | 'wipe' | 'unwipe' | 'back' | 'title' | 'start' | 'region'
  /** Zeetrein: fluit en stoompuf; kaartje knippen. */
  | 'whistle' | 'chug' | 'punch'
  /** Publiek (pitch 0-1 = hoe groot): juichen, teleurgesteld, schrikken; en één bewoner die iets zegt (pitch = soort, 0-9). */
  | 'crowd' | 'aww' | 'gasp' | 'chirp'
  /** Voetstap (pitch: 0 zand, 1 gras, 2 hout, 3 steen), ballonnetje, vuurpijl, knal, tromgeroffel, trede van het podium. */
  | 'step' | 'pop' | 'rocket' | 'firework' | 'roll' | 'podium'
  /** Laatste seconden, en het eindsein van een minigame. */
  | 'hurry' | 'finish';

/** Een plek: bepaalt het omgevingsgeluid, en met welke instrumenten het bordlied speelt. */
export type Place = 'strand' | 'jungle' | 'kloof' | 'grot' | 'eilanden' | 'top' | 'onderwater' | 'feest';

const FADE = 0.8;
/** Muziek ligt op de standaardinstelling duidelijk onder de effecten. */
const MUSIC_LEVEL = 0.62, EFFECTS_LEVEL = 1;

/** Alle geluid wordt in de browser berekend: eerst elk instrument één keer als opname, daarna spelen we die af. Geen audiobestanden nodig. */
class Audio {
  private ctx: AudioContext | null = null; private mixer!: Mixer; private effects!: Effects;
  private bank = new Bank(); private player: Player | null = null;
  private track: Track | null = null; private woken = 0; private visits: Partial<Record<Track, number>> = {};

  /** Browsers staan geluid pas toe na een aanraking of toets. */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) { this.woken = performance.now(); void this.ctx.resume(); } return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    this.woken = performance.now();
    this.mixer = new Mixer(this.ctx); this.effects = new Effects(this.mixer, this.bank);
    const apply = () => { this.mixer.volume(settings.music * MUSIC_LEVEL, settings.effects * EFFECTS_LEVEL); if (settings.effects > 0) this.bank.want(EFFECT_VOICES); this.follow(); };
    this.prepare(); apply(); onSettings(apply);
    setInterval(() => this.tick(), 90);
    document.addEventListener('visibilitychange', () => void (document.hidden ? this.ctx!.suspend() : this.ctx!.resume()));
  }

  /** Welke muziek er speelt; mag al voor de eerste aanraking worden gekozen. */
  scene(track: Track) {
    if (this.track === track) return;
    this.track = track;
    // Voor de eerste aanraking kan er al gerekend worden; pas na de laadanimatie, zodat die soepel blijft.
    if (this.ctx) this.follow(); else setTimeout(() => this.prepare(), 1500);
  }
  /** Waar we zijn: golfjes, krekels, druppels of een feestende menigte, en het bordlied in de klank van dat gebied. */
  place(_where: Place | null) {}
  /** Oplopende spanning in een minigame, van 0 tot 1. */
  tension(_level: number) {}

  /** Zet het rekenwerk klaar, het belangrijkste vooraan. Na de eerste aanraking volgen ook de nummers van later. */
  private prepare() {
    if (settings.music > 0 && this.ctx) for (const t of ['win', 'mini', 'board', 'menu'] as const) this.bank.want(songVoices(t));
    if (settings.effects > 0) this.bank.want(EFFECT_VOICES);
    if (settings.music > 0 && this.track) this.bank.want(songVoices(this.track));
  }

  /** Brengt de muziek in lijn met het gekozen nummer. Staat de muziek uit, dan wordt er ook niets berekend. */
  private follow() {
    const want = settings.music > 0 ? this.track : null;
    if (want === (this.player?.name ?? null)) return;
    if (this.player) this.player.stop(this.ctx!.currentTime, want === 'win' ? 0.3 : FADE);
    this.player = null;
    if (want) { const visit = this.visits[want] ?? 0; this.visits[want] = visit + 1; this.player = new Player(this.mixer, this.bank, want, visit); }
    this.tick();
  }
  private tick() {
    const { player } = this, c = this.ctx!;
    if (!player || c.state !== 'running') return;
    // De winnaarsfanfare valt meteen in; de andere nummers komen in de overgang op.
    if (!player.started) { if (!player.ready) return; player.start(c.currentTime + 0.06, player.name === 'win' ? 0 : FADE); }
    player.schedule(c.currentTime);
  }

  play(name: Sound, pitch = 0) {
    const c = this.ctx;
    if (!c || settings.effects === 0) return;
    // De allereerste tik wekt de context; die ene klank mag vast klaarstaan.
    if (c.state !== 'running' && (document.hidden || performance.now() - this.woken > 400)) return;
    // De winklank start net voor het winlied en speelt daarom alvast in de toonsoort daarvan (F).
    this.effects.play(name, pitch, c.currentTime, name === 'win' ? 5 : this.player?.key(c.currentTime) ?? 5);
  }
}
export const audio = new Audio();
