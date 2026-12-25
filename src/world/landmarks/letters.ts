import type { MapDef, Region } from '../islandMap';
import { enamel } from '../props';
import { Print, spot, type Fit, type Label } from '../stationKit';
import { emblem, LINE } from '../tileMotifs';

const SIZE = 1024, BLUE = '#2a87d3', RED = '#e65545', PAPER = '#fcf9f5', INK = '#22334e', MILK = '#fffaf0';
type Draw = Label['draw'];
type Outline = readonly (readonly [number, number])[];

/** Kermisletters die naar het midden toe meegroeien met de boog van het bord, met een platte schaduw. */
const fair = (word: string): Draw => (g, w, h) => {
  g.fillStyle = BLUE; g.fillRect(-w / 2, -h / 2, w, h); g.textBaseline = 'alphabetic'; g.font = `${h * 0.74}px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif`;
  const wide = [...word].map((c) => g.measureText(c).width), gap = (w * 0.89 - wide.reduce((a, b) => a + b, 0)) / (word.length - 1); let x = -w * 0.445;
  [...word].forEach((c, i) => {
    const mid = x + wide[i] / 2, u = mid / (w / 2), tall = 1.36 - 0.42 * u * u; x += wide[i] + gap;
    for (const [d, tone] of [[h * 0.03, '#1a5e95'], [0, MILK]] as const) { g.save(); g.translate(mid + d, h * 0.385 + d); g.scale(1, tall); g.fillStyle = tone; g.fillText(c, 0, 0); g.restore(); }
  });
};
/** Rond lijnmerk van een streek: hetzelfde beeldmerk in dezelfde kleur als op de vakjes daar. */
const roundel = (region: Region): Draw => { const pic = emblem(region, 256, 0xfffaf0, LINE[region]); return (g, w) => { g.fillStyle = `#${LINE[region].toString(16).padStart(6, '0')}`; g.fillRect(-w, -w, w * 2, w * 2); g.drawImage(pic, -w * 0.4, -w * 0.4, w * 0.8, w * 0.8); }; };

/** Alle opschriften langs het pad op één vel, dus samen één tekenopdracht. */
export class Letters {
  readonly print: Print;
  private readonly labels: Record<string, Label> = {};

  constructor({ regions, branches, mainNames }: MapDef) {
    let x = 0, y = 0;
    const row = (h: number, items: readonly (readonly [name: string, w: number, draw: Draw])[]) => { for (const [name, w, draw] of items) { if (x + w > SIZE) { x = 0; y += h; } this.labels[name] = { x, y, w, h, draw }; x += w; } x = 0; y += h; };
    row(364, [['START', SIZE, fair('START')]]);
    row(104, regions.flatMap(({ region, name }) => [[region, 104, roundel(region)], [name, 408, enamel(name, BLUE)]] as const));
    row(80, [...branches.flatMap((b) => [mainNames[b.id].name, b.name]), 'VERBODEN\nTE GRAVEN'].map((name) => [name, 340, enamel(name, PAPER, INK, PAPER)] as const));
    row(80, [['naar de vulkaan!', 500, enamel('naar de vulkaan!', RED, MILK, RED)]]);
    this.print = new Print(SIZE, Object.values(this.labels));
  }

  /** Plakt opschrift `name` op een vlak met deze omtrek, een haartje binnen zijn eigen strook: anders sijpelt de kleur van de buurman binnen. */
  put(name: string, outline: Outline, ...at: Fit[]) { const { x, y, w, h, draw } = this.labels[name]; this.print.put({ x: x + 3, y: y + 3, w: w - 6, h: h - 6, draw }, outline, spot(...at)); }
}
