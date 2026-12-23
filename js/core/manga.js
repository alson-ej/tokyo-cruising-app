// Which comics a part ends with. A chapter's comics are spread over its parts, so each one plays right after its phrases were learned.
import { COMICS } from '../data/comics.js';
import { tripChunks, lessonChunks } from './course.js';
export const comicIds = unit => Object.keys(COMICS).filter(k => k === unit || k.startsWith(unit + ':'));
// Usually one comic. A six-word part can finish two at once: both play, in order, so none is ever skipped.
export function comicsFor(part) {
  if (!part?.unit) return [];
  const ids = comicIds(part.unit), chunks = tripChunks(part.unit) || lessonChunks(part.unit), from = part.node, to = part.node + (part.span || 1);
  return ids.filter((_, i) => { const at = Math.ceil((i + 1) * chunks / ids.length); return at > from && at <= to; }).map(id => ({ id, ...COMICS[id] }));
}
