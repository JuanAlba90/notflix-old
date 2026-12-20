/*
 * Notflix webOS torrent bridge.
 * Runs on the TV's system Node.js 0.12 and starts the static ARMv7 Nuvio Engine helper.
 * The HTTP endpoint redirects the HTML5 player to the engine's Range-capable local stream.
 */
process.env.NODE_PATH = (process.env.NODE_PATH || "") + ":/usr/lib/node_modules:/usr/lib/nodejs";
require("module").Module._initPaths();
process.argv.push("--disable-timeouts", "--disable-activity-creation");

var Service = require("webos-service");
var http = require("http");
var fs = require("fs");
var path = require("path");
var url = require("url");
var spawn = require("child_process").spawn;

var SERVICE_ID = "com.juanalba.notflixwebos.torrent.service";
var PORT = 11472;
var DIR = __dirname;
var ENGINE_PATH = path.join(DIR, "bin", "sc-engine");
var HOME = process.env.HOME || "/home/root";
var TORRENT_DIR = path.join(HOME, ".notflix", "torrents");
var METADATA_TIMEOUT_MS = 90000;
var STREAM_TIMEOUT_MS = 45000;
var ENGINE_IDLE_MS = 120000;
var VIDEO_FILE = /\.(mkv|mp4|m4v|avi|mov|webm|ts|m2ts|mpg|mpeg|wmv|flv)$/i;
var DEFAULT_TRACKERS = [
  "udp://tracker.opentrackr.org:1337/announce",
  "udp://open.stealth.si:80/announce",
  "udp://tracker.torrent.eu.org:451/announce",
  "udp://exodus.desync.com:6969/announce",
  "udp://open.demonii.com:1337/announce"
];

var service = new Service(SERVICE_ID);
try { service.activityManager.create("keepAlive", function () {}); } catch (ignore) {}

var engine = null;
var torrents = {};
var lastUse = Date.now();
var serverReady = false;
var serverError = "";
var serverWaiters = [];

