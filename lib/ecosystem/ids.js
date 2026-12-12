/** Permanent NEON metaphor identifiers. Never infer these from content or tags. */
export const ECOSYSTEM_VERSION = 1
export const MAX_ECOSYSTEM_IDS = 6
export const ECOSYSTEM_IDS = Object.freeze([
  'anglerfish','tiger','octopus','chameleon','spider','mosquito','parasitic-wasp',
  'cuckoo','crab','ant','penguin','bee','shrimp','beaver','gecko',
  'raven','bison','owl','pangolin','elephant','dolphin','meerkat','eagle','turtle',
])
const allowed = new Set(ECOSYSTEM_IDS)
export function validEcosystemIds(value) {
  return Array.isArray(value) && value.length <= MAX_ECOSYSTEM_IDS &&
    new Set(value).size === value.length && value.every(id => typeof id === 'string' && allowed.has(id))
}
