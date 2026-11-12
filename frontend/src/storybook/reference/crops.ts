/** Crop rectangle `[x, y, w, h]` in natural image px of a mockup (both component sheets are 1585×992). */
export type Rect = readonly [x: number, y: number, w: number, h: number];

/** `parameters.mockup` read by `withMockup`: the image (served from docs/design/redesign as `redesign/…`) and the crop. */
export interface MockupCrop {
  src: string;
  rect: Rect;
}

export const SHEET_1 = 'redesign/components-sheet.webp';
export const SHEET_2 = 'redesign/v2/components-sheet-2.webp';

// panel outer edges detected on the image (border to border); bottom row of sheet 2 still estimated
export const sheet1 = {
  rail: [19, 83, 404, 286],
  gauge: [440, 82, 434, 287],
  band: [890, 82, 677, 128],
  listRow: [890, 224, 677, 145],
  buttons: [19, 382, 518, 150],
  tabs: [554, 382, 498, 150],
  chips: [1069, 382, 498, 150],
  checkIn: [19, 543, 409, 116],
  search: [447, 543, 394, 116],
  select: [859, 543, 311, 116],
  profileThumb: [1189, 543, 378, 116],
  typography: [20, 673, 810, 304],
  palette: [849, 673, 718, 304],
} as const satisfies Record<string, Rect>;

export const sheet2 = {
  topBar: [98, 71, 1052, 140],
  railStates: [1149, 71, 424, 140],
  panels: [101, 223, 373, 383],
  keyNumbers: [488, 223, 1086, 130],
  stream: [488, 363, 759, 243],
  zones: [1261, 363, 313, 243],
  compareTable: [102, 619, 482, 194],
  segments: [596, 619, 368, 194],
  calendar: [976, 619, 334, 194],
  workoutTile: [1322, 619, 250, 194],
  player: [102, 823, 1472, 157],
} as const satisfies Record<string, Rect>;

export const crop1 = (part: keyof typeof sheet1): MockupCrop => ({ src: SHEET_1, rect: sheet1[part] });
export const crop2 = (part: keyof typeof sheet2): MockupCrop => ({ src: SHEET_2, rect: sheet2[part] });