function log(message) {
  try {
    fs.appendFileSync(path.join(DIR, "torrent-service.log"), new Date().toISOString() + " " + message + "\n");
  } catch (ignore) {}
}
function mkdirp(dir) {
  if (fs.existsSync(dir)) return;
  var parent = path.dirname(dir);
  if (parent && parent !== dir) mkdirp(parent);
  try { fs.mkdirSync(dir); } catch (ignore) {}
}
function settle(waiters, error, value) {
  var list = waiters.splice(0);
  list.forEach(function (fn) { fn(error, value); });
}
function onceWithin(ms, waiters, callback) {
  var finished = false;
  var timer = setTimeout(function () { finish("timeout"); }, ms);
  function finish(error, value) {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    callback(error, value);
  }
  waiters.push(finish);
}
function sendEngine(line) {
  if (!engine) return false;
  if (!engine.ready) {
    engine.queue.push(line);
    return true;
  }
  try {
    engine.child.stdin.write(line + "\n");
    return true;
  } catch (error) {
    log("engine write failed: " + error.message);
    return false;
  }
}
function findTorrent(id) {
  var keys = Object.keys(torrents);
  var i;
  for (i = 0; i < keys.length; i += 1) {
    if (torrents[keys[i]].id === id) return torrents[keys[i]];
  }
  return null;
}
function taggedStream(tag, callback) {
  var parts = String(tag || "").split(":");
  var torrent = torrents[parts[0]];
  var entry = torrent && torrent.streams[parts[1]];
  if (entry) callback(torrent, entry);
}
function failAll(message) {
  Object.keys(torrents).forEach(function (hash) {
    var torrent = torrents[hash];
    settle(torrent.waiting, message);
    Object.keys(torrent.streams).forEach(function (index) {
      settle(torrent.streams[index].waiting, message);
    });
  });
  torrents = {};
}
function engineFailure(message) {
  var current = engine;
  if (!current) return;
  engine = null;
  settle(current.readyWaiters, message || "engine stopped");
  failAll(message || "engine stopped");
}
function onEngineMessage(message) {
  var torrent;
  if (!engine) return;
  if (message.event === "ready") {
    engine.ready = true;
    engine.version = message.version || "";
    var queued = engine.queue.splice(0);
    queued.forEach(function (line) { sendEngine(line); });
    settle(engine.readyWaiters, null, true);
    return;
  }
  if (message.event === "added") {
    torrent = torrents[message.tag] || findTorrent(message.tag) || findTorrent(message.torrent);
    if (torrent) torrent.id = message.torrent;
    return;
  }
  if (message.event === "metadata") {
    torrent = torrents[message.tag] || findTorrent(message.torrent);
    if (torrent) {
      torrent.id = message.torrent;
      sendEngine("files\t" + message.torrent);
    }
    return;
  }
  if (message.event === "files") {
    torrent = findTorrent(message.torrent);
    if (torrent) {
      torrent.files = message.files || [];
      settle(torrent.waiting, null, torrent);
    }
    return;
  }
  if (message.event === "stats") {
    engine.stats = message;
    return;
  }
  if (message.event === "stream") {
    lastUse = Date.now();
    taggedStream(message.tag, function (t, entry) {
      entry.url = message.url;
      entry.id = message.stream;
      entry.size = message.size;
      settle(entry.waiting, null, entry);
    });
    return;
  }
  if (message.event === "error" || message.event === "failed") {
    var errorText = message.message || "torrent engine error";
    if (message.tag && String(message.tag).indexOf(":") > 0) {
      taggedStream(message.tag, function (t, entry) {
        delete t.streams[String(message.tag).split(":")[1]];
        settle(entry.waiting, errorText);
      });
    } else {
      torrent = torrents[message.tag] || findTorrent(message.torrent);
      if (torrent) {
        settle(torrent.waiting, errorText);
        Object.keys(torrent.streams).forEach(function (index) {
          settle(torrent.streams[index].waiting, errorText);
        });
        delete torrents[torrent.hash];
      }
    }
  }
}
function startEngine(callback) {
  if (engine && engine.ready) return callback(null);
  if (engine) {
    onceWithin(30000, engine.readyWaiters, function (error) { callback(error || null); });
    return;
  }
  if (!fs.existsSync(ENGINE_PATH)) return callback("torrent engine binary is missing");
  mkdirp(TORRENT_DIR);
  var child;
  try {
    child = spawn(ENGINE_PATH, [TORRENT_DIR, String(60 * 60 * 1000)], {
      cwd: DIR,
      stdio: ["pipe", "pipe", "ignore"]
    });
  } catch (error) {
    return callback("could not start torrent engine: " + error.message);
  }
  var current = { child: child, ready: false, queue: [], text: "", readyWaiters: [] };
  engine = current;
  onceWithin(30000, current.readyWaiters, function (error) { callback(error || null); });
  child.stdout.on("data", function (chunk) {
    current.text += chunk.toString();
    var lines = current.text.split("\n");
    current.text = lines.pop();
    if (current.text.length > 1024 * 1024) current.text = "";
    lines.forEach(function (line) {
      if (!line) return;
      try {
        onEngineMessage(JSON.parse(line));
      } catch (error) {
        log("bad engine message: " + error.message);
      }
    });
  });
  child.on("error", function (error) {
    if (engine === current) engineFailure("engine process error: " + error.message);
  });
  child.on("exit", function (code, signal) {
    if (engine === current) engineFailure("engine exited code=" + code + " signal=" + signal);
  });
}
function stopEngine(callback) {
  if (!engine) {
    if (callback) callback();
    return;
  }
  var current = engine;
  var finished = false;
  engine = null;
  settle(current.readyWaiters, "engine stopped");
  failAll("engine stopped");
  function finish() {
    if (finished) return;
    finished = true;
    if (callback) callback();
  }
  current.child.once("exit", finish);
  try { current.child.stdin.end(); } catch (ignore) {}
  setTimeout(function () {
    try { current.child.kill("SIGKILL"); } catch (ignore) {}
    finish();
  }, 5000);
}
function cleanTrackers(trackers) {
  var list = (trackers || []).map(function (tracker) {
    return String(tracker || "").replace(/^tracker:/i, "");
  }).concat(DEFAULT_TRACKERS);
  return list.filter(function (tracker, index, all) {
    return /^(udp|http):\/\//i.test(tracker) && all.indexOf(tracker) === index;
  }).slice(0, 20);
}
function magnetFor(hash, trackers) {
  return "magnet:?xt=urn:btih:" + hash + cleanTrackers(trackers).map(function (tracker) {
    return "&tr=" + encodeURIComponent(tracker);
  }).join("");
}
function addTorrent(hash, trackers, callback) {
  var torrent = torrents[hash];
  if (!torrent) {
    torrent = torrents[hash] = { hash: hash, id: "", files: null, waiting: [], streams: {} };
    sendEngine("add\t" + hash + "\t" + magnetFor(hash, trackers));
  }
  if (torrent.files) return callback(null, torrent);
  onceWithin(METADATA_TIMEOUT_MS, torrent.waiting, callback);
}
function chooseFile(files, index) {
  var requested = null;
  var largest = null;
  (files || []).forEach(function (file) {
    if (file.index === index) requested = file;
    if (VIDEO_FILE.test(file.path || "") && (!largest || file.size > largest.size)) largest = file;
  });
  if (requested && VIDEO_FILE.test(requested.path || "")) return requested;
  return largest;
}
function streamFor(hash, index, trackers, callback) {
  startEngine(function (startError) {
    if (startError) return callback(startError);
    addTorrent(hash, trackers, function (addError, torrent) {
      if (addError) return callback(addError);
      var file = chooseFile(torrent.files, index);
      if (!file) return callback("no video file found in torrent");
      var entry = torrent.streams[file.index];
      if (entry && entry.url) return callback(null, entry);
      if (!entry) {
        entry = torrent.streams[file.index] = { url: "", id: "", size: file.size, waiting: [] };
        sendEngine("prepare\t" + hash + ":" + file.index + "\t" + torrent.id + "\t" + file.index);
      }
      onceWithin(STREAM_TIMEOUT_MS, entry.waiting, callback);
    });
  });
}
function parseAddress(requestUrl) {
  var parsed = url.parse(String(requestUrl || ""), true);
  var match = String(parsed.pathname || "").match(/^\/([0-9a-f]{40})\/(\d+)\/?$/i);
  if (!match) return null;
  return {
    hash: match[1].toLowerCase(),
    index: parseInt(match[2], 10),
    trackers: parsed.query.tr ? [].concat(parsed.query.tr) : []
  };
}
function sendJson(response, value, status) {
  response.writeHead(status || 200, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*"
  });
  response.end(JSON.stringify(value));
}
function dropOtherTorrents(hash) {
  Object.keys(torrents).forEach(function (other) {
    if (other !== hash) {
      var old = torrents[other];
      delete torrents[other];
      settle(old.waiting, "replaced by another torrent");
      Object.keys(old.streams).forEach(function (index) {
        settle(old.streams[index].waiting, "replaced by another torrent");
      });
      if (old.id) sendEngine("remove\t" + old.id);
    }
  });
}
function handleRequest(request, response) {
  lastUse = Date.now();
  var parsed = url.parse(request.url, true);
  if (parsed.pathname === "/health") return sendJson(response, { ok: true, version: "0.11.0", engine: !!engine });
  if (parsed.pathname === "/stats.json") return sendJson(response, { running: !!engine, torrents: Object.keys(torrents).length });
  var prepareOnly = parsed.pathname.indexOf("/prepare/") === 0;
  var addressUrl = prepareOnly
    ? "/" + parsed.pathname.substring(9) + (parsed.search || "")
    : request.url;
  var address = parseAddress(addressUrl);
  if (!address) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  dropOtherTorrents(address.hash);
  streamFor(address.hash, address.index, address.trackers, function (error, entry) {
    if (error) {
      log("torrent " + address.hash + ": " + error);
      if (prepareOnly) return sendJson(response, { error: String(error) }, error === "timeout" ? 504 : 503);
      response.writeHead(error === "timeout" ? 504 : 503, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
      response.end(String(error));
      return;
    }
    if (!entry.url || !/^https?:\/\//i.test(entry.url)) {
      if (prepareOnly) return sendJson(response, { error: "torrent engine returned an invalid stream URL" }, 502);
      response.writeHead(502);
      response.end("torrent engine returned an invalid stream URL");
      return;
    }
    if (prepareOnly) return sendJson(response, { url: entry.url, size: entry.size }, 200);
    response.writeHead(302, { Location: entry.url, "Cache-Control": "no-store" });
    response.end();
  });
}

var server = http.createServer(handleRequest);
server.on("error", function (error) {
  serverError = error.message || String(error);
  log("HTTP server error: " + serverError);
  settle(serverWaiters, serverError);
});
server.listen(PORT, "127.0.0.1", function () {
  serverReady = true;
  log("torrent HTTP bridge listening on 127.0.0.1:" + PORT);
  settle(serverWaiters, null, true);
});

service.register("start", function (message) {
  if (serverReady) return message.respond({ returnValue: true, ready: true, port: PORT });
  if (serverError) return message.respond({ returnValue: false, error: serverError });
  serverWaiters.push(function (error) {
    message.respond(error
      ? { returnValue: false, error: error }
      : { returnValue: true, ready: true, port: PORT });
  });
});
service.register("stop", function (message) {
  stopEngine();
  message.respond({ returnValue: true, stopped: true });
});
service.register("test", function (message) {
  startEngine(function (error) {
    if (error) return message.respond({ returnValue: false, error: error });
    var version = engine && engine.version ? engine.version : "desconocida";
    stopEngine(function () {
      message.respond({ returnValue: true, engineReady: true, engineVersion: version });
    });
  });
});
service.register("status", function (message) {
  message.respond({
    returnValue: true,
    ready: serverReady,
    running: !!engine,
    engineReady: !!(engine && engine.ready),
    engineBinary: fs.existsSync(ENGINE_PATH),
    torrents: Object.keys(torrents).length
  });
});

setInterval(function () {
  if (!engine || !engine.ready) return;
  sendEngine("stats");
  if (engine.stats && !engine.stats.streams && !engine.stats.requests && Date.now() - lastUse > ENGINE_IDLE_MS) {
    log("stopping idle torrent engine");
    stopEngine();
  }
}, 30000);
