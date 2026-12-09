/**
 * The preview guard (plan batch DEF-035a). Red stub: the interface only.
 */

/** @param {string} _path @returns {boolean} */
export function isBuildRelevant(_path) {
  throw new Error("should-build-preview: not implemented");
}

/**
 * @param {{ vercelEnv: string | undefined, changedFiles: string[] | null }} _input
 * @returns {{ result: "build" | "skip", reason: string }}
 */
export function decide(_input) {
  throw new Error("should-build-preview: not implemented");
}

/** @param {Record<string, string | undefined>} _env @returns {string | null} */
export function repoUrl(_env) {
  throw new Error("should-build-preview: not implemented");
}
