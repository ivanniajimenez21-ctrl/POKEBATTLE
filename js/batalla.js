export function calculateDamage(power, attack, defense) {
  return Math.max(1, Math.floor((power * attack) / Math.max(1, defense) * 0.5));
}
export function createCombatant(pokemon) {
  return { ...structuredClone(pokemon), currentHp: pokemon.stats.hp };
}
export function applyMove(attacker, defender, move) {
  const damage = calculateDamage(move.power, attacker.stats.attack, defender.stats.defense);
  defender.currentHp = Math.max(0, defender.currentHp - damage);
  return { damage, remainingHp: defender.currentHp, fainted: defender.currentHp === 0 };
}
export function randomMove(pokemon) {
  return pokemon.moves[Math.floor(Math.random() * pokemon.moves.length)];
}
