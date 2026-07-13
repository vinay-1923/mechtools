// In this monorepo, apps/mobile pulls in React 19 (React Native), while this
// Next.js app needs React 18. npm's workspace hoisting puts a single copy of
// `styled-jsx` (a transitive dependency of `next`) at the repo-root
// node_modules, and since npm does not structurally enforce peerDependency
// versions during hoisting, styled-jsx's `require('react')` walks up to the
// root node_modules and picks up React 19 instead of this app's React 18.
// That mismatch crashes Next's static HTML export (`Cannot read properties
// of null (reading 'useContext')`) on prerendered pages like /404 and /500.
//
// Fix: point styled-jsx's own node_modules at this app's React copies so
// Node's module resolution finds the matching version first. This is a
// best-effort, non-fatal postinstall step scoped entirely to apps/web.
const fs = require('fs');
const path = require('path');

function link(targetDir, name) {
  const webModule = path.join(__dirname, '..', 'node_modules', name);
  if (!fs.existsSync(webModule)) return;
  const linkPath = path.join(targetDir, name);
  try {
    fs.mkdirSync(targetDir, { recursive: true });
    if (fs.existsSync(linkPath)) fs.rmSync(linkPath, { recursive: true, force: true });
    fs.symlinkSync(path.relative(targetDir, webModule), linkPath, 'junction');
  } catch {
    // best-effort only; a mismatch here just means dev/build may hit the
    // known styled-jsx/React version issue and should be fixed manually.
  }
}

function findStyledJsxRoots() {
  const candidates = [
    path.join(__dirname, '..', '..', '..', 'node_modules', 'styled-jsx'),
    path.join(__dirname, '..', 'node_modules', 'next', 'node_modules', 'styled-jsx'),
  ];
  return candidates.filter((p) => fs.existsSync(p));
}

for (const styledJsxDir of findStyledJsxRoots()) {
  const nested = path.join(styledJsxDir, 'node_modules');
  link(nested, 'react');
  link(nested, 'react-dom');
}
