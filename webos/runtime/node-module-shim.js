// Browser-only replacement for Node's built-in "module" package.
// The asm.js Emscripten loader imports createRequire for its Node.js path.
// webOS runs in a browser, so that path must never be used.
export function createRequire() {
  return function nodeRequireUnavailable(specifier) {
    throw new Error("Node.js require is unavailable in the webOS browser runtime: " + specifier);
  };
}
