// Turn src/lib.js into a classic script exposing window.BAYOU, so the page runs
// the same functions the build and the tests run, with no bundler and no server.
export function toBrowser(source) {
  const names = [...source.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
  return '// GENERATED from src/lib.js by src/build.mjs. Do not edit.\n' +
    '(function () {\n' + source.replace(/^export /gm, '') +
    `window.BAYOU = { ${names.join(', ')} };\n})();\n`;
}
