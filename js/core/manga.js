// Which comic a part ends with. A chapter's comics are spread over its parts, so each one plays right after its phrases were learned.
import { COMICS } from '../data/comics.js';
import { tripChunks, lessonChunks } from './course.js';
export const comicIds = unit => Object.keys(COMICS).filter(k => k === unit || k.startsWith(unit + ':'));
export function comicFor(part) {
  if (!part?.unit) return null;
  const ids = comicIds(part.unit), chunks = tripChunks(part.unit) || lessonChunks(part.unit), from = part.node, to = part.node + (part.span || 1);
  const hit = ids.filter((_, i) => { const at = Math.ceil((i + 1) * chunks / ids.length); return at > from && at <= to; });
  return hit.length ? { id: hit.at(-1), ...COMICS[hit.at(-1)] } : null;
}
