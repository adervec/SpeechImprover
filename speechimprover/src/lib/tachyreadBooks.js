// Reading a Tachyread book aloud in "Just speak", from where the reader is in Tachyread, and
// moving that place on afterwards (house standard 27). Two cloud files, one owner each:
//   shared-reading-places.json        Tachyread writes, we only read: its recent books, each with the
//                              place and the next words from there ({ id, title, wordIndex,
//                              totalWords, posUpdatedAt, words: [...] }).
//   shared-reading-moves.json  we write, Tachyread only reads: { schema: 1, owner: 'speechimprover',
//                              moves: [{ id, book, from, to, at }] }. Tachyread applies a move only
//                              when it is newer than its own last move of that book and goes forward.
// A move waits on this device until the reader is signed in, then joins the cloud copy.

import { readingCoverage } from './analysis/speechMetrics.js';
import { uid } from './format.js';

export const SHARED_READING = 'shared-reading-places.json';
export const READING_MOVES = 'shared-reading-moves.json';
const PENDING = 'si.readingMoves';
const CAP = 200; // moves kept in the cloud file; Tachyread settles each one on its next sync

const door = () => globalThis.window?.appFont?.cloud || null;
const parse = (t) => (t ? (globalThis.window?.appFont?.parseJSON ? window.appFont.parseJSON(t, 30e6) : JSON.parse(t)) : null);
const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);
const readPending = () => { try { return JSON.parse(store()?.getItem(PENDING) || '[]'); } catch { return []; } };
const writePending = (list) => { try { store()?.setItem(PENDING, JSON.stringify(list.slice(-CAP))); } catch { /* full: the next session still tries */ } };

// Pure: only well-formed books from Tachyread, newest first.
export function booksFrom(doc) {
  if (!doc || doc.owner !== 'tachyread' || !Array.isArray(doc.books)) return [];
  return doc.books
    .filter((b) => b && typeof b.id === 'string' && Array.isArray(b.words) && b.words.length && Number.isFinite(b.wordIndex))
    .map((b) => ({ id: b.id, title: String(b.title || '').slice(0, 200), wordIndex: Math.max(0, Math.floor(b.wordIndex)), totalWords: Number(b.totalWords) || 0, words: b.words.filter((w) => typeof w === 'string') }));
}

// Signed in only. [] when Tachyread has shared nothing yet.
export async function loadTachyreadBooks(cloud = door()) {
  if (!cloud?.signedIn?.()) return [];
  return booksFrom(parse(await cloud.read(SHARED_READING)));
}

// The text shown, and for each of its reading tokens (speechMetrics' tokenizer splits "well-known"
// in two) the Tachyread word it belongs to, so "read up to token n" becomes "up to word w".
const tokCount = (w) => w.toLowerCase().replace(/[^a-z'\s]/g, ' ').split(/\s+/).filter(Boolean).length;
export function bookWindow(book) {
  const text = book.words.join(' ');
  const tokToWord = [];
  book.words.forEach((w, i) => { for (let k = tokCount(w); k > 0; k -= 1) tokToWord.push(i); });
  return { text, tokToWord };
}

// How many of the window's words were read, from the transcript (0 when none).
export function wordsRead(win, transcript) {
  const { lastMatched } = readingCoverage(win.text, transcript);
  return lastMatched < 0 ? 0 : win.tokToWord[lastMatched] + 1;
}

// Pure: two copies of the moves file combined, one entry per id, oldest first, newest CAP kept.
export function mergeMoves(a, b) {
  const byId = new Map();
  for (const m of [...(b?.moves || []), ...(a?.moves || [])]) if (m && typeof m.id === 'string') byId.set(m.id, m);
  const moves = [...byId.values()].sort((x, y) => String(x.at).localeCompare(String(y.at)) || x.id.localeCompare(y.id)).slice(-CAP);
  return { schema: 1, owner: 'speechimprover', updated: moves.length ? moves[moves.length - 1].at : null, moves };
}

// A finished session read `read` words of `book` from its place: queue the move and send it.
export function recordMove(book, read, at = new Date()) {
  if (!book || !(read > 0)) return null;
  const move = { id: uid(), book: book.id, from: book.wordIndex, to: book.wordIndex + read, at: globalThis.window?.appFont?.fmt?.iso ? window.appFont.fmt.iso(at) : at.toISOString() };
  writePending([...readPending(), move]);
  flushMoves().catch(() => { /* stays queued for the next sync */ });
  return move;
}

// Puts the waiting moves into the cloud file. Never shows a sign-in window.
export async function flushMoves(cloud = door()) {
  if (!cloud?.syncDoc || !cloud.signedIn?.()) return false;
  const pending = readPending();
  if (!pending.length) return true;
  await cloud.syncDoc(READING_MOVES, {
    // the cloud copy is read here too: this device keeps only what is waiting, not the whole file
    load: async () => mergeMoves({ moves: pending }, parse(await cloud.read(READING_MOVES))),
    merge: mergeMoves,
    save: () => {},
  });
  const sent = new Set(pending.map((m) => m.id));
  writePending(readPending().filter((m) => !sent.has(m.id)));
  return true;
}

// ---------- runnable self-check ----------
export async function demo() {
  const ok = (c, m) => { if (!c) throw new Error(`tachyreadBooks: ${m}`); };
  const doc = { owner: 'tachyread', books: [{ id: 'aa', title: 'Dune.epub', wordIndex: 100, totalWords: 900, words: ['The', 'well-known', 'spice,', 'must', 'flow.'] }, { id: 'bad' }] };
  const [b] = booksFrom(doc);
  ok(booksFrom(doc).length === 1 && b.wordIndex === 100, 'only well-formed books');
  ok(booksFrom({ ...doc, owner: 'x' }).length === 0, 'only Tachyread shares books');
  const win = bookWindow(b);
  ok(win.tokToWord.join() === '0,1,1,2,3,4', `a hyphenated word is two tokens of one word (${win.tokToWord})`);
  ok(wordsRead(win, 'the well known spice') === 3 && wordsRead(win, '') === 0, 'words read, in Tachyread words');
  const mem = {};
  globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
  let file = JSON.stringify({ owner: 'speechimprover', moves: [{ id: 'phone', book: 'aa', from: 0, to: 50, at: '2026-12-01T10:00:00Z' }] });
  const cloud = { signedIn: () => true, read: async () => file, syncDoc: async (n, h) => { file = JSON.stringify(h.merge(await h.load(), JSON.parse(file))); } };
  recordMove(b, 3, new Date('2026-12-02T10:00:00Z'));
  await flushMoves(cloud);
  const moves = JSON.parse(file).moves;
  ok(moves.length === 2 && moves[1].from === 100 && moves[1].to === 103, "the move joins the other device's, never replaces it");
  ok(JSON.parse(mem[PENDING]).length === 0, 'sent moves leave the queue');
  ok(recordMove(b, 0) === null, 'nothing read, nothing moved');
  return 'tachyreadBooks.demo: ok';
}
