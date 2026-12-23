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
  | 'chest' | 'join' | 'leave';

const FADE = 0.8;
/** Muziek ligt op de standaardinstelling duidelijk onder de effecten. */
const MUSIC_LEVEL = 0.62, EFFECTS_LEVEL = 1;

/** Alle geluid wordt in de browser berekend: eerst elk instrument één keer als opname, daarna spelen we die af. Geen audiobestanden nodig. */
class Audio {
  private ctx: AudioContext | null = null; private mixer!: Mixer; private effects!: Effects;
  private bank = new Bank(); private player: Player | null = null;
  private track: Track | null = null; private held = false; private live: { ctx: AudioContext; music: GainNode; fx: GainNode; noise: AudioBuffer } | null = null; private woken = 0; private visits: Partial<Record<Track, number>> = {};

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

  /** Zolang dit aanstaat zwijgt de muziek van de wereld; de vijf minigames in `src/minigames` spelen hun eigen muziek via `bus`. */
  set hold(on: boolean) { this.held = on; if (this.ctx) this.follow(); }
  /** Ingangen voor klanken die live gemaakt worden, of null zolang er nog geen geluid mag zijn. */
  get bus() {
    const { ctx, mixer } = this;
    if (ctx?.state !== 'running') return null;
    if (!this.live) {
      const music = ctx.createGain(), fx = ctx.createGain(), noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // Live klanken zijn voller dan de opnamen van de wereld; zo klinken ze samen even hard.
      music.gain.value = 0.52; fx.gain.value = 0.6; music.connect(mixer.music); fx.connect(mixer.effects);
      this.live = { ctx, music, fx, noise };
    }
    return this.live;
  }

  /** Welke muziek er speelt; mag al voor de eerste aanraking worden gekozen. */
  scene(track: Track) {
    if (this.track === track) return;
    this.track = track;
    // Voor de eerste aanraking kan er al gerekend worden; pas na de laadanimatie, zodat die soepel blijft.
    if (this.ctx) this.follow(); else setTimeout(() => this.prepare(), 1500);
  }
  /** Zet het rekenwerk klaar, het belangrijkste vooraan. Na de eerste aanraking volgen ook de nummers van later. */
  private prepare() {
    if (settings.music > 0 && this.ctx) for (const t of ['win', 'mini', 'board', 'menu'] as const) this.bank.want(songVoices(t));
    if (settings.effects > 0) this.bank.want(EFFECT_VOICES);
    if (settings.music > 0 && this.track) this.bank.want(songVoices(this.track));
  }

  /** Brengt de muziek in lijn met het gekozen nummer. Staat de muziek uit, dan wordt er ook niets berekend. */
  private follow() {
    const want = settings.music > 0 && !this.held ? this.track : null;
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
