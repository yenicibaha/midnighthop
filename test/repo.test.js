// Keeps private files, keys and personal paths out of the public repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname; let files = [];
try { files = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean); } catch {}
const PRIVATE = /(^|\/)(var|pr|node_modules|\.claude)\/|(^|\/)(\.env(?!\.example$)[^/]*|ads\.json|id_[^/]*)$|\.(db|db-\w+|pem|key|p12|jks|log)$/;
const LEAKS = [/-----BEGIN [A-Z ]*PRIVATE KEY/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_\w{30,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bsk-[A-Za-z0-9_-]{24,}/, /\bAIza[\w-]{30,}/, /\/Users\/[a-z]/, /[\w.+-]+@(gmail|hotmail|outlook|icloud|yahoo)\.com/i, /ADMIN_TOKEN=\S{6,}/];
test('no private file is tracked', { skip: !files.length }, () => assert.deepEqual(files.filter(f => PRIVATE.test(f)), []));
test('no key, personal address or home folder in tracked text', { skip: !files.length }, () => {
  const hits = []; for (const f of files) { if (f === 'test/repo.test.js' || /\.(png|webp|jpg)$/.test(f) || !fs.existsSync(root + f)) continue; const s = fs.readFileSync(root + f, 'utf8'); for (const r of LEAKS) if (r.test(s)) hits.push(`${f}: ${r.source.slice(0, 24)}`); } assert.deepEqual(hits, []);
});

test('every browser script parses', () => {
  for (const f of fs.readdirSync(new URL('../public/', import.meta.url)).filter(f => f.endsWith('.js'))) execFileSync(process.execPath, ['--input-type=module', '--check'], { input: fs.readFileSync(new URL('../public/' + f, import.meta.url)), stdio: ['pipe', 'ignore', 'pipe'] });
});
