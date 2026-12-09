const KEYS = {
  profiles: "pokebattle_profiles_v1",
  active: "pokebattle_active_profile_v1",
  cache: "pokebattle_pokemon_cache_v1"
};

function readJSON(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`No se pudo leer ${key}:`, error);
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`No se pudo guardar ${key}:`, error);
    throw new Error("El navegador no pudo guardar los datos. Revisá el espacio disponible.");
  }
}

export function getProfiles() { return readJSON(KEYS.profiles, []); }
export function saveProfiles(profiles) { writeJSON(KEYS.profiles, profiles); }
export function getActiveProfileId() { return readJSON(KEYS.active, null); }
export function setActiveProfileId(id) { writeJSON(KEYS.active, id); }

export function getActiveProfile() {
  const id = getActiveProfileId();
  return getProfiles().find(profile => profile.id === id) || null;
}

// Busca en la caché por número o por nombre exacto. Solo sirve si ya tiene sus 4 movimientos.
export function findCachedPokemon(query) {
  const clean = String(query).trim().toLowerCase();
  const cache = readJSON(KEYS.cache, {});
  return Object.values(cache).find(pokemon =>
    pokemon?.moves?.length === 4 && (String(pokemon.id) === clean || pokemon.name === clean)
  ) || null;
}

export function cachePokemon(pokemon) {
  const cache = readJSON(KEYS.cache, {});
  cache[String(pokemon.id)] = pokemon;
  writeJSON(KEYS.cache, cache);
}

export function createId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
