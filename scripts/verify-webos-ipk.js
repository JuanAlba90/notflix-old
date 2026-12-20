'use strict';
var fs = require('fs');
var zlib = require('zlib');
var file = process.argv[2];
if (!file) throw new Error('Usage: node verify-webos-ipk.js <ipk>');
function ascii(buffer, start, length) {
  return buffer.slice(start, start + length).toString('ascii').replace(/\0.*$/, '').trim();
}
function octal(buffer, start, length) {
  return parseInt(ascii(buffer, start, length) || '0', 8);
}
function arMember(buffer, wanted) {
  if (buffer.slice(0, 8).toString('ascii') !== '!<arch>\n') throw new Error('Invalid IPK/ar archive.');
  var offset = 8;
  while (offset + 60 <= buffer.length) {
    var name = ascii(buffer, offset, 16).replace(/\/$/, '');
    var size = parseInt(ascii(buffer, offset + 48, 10), 10);
    var start = offset + 60;
    if (name === wanted) return buffer.slice(start, start + size);
    offset = start + size + (size % 2);
  }
  return null;
}
function entries(tar) {
  var out = [], offset = 0;
  while (offset + 512 <= tar.length) {
    var name = ascii(tar, offset, 100);
    if (!name) break;
    var prefix = ascii(tar, offset + 345, 155);
    var full = prefix ? prefix + '/' + name : name;
    var size = octal(tar, offset + 124, 12);
    out.push({ name: full, mode: octal(tar, offset + 100, 8), data: tar.slice(offset + 512, offset + 512 + size) });
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}
function find(list, suffix) {
  var i;
  for (i = 0; i < list.length; i += 1) if (list[i].name.slice(-suffix.length) === suffix) return list[i];
  return null;
}
var archive = fs.readFileSync(file);
var data = arMember(archive, 'data.tar.gz');
if (!data) throw new Error('data.tar.gz missing.');
var list = entries(zlib.gunzipSync(data));
var app = find(list, '/applications/com.juanalba.notflixwebos/appinfo.json');
var appServices = find(list, '/applications/com.juanalba.notflixwebos/services.json');
var service = find(list, '/services/com.juanalba.notflixwebos.torrent.service/package.json');
var serviceManifest = find(list, '/services/com.juanalba.notflixwebos.torrent.service/services.json');
var launch = find(list, '/services/com.juanalba.notflixwebos.torrent.service/launch.js');
var engine = find(list, '/services/com.juanalba.notflixwebos.torrent.service/bin/sc-engine');
if (!app || !appServices || !service || !serviceManifest || !launch || !engine) {
  throw new Error('IPK is missing the app, Luna service, launch script or native engine.');
}
var appInfo = JSON.parse(app.data.toString('utf8'));
var serviceInfo = JSON.parse(service.data.toString('utf8'));
var serviceList = JSON.parse(appServices.data.toString('utf8'));
var serviceMeta = JSON.parse(serviceManifest.data.toString('utf8'));
if (!/^\\d+\\.\\d+\\.\\d+$/.test(appInfo.version || '') || serviceInfo.version !== appInfo.version) throw new Error('App/service version mismatch.');
if (!serviceList.some(function (item) { return item.name === serviceMeta.id; })) throw new Error('App does not register its torrent service.');
if (!serviceMeta.services.some(function (item) { return item.name === serviceMeta.id; })) throw new Error('Service manifest id mismatch.');
if ((engine.mode & 73) !== 73) throw new Error('sc-engine is not executable in the packaged IPK: ' + engine.mode.toString(8));
if (engine.data.slice(0, 4).toString('hex') !== '7f454c46') throw new Error('sc-engine is not an ELF binary.');
if (engine.data[4] !== 1 || engine.data[5] !== 1 || engine.data.readUInt16LE(18) !== 40) throw new Error('sc-engine is not a 32-bit little-endian ARM executable.');
if (find(list, '/services/com.juanalba.notflixwebos.torrent.service/torrent-service.log')) throw new Error('Development log was included in the IPK.');
console.log('OK: Notflix ' + appInfo.version + ', app/service manifests, executable ARMv7 ELF engine and launch script.');
