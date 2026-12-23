/**
 * De acht kleuren. Elke kleur heeft een eigen symbool, zodat je ook zonder kleurenzicht kunt spelen. Tint én helderheid lopen ver uiteen:
 * licht en donker wisselen elkaar rond de kleurencirkel af. De plek in de lijst is overal het nummer van kleur en symbool.
 */
interface Tint {
  name: string; hex: string;
  /** Kleur van het symbool: donker op lichte tegels, licht op donkere. */
  ink: string;
}
export const TINTS: readonly Tint[] = [
  { name: 'Roze', hex: '#ff1f8f', ink: '#fff2fb' }, // hart
  { name: 'Oranje', hex: '#ff7a12', ink: '#3a0c02' }, // cirkel
  { name: 'Geel', hex: '#ffe72e', ink: '#4a2500' }, // ster
  { name: 'Groen', hex: '#1fd64f', ink: '#02280f' }, // driehoek
  { name: 'Lichtblauw', hex: '#22d8ff', ink: '#022a44' }, // kruis
  { name: 'Blauw', hex: '#1257ff', ink: '#e4f0ff' }, // vierkant
  { name: 'Paars', hex: '#6f0fd6', ink: '#f3e3ff' }, // maan
  { name: 'Wit', hex: '#f2f4ff', ink: '#2b1a66' }, // ruit
];
