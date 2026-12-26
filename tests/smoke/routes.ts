// Committed per-site smoke manifest. `tests/smoke/pages.spec.ts` iterates this
// list, asserting each route returns its expected status and paints a hydration
// marker with no console errors. This ships the SAFE DEFAULT every reddoor-starter
// clone inherits; each site's figma-slices build grows the list as real routes
// land (add `{ path, name, hydrationMarker }` entries).
//
// NOTE on the default `/` entry: on the bare placeholder starter, `/`
// intentionally 404s (getByUID("page","home") can't resolve against the
// placeholder repo → error(404)), so the entry below gates its expectation on
// the repository name — mirroring `isPlaceholderRepo` in src/lib/prismicio.ts
// and the entries() prerender guard in the home route. The moment a fork wires
// a real Prismic repo in prismic.config.json, the same entry expects 200
// with zero edits. The hydration marker is the shared layout footer, present on
// every page including the error page, under the `data-hydrated` the root layout
// sets once the client bundle runs: `footer` alone is in the server's HTML, so
// it passed on a page whose script never loaded.

// Playwright runs this file as native ESM in Node, where JSON imports require
// the explicit attribute (unlike Vite-bundled src/lib/prismicio.ts).
import { HYDRATED } from "../hydrated.ts";
import prismicConfig from "../../prismic.config.json" with { type: "json" };

export type SmokeRoute = {
  /** Route path to visit, e.g. "/" or "/about". */
  path: string;
  /** Human-readable label used in the test title. */
  name: string;
  /** CSS selector asserted visible after load (hydration proof). Default: skip. */
  hydrationMarker?: string;
  /** Expected HTTP status. Default: 200. */
  expectStatus?: number;
};

// Same resolution order as src/lib/prismicio.ts (VITE_PRISMIC_ENVIRONMENT
// override, then prismic.config.json). This file runs in the Playwright
// process, so read process.env rather than import.meta.env.
const PLACEHOLDER_SENTINEL = "your-prismic-repo-name";
const repositoryName = process.env.VITE_PRISMIC_ENVIRONMENT || prismicConfig.repositoryName;
const isPlaceholderRepo = repositoryName === PLACEHOLDER_SENTINEL;

// The env-var route to the sentinel is a LOCAL-ONLY hatch (#120). Under CI or
// Netlify it would flip `/`'s expectation to 404 and pass — the smoke half of a
// gate agreeing with a build that emitted no home page. Throw, never flip:
// Playwright fails to load this manifest and the run exits non-zero. Mirrors
// the guard in sveltekit.config.js, which reads the same variable at build time.
if (
  process.env.VITE_PRISMIC_ENVIRONMENT === PLACEHOLDER_SENTINEL &&
  (process.env.CI || process.env.NETLIFY)
) {
  throw new Error(
    `VITE_PRISMIC_ENVIRONMENT=${PLACEHOLDER_SENTINEL} is a local-only hatch and is set in ` +
      "CI/Netlify: it would make this smoke run expect no home page and pass. Unset it " +
      "there; a site whose Prismic repository is not ready should stay red, or keep the " +
      "sentinel in prismic.config.json.",
  );
}

const SITE_PATHS: Array<[string, string]> = [
  ["/", "home"],
  ["/projects", "projects"],
  ["/about-us", "about us"],
  ["/contact", "contact"],
  ["/projects/palos-verdes-cove", "project: palos verdes cove"],
  ["/projects/pv-malaga-cove", "project: malaga cove"],
  ["/projects/manhattan-beach", "project: manhattan beach"],
  ["/projects/hermosa-home-gym", "project: hermosa home gym"],
  ["/projects/palos-verdes-north", "project: palos verdes north"],
  ["/projects/palos-verdes-west", "project: palos verdes west"],
];

// Filesystem routes answer 200 whatever the Prismic repository: they do not
// read the CMS, so they take no placeholder gate.
const STATIC_PATHS: Array<[string, string]> = [["/privacy", "privacy policy"]];

export const smokeRoutes: SmokeRoute[] = [
  ...STATIC_PATHS.map(([path, name]) => ({ path, name, hydrationMarker: `${HYDRATED} footer` })),
  ...SITE_PATHS.map(([path, name]) =>
    isPlaceholderRepo
      ? {
          path,
          name: `${name} — placeholder repo, expecting 404`,
          hydrationMarker: `${HYDRATED} footer`,
          expectStatus: 404,
        }
      : { path, name, hydrationMarker: `${HYDRATED} footer` },
  ),
];
