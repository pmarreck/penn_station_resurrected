// Node loader hook: resolve the bare specifiers that the browser's import map
// resolves, pointing them at the three.js copy inside the built site.
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const site = process.env.SITE_DIR;
if (!site) throw new Error('SITE_DIR is not set; run tests through ./test');
const base = pathToFileURL(site.endsWith('/') ? site : site + '/').href;

register('data:text/javascript,' + encodeURIComponent(`
const base = ${JSON.stringify(base)};
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: base + 'vendor/three/build/three.module.js', shortCircuit: true };
  if (specifier.startsWith('three/addons/')) {
    return { url: base + 'vendor/three/examples/jsm/' + specifier.slice('three/addons/'.length), shortCircuit: true };
  }
  return next(specifier, context);
}
`));
