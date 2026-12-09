import { findCachedPokemon, cachePokemon } from "./storage.js";

const API = "https://pokeapi.co/api/v2";
const MOVE_LOOKUP_LIMIT = 50; // máximo de movimientos de la lista que se revisan por Pokémon
const FALLBACK_MOVE = { name: "placaje", power: 40, type: "normal" };

// Pasa "  Mr Mime ", "#25" o "Flabébé" a "mr-mime", "25" o "flabebe".
function normalizeQuery(query) {
  return String(query)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^#/, "")
    .replace(/\s+/g, "-");
}

async function getJSON(url, notFoundMessage) {
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error("No hay conexión con la PokéAPI. Revisá tu internet e intentá de nuevo.");
  }
  if (response.status === 404) throw new Error(notFoundMessage);
  if (!response.ok) throw new Error(`La PokéAPI respondió con el error ${response.status}. Intentá de nuevo.`);
  return response.json();
}

export async function searchPokemon(query) {
  const clean = normalizeQuery(query);
  if (!clean) throw new Error("Escribí un nombre o número para buscar.");
  if (!/^[a-z0-9-]+$/.test(clean)) throw new Error("Usá solo letras, números o guiones. Ejemplo: mr-mime o 25.");

  // Caché primero: si ya está guardado, no se hace ningún fetch.
  const cached = findCachedPokemon(clean);
  if (cached) return cached;

  const data = await getJSON(`${API}/pokemon/${clean}`, "No encontramos ese Pokémon. Revisá el nombre o número.");
  const cachedById = findCachedPokemon(String(data.id));
  if (cachedById) return cachedById;

  // Se recorren los movimientos hasta juntar 4 que hagan daño (power distinto de null).
  const moves = [];
  for (const entry of data.moves.slice(0, MOVE_LOOKUP_LIMIT)) {
    if (moves.length === 4) break;
    const moveData = await getJSON(entry.move.url, "No se encontró un movimiento del Pokémon. Intentá de nuevo.");
    if (typeof moveData.power === "number" && moveData.power > 0) {
      moves.push({ name: moveData.name, power: moveData.power, type: moveData.type?.name || "normal" });
    }
  }
  while (moves.length < 4) moves.push({ ...FALLBACK_MOVE });

  const stats = Object.fromEntries(data.stats.map(item => [item.stat.name, item.base_stat]));
  const pokemon = {
    id: data.id,
    name: data.name,
    sprite: data.sprites?.front_default || data.sprites?.other?.["official-artwork"]?.front_default || "",
    types: data.types.map(item => item.type.name),
    stats: {
      hp: stats.hp || 1,
      attack: stats.attack || 1,
      defense: stats.defense || 1,
      speed: stats.speed || 1
    },
    moves
  };
  cachePokemon(pokemon);
  return pokemon;
}

export function getPokemonById(id) {
  return searchPokemon(String(id));
}
