// Tests import the built site, so they exercise exactly the files that ship.
// SITE_DIR is set by ./test to the Nix build output.
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const SITE_DIR = process.env.SITE_DIR;
if (!SITE_DIR) throw new Error('SITE_DIR is not set; run tests through ./test');

export function siteModule(rel) {
  return import(pathToFileURL(path.join(SITE_DIR, rel)).href);
}
