// Writes the release version and the offline file list into sw.js. Usage: node tools/stamp.mjs <folder> <version>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const [dir, version] = process.argv.slice(2);
const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => `./${(f.parentPath + '/' + f.name).slice(dir.length).replace(/^\/+/, '')}`).filter(f => !/sw\.js$|package\.json$|\/\.|index\.html$/.test(f));
const p = `${dir}/sw.js`, s = readFileSync(p, 'utf8').replace("VERSION = 'dev', FILES = []", `VERSION = ${JSON.stringify(version)}, FILES = ${JSON.stringify(['./', ...files])}`);
if (!s.includes(version)) throw new Error('sw.js was not stamped');
writeFileSync(p, s); console.log(`Stamped ${files.length + 1} files as ${version}`);
