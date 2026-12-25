import { DatabaseSync } from 'node:sqlite';
export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, token TEXT UNIQUE, nick TEXT, cc TEXT, created INT, banned INT DEFAULT 0);
  CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, room TEXT, uid TEXT, nick TEXT, cc TEXT, text TEXT, t INT, hidden INT DEFAULT 0);
  CREATE INDEX IF NOT EXISTS chat_room ON chat(room,id);
  CREATE TABLE IF NOT EXISTS reports(kind TEXT, item INT, uid TEXT, PRIMARY KEY(kind,item,uid));
  CREATE TABLE IF NOT EXISTS greetings(id INTEGER PRIMARY KEY, uid TEXT, nick TEXT, src TEXT, dst TEXT, text TEXT, future INT, opens INT, hidden INT DEFAULT 0);
  CREATE INDEX IF NOT EXISTS greet_dst ON greetings(dst,opens);
  CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY, kind TEXT, uid TEXT, nick TEXT, cc TEXT, text TEXT, t INT, hidden INT DEFAULT 0);
  CREATE TABLE IF NOT EXISTS likes(post INT, uid TEXT, PRIMARY KEY(post,uid));
  CREATE TABLE IF NOT EXISTS quals(uid TEXT PRIMARY KEY, cc TEXT, best INT, t INT);
  CREATE TABLE IF NOT EXISTS standings(cc TEXT PRIMARY KEY, w INT DEFAULT 0, d INT DEFAULT 0, l INT DEFAULT 0, pts INT DEFAULT 0, scored INT DEFAULT 0);
  CREATE TABLE IF NOT EXISTS links(id TEXT PRIMARY KEY, kind TEXT, uid TEXT, body TEXT, t INT);
  CREATE TABLE IF NOT EXISTS results(link TEXT, uid TEXT, nick TEXT, score INT, PRIMARY KEY(link,uid));
  CREATE TABLE IF NOT EXISTS sky(cc TEXT PRIMARY KEY, n INT);
  DROP TABLE IF EXISTS pixels;
  CREATE TABLE IF NOT EXISTS canvas(id INTEGER PRIMARY KEY, data BLOB);
  CREATE TABLE IF NOT EXISTS tiles(i INTEGER PRIMARY KEY, data BLOB);
  CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v BLOB);
  CREATE TABLE IF NOT EXISTS artists(n INTEGER PRIMARY KEY, uid TEXT, cc TEXT);
  CREATE INDEX IF NOT EXISTS artist_uid ON artists(uid);
  CREATE TABLE IF NOT EXISTS sources(day TEXT, src TEXT, visits INT DEFAULT 0, joins INT DEFAULT 0, PRIMARY KEY(day,src));
  CREATE TABLE IF NOT EXISTS arena(cc TEXT PRIMARY KEY, pts INT DEFAULT 0, gold INT DEFAULT 0, played INT DEFAULT 0);`);
  const cache = new Map();
  const st = sql => cache.get(sql) ?? cache.set(sql, db.prepare(sql)).get(sql);
  return { get: (s, ...a) => st(s).get(...a), all: (s, ...a) => st(s).all(...a), run: (s, ...a) => st(s).run(...a), close: () => db.close() };
}
