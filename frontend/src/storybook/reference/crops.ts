/** Crop rectangle `[x, y, w, h]` in natural image px of a mockup (both component sheets are 1585×992). */
export type Rect = readonly [x: number, y: number, w: number, h: number];

/** `parameters.mockup` read by `withMockup`: the image (served from docs/design/redesign as `redesign/…`) and the crop. */
export interface MockupCrop {
  src: string;
  rect: Rect;
}

export const SHEET_1 = 'redesign/components-sheet.webp';
export const SHEET_2 = 'redesign/v2/components-sheet-2.webp';

export const sheet1 = {
  rail: [20, 84, 403, 285],
  gauge: [441, 84, 433, 285],
  band: [890, 84, 676, 126],
  listRow: [890, 225, 676, 144],
  buttons: [20, 382, 517, 148],
  tabs: [554, 382, 498, 148],
  chips: [1069, 382, 497, 148],
  checkIn: [20, 543, 408, 115],
  search: [447, 543, 394, 115],
  select: [859, 543, 312, 115],
  profileThumb: [1189, 543, 377, 115],
  typography: [20, 673, 811, 303],
  palette: [849, 673, 717, 303],
} as const satisfies Record<string, Rect>;

export const sheet2 = {
  topBar: [100, 72, 1050, 138],
  railStates: [1150, 72, 422, 138],
  panels: [102, 224, 372, 382],
  keyNumbers: [488, 224, 1084, 128],
  stream: [488, 364, 758, 242],
  zones: [1262, 364, 310, 242],
  compareTable: [102, 619, 482, 194],
  segments: [596, 619, 368, 194],
  calendar: [976, 619, 334, 194],
  workoutTile: [1322, 619, 250, 194],
  player: [102, 824, 1470, 156],
} as const satisfies Record<string, Rect>;

export const crop1 = (part: keyof typeof sheet1): MockupCrop => ({ src: SHEET_1, rect: sheet1[part] });
export const crop2 = (part: keyof typeof sheet2): MockupCrop => ({ src: SHEET_2, rect: sheet2[part] });
