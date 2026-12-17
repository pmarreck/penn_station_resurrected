// Unit tests use the same pinned Three.js input as the browser bundle.
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const site = process.env.THREE_DIR;
if (!site) throw new Error('THREE_DIR is not set; run tests through ./test');
const base = pathToFileURL(site.endsWith('/') ? site : site + '/').href;

register('data:text/javascript,' + encodeURIComponent(`
const base = ${JSON.stringify(base)};
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: base + 'build/three.module.js', shortCircuit: true };
  if (specifier.startsWith('three/addons/')) {
    return { url: base + 'examples/jsm/' + specifier.slice('three/addons/'.length), shortCircuit: true };
  }
  return next(specifier, context);
}
`));
