// Run with Node 18+, no packages or network required.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = fs.existsSync(path.join(__dirname, '../src/community.js'))
  ? '../src/community.js' : '../../src/community.js';
const {parseFile, readLibrary, sample} = require(source);
function checkFile(name) {
  if (!/\.json$/i.test(name)) throw new Error('文件名需要以 .json 结尾。');
  const stats = fs.statSync(name);
  if (!stats.isFile() || stats.size > 32768) throw new Error('请选择 32 KiB 以内的普通文件。');
  return parseFile(fs.readFileSync(name));
}
function tests() {
  const example = name => checkFile(path.join(__dirname, name + '.json'));
  const pack = example('checklist');
  assert.deepEqual(pack, sample);
  for (const kind of ['guide', 'training', 'checklist']) assert.equal(example(kind).kind, kind);
  const bytes = obj => Buffer.from(JSON.stringify(obj));
  const invalid = [
    {id: 'ab'}, {id: 'Bad-id'}, {kind: '__proto__'}, {kind: 'constructor'}, {kind: 'script'},
    {version: '1'}, {version: 2}, {title: ' '}, {author: 'A'.repeat(25)}, {description: '文'.repeat(121)},
    {title: '<a>文'}, {description: 'https://example.invalid/'}, {title: 'a\u202eb'}, {title: 'a\nb'},
    {script: 'abc'}, {items: []}, {items: Array(33).fill(pack.items[0])},
    {items: [{title: 'a'}]}, {items: [{...pack.items[0], action: 'abc'}]},
    {items: [{title: 't', detail: 'a'.repeat(241)}]}
  ];
  for (const delta of invalid) assert.throws(() => parseFile(bytes({...pack, ...delta})));
  assert.throws(() => parseFile(Buffer.from('{"id":"abc",' + JSON.stringify(pack).slice(1))), /重复/);
  assert.throws(() => parseFile(Buffer.from('{"__proto__":{},' + JSON.stringify(pack).slice(1))), /多余/);
  assert.throws(() => parseFile(Buffer.from([0xff])), /UTF-8/);
  assert.throws(() => parseFile(Buffer.alloc(32769)), /32 KiB/);
  assert.throws(() => parseFile(Buffer.from('{')), /JSON/);
  const entry = {pack, done: [false, true, false]};
  assert.deepEqual(readLibrary(''), []);
  assert.deepEqual(readLibrary(JSON.stringify([entry])), [entry]);
  assert.throws(() => readLibrary(JSON.stringify([entry, entry])));
  assert.throws(() => readLibrary(JSON.stringify([{...entry, done: [1, true, false]}])));
  assert.throws(() => readLibrary(JSON.stringify([{...entry, pack: {...pack, title: '<script>'}}])));
  assert.throws(() => readLibrary(JSON.stringify(Array(13).fill(entry))));
  assert.throws(() => readLibrary('[]' + ' '.repeat(262144)));
  console.log('三个示例、文件校验和本机存储检查全部通过。');
}
const files = process.argv.slice(2);
if (!files.length) tests();
for (const file of files) {
  try {
    const pack = checkFile(file);
    console.log('通过', file, pack.id, pack.items.length + ' 条');
  } catch (error) {
    console.error('未通过', file, error.code ? '无法读取文件。' : error.message);
    process.exitCode = 1;
  }
}
