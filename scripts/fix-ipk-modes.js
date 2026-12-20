'use strict';
var fs = require('fs');
var zlib = require('zlib');
var file = process.argv[2];
if (!file) throw new Error('Usage: node fix-ipk-modes.js <ipk>');
function ascii(buffer, start, length) {
  return buffer.slice(start, start + length).toString('ascii').replace(/\0.*$/, '').trim();
}
function writeAscii(buffer, start, length, value) {
  buffer.fill(0x20, start, start + length);
  buffer.write(value.slice(0, length), start, 'ascii');
}
function parseAr(buffer) {
  if (buffer.slice(0, 8).toString('ascii') !== '!<arch>\n') throw new Error('Invalid IPK ar archive.');
  var members = [], offset = 8;
  while (offset + 60 <= buffer.length) {
    var header = Buffer.from(buffer.slice(offset, offset + 60));
    var size = parseInt(ascii(header, 48, 10), 10);
    if (!isFinite(size) || size < 0) throw new Error('Invalid ar member size.');
    var name = ascii(header, 0, 16).replace(/\/$/, '');
    var start = offset + 60;
    members.push({ name: name, header: header, data: Buffer.from(buffer.slice(start, start + size)) });
    offset = start + size + (size % 2);
  }
  return members;
}
function buildAr(members) {
  var parts = [Buffer.from('!<arch>\n', 'ascii')];
  members.forEach(function (member) {
    writeAscii(member.header, 48, 10, String(member.data.length));
    parts.push(member.header, member.data);
    if (member.data.length % 2) parts.push(Buffer.from('\n', 'ascii'));
  });
  return Buffer.concat(parts);
}
function octal(buffer, start, length) {
  return parseInt(ascii(buffer, start, length) || '0', 8);
}
function writeChecksum(tar, offset) {
  tar.fill(0x20, offset + 148, offset + 156);
  var sum = 0, i;
  for (i = 0; i < 512; i += 1) sum += tar[offset + i];
  var value = sum.toString(8);
  while (value.length < 6) value = '0' + value;
  tar.write(value.slice(-6) + '\0 ', offset + 148, 8, 'ascii');
}
function fixModes(gzipData) {
  var tar = zlib.gunzipSync(gzipData);
  var offset = 0, changed = 0;
  while (offset + 512 <= tar.length) {
    var name = ascii(tar, offset, 100);
    if (!name) break;
    var prefix = ascii(tar, offset + 345, 155);
    var fullName = prefix ? prefix + '/' + name : name;
    var size = octal(tar, offset + 124, 12);
    if (/\/bin\/sc-engine$/.test(fullName)) {
      tar.write('0000755\0', offset + 100, 8, 'ascii');
      writeChecksum(tar, offset);
      changed += 1;
    }
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  if (changed !== 1) throw new Error('Expected exactly one sc-engine binary in IPK; found ' + changed);
  return zlib.gzipSync(tar, { level: 9 });
}
var members = parseAr(fs.readFileSync(file));
var data = members.filter(function (member) { return member.name === 'data.tar.gz'; })[0];
if (!data) throw new Error('data.tar.gz not found in IPK.');
data.data = fixModes(data.data);
fs.writeFileSync(file, buildAr(members));
console.log('Set sc-engine mode to 0755 inside IPK.');
