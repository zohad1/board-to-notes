/**
 * Letters as somebody writes them on a board: lines from point to point, on a grid of 4 by 6. Two
 * digits are one point, a space lifts the chalk.
 */
const LETTERS: Record<string, string> = {
  A: '062046 1434',
  B: '0006 003041423303 3344453606',
  C: '41301001051636 3645',
  D: '0006264541200',
  E: '40000646 0333',
  F: '400006 0333',
  G: '4130100105163645 454333',
  H: '0006 4046 0343',
  I: '2026',
  J: '3035261605',
  K: '0006 400346',
  L: '000646',
  M: '0600234046',
  N: '06004640',
  O: '10010516364541301',
  P: '06003041423303',
  Q: '100105163645413010 2546',
  R: '06003041423303 2346',
  S: '4130100112334445361605',
  T: '0040 2026',
  U: '000516364540',
  V: '002640',
  W: '0016233640',
  X: '0046 4006',
  Y: '002340 2326',
  Z: '00400646',
  '0': '1001051636454130 1001',
  '1': '112026',
  '2': '0110304106 0646',
  '3': '0040234445361605',
  '4': '3004 0444 3036',
  '5': '40000232434536 1605',
  '6': '3001051636454413',
  '7': '004016',
  '8': '1001022344453616050412213041403010',
  '9': '4232120110304145 4526',
  '=': '0242 0444',
  '+': '2125 0343',
  '-': '0343',
  '?': '01103041422324 2626',
  '(': '30212536',
  ')': '10212516',
  '/': '4006',
  '.': '2526',
  '>': '0343 214325',
};

/** The lines of one letter, in parts of its width and height. */
export function linesOfLetter(letter: string): [number, number][][] {
  return (LETTERS[letter] ?? '').split(' ').flatMap((line) => {
    const points = (line.match(/\d\d/g) ?? []).map((point): [number, number] => [
      Number(point[0]) / 4,
      Number(point[1]) / 6,
    ]);
    return points.length > 1 ? [points] : [];
  });
}

export const WORDS = (
  'LIGHT WAVE WATER FORCE MASS ENERGY HEAT = + LEAF ROOT SUN AIR GAS CELL ATOM ACID BASE SALT ' +
  'SPEED TIME F=MA 2X+3 X=7 Y=4X-1 (A+B) AREA 12 48 360 LAHORE 1947 VERB NOUN TENSE WHY? SUM ' +
  'EQUAL ANGLE LINE POINT HALF GRAPH RIVER MAP NORTH TRADE COST PRICE TAX BYTE CODE LOOP DATA'
).split(' ');
