import {
  getProfiles, saveProfiles, getActiveProfile, getActiveProfileId,
  setActiveProfileId, createId
} from "./storage.js";
import { searchPokemon, getPokemonById } from "./api.js";
import { createCombatant, applyMove, randomMove } from "./batalla.js";
import { escapeHTML, showMessage, showView, emptyState, renderPokemonCard, markField, prettyName } from "./ui.js";

const $ = selector => document.querySelector(selector);
const MAX_TEAM_SIZE = 6;
const AI_TEAM_SIZE = 3;
const AI_POOL = [1, 4, 7, 25, 39, 52, 133, 150, 6, 9, 3, 26]; // Pokémon de la primera generación
const PROTECTED_VIEWS = ["equipos", "duelo"];

let foundPokemon = null;
let battle = null;
let editing = null; // { kind: "profile" | "team", id } → formulario de renombrar abierto

// ---------- Datos ----------

// Guarda la lista de perfiles. Si falla (por ejemplo, sin espacio), muestra el error.
function persist(profiles) {
  try {
    saveProfiles(profiles);
    return true;
  } catch (error) {
    showMessage(error.message, "error");
    return false;
  }
}

// Modifica un perfil y guarda. Si mutate devuelve false, no se guarda nada.
function updateProfile(profileId, mutate) {
  const profiles = getProfiles();
  const profile = profiles.find(item => item.id === profileId);
  if (!profile) return false;
  if (mutate(profile) === false) return false;
  return persist(profiles);
}

function requireProfile() {
  const profile = getActiveProfile();
  if (!profile) {
    showMessage("Primero creá o seleccioná un perfil de entrenador.", "error");
    showView("perfiles");
    return null;
  }
  return profile;
}

// ---------- Validaciones (devuelven el mensaje de error, o "" si todo está bien) ----------

function validateProfileName(name, profiles, currentId = null) {
  if (!name) return "Escribí un nombre para el entrenador.";
  if (name.length < 3 || name.length > 20) return "El nombre debe tener entre 3 y 20 caracteres.";
  const repeated = profiles.some(item => item.id !== currentId && item.name.toLowerCase() === name.toLowerCase());
  return repeated ? "Ya existe un entrenador con ese nombre." : "";
}

function validateTeamName(name, teams, currentId = null) {
  if (!name) return "Escribí un nombre para el equipo.";
  if (name.length > 30) return "El nombre del equipo no puede superar 30 caracteres.";
  const repeated = teams.some(item => item.id !== currentId && item.name.toLowerCase() === name.toLowerCase());
  return repeated ? "Ya existe un equipo con ese nombre en este perfil." : "";
}

// ---------- Render de perfiles y equipos ----------

function isEditing(kind, id) {
  return editing?.kind === kind && editing?.id === id;
}

function inlineEditMarkup(kind, item) {
  const isProfile = kind === "profile";
  const label = isProfile ? "Nuevo nombre del entrenador" : "Nuevo nombre del equipo";
  const min = isProfile ? 3 : 1;
  const max = isProfile ? 20 : 30;
  return `<form class="card inline-edit" data-id="${escapeHTML(item.id)}">
    <div class="inline-edit-body">
      <label for="edit-input">${label}</label>
      <input id="edit-input" name="nombre" type="text" minlength="${min}" maxlength="${max}" required autocomplete="off" value="${escapeHTML(item.name)}">
      <p id="edit-input-error" class="field-error" role="alert"></p>
    </div>
    <div class="card-actions">
      <button class="button primary" type="submit">Guardar</button>
      <button class="button secondary" type="button" data-action="cancel-edit">Cancelar</button>
    </div>
  </form>`;
}

function focusEditInput() {
  const input = $("#edit-input");
  if (input) input.focus();
}

function renderProfiles() {
  const profiles = getProfiles();
  const activeId = getActiveProfileId();
  $("#lista-perfiles").innerHTML = profiles.length ? profiles.map(profile => {
    if (isEditing("profile", profile.id)) return inlineEditMarkup("profile", profile);
    const id = escapeHTML(profile.id);
    return `<article class="card">
      <div>
        <h3>${escapeHTML(profile.name)} ${profile.id === activeId ? "⭐" : ""}</h3>
        <p>Victorias: ${profile.wins} · Derrotas: ${profile.losses} · Equipos: ${profile.teams.length}</p>
      </div>
      <div class="card-actions">
        <button class="button primary" type="button" data-action="select-profile" data-id="${id}">Seleccionar</button>
        <button class="button secondary" type="button" data-action="rename-profile" data-id="${id}">Renombrar</button>
        <button class="button danger" type="button" data-action="delete-profile" data-id="${id}">Eliminar</button>
      </div>
    </article>`;
  }).join("") : emptyState("Todavía no hay perfiles. Creá el primero con el formulario.");
  focusEditInput();
}

function renderTeams() {
  const profile = getActiveProfile();
  $("#perfil-activo-equipos").textContent = profile
    ? `Entrenador activo: ${profile.name}`
    : "Seleccioná un perfil para administrar sus equipos.";
  $("#form-equipo").hidden = !profile;
  const list = $("#lista-equipos");
  if (!profile) {
    list.innerHTML = emptyState("No hay un perfil activo. Seleccioná uno en Perfiles.");
    return;
  }
  list.innerHTML = profile.teams.length ? profile.teams.map(team => {
    if (isEditing("team", team.id)) return inlineEditMarkup("team", team);
    const teamId = escapeHTML(team.id);
    const pokemonList = team.pokemon.length
      ? team.pokemon.map(pokemon => `<p>${escapeHTML(pokemon.name)}
          <button type="button" class="text-button" data-action="remove-pokemon" data-team-id="${teamId}" data-pokemon-id="${pokemon.id}" aria-label="Quitar a ${escapeHTML(pokemon.name)} del equipo ${escapeHTML(team.name)}">Quitar</button></p>`).join("")
      : `<p class="muted">Equipo vacío.</p>`;
    return `<article class="card">
      <div>
        <h3>${escapeHTML(team.name)}</h3>
        <p>${team.pokemon.length}/${MAX_TEAM_SIZE} Pokémon</p>
        <div class="team-pokemon-list">${pokemonList}</div>
      </div>
      <div class="card-actions">
        <button class="button secondary" type="button" data-action="rename-team" data-id="${teamId}">Renombrar</button>
        <button class="button danger" type="button" data-action="delete-team" data-id="${teamId}">Eliminar</button>
      </div>
    </article>`;
  }).join("") : emptyState("Todavía no creaste equipos.");
  focusEditInput();
}

function renderDuelSetup() {
  const profile = getActiveProfile();
  const placeholder = profile ? "Seleccioná un equipo" : "Seleccioná primero un perfil";
  const options = profile ? profile.teams.map(team =>
    `<option value="${escapeHTML(team.id)}">${escapeHTML(team.name)} (${team.pokemon.length} Pokémon)</option>`).join("") : "";
  $("#equipo-duelo").innerHTML = `<option value="">${placeholder}</option>${options}`;
}

function switchView(name) {
  editing = null;
  if (PROTECTED_VIEWS.includes(name) && !requireProfile()) return;
  showView(name);
  if (name === "perfiles") renderProfiles();
  if (name === "equipos") renderTeams();
  if (name === "duelo") renderDuelSetup();
}

document.querySelectorAll("[data-view]").forEach(button => {
  button.addEventListener("click", event => {
    event.preventDefault();
    switchView(button.dataset.view);
  });
});

// ---------- Perfiles ----------

$("#form-perfil").addEventListener("submit", event => {
  event.preventDefault();
  const input = $("#nombre-perfil");
  const name = input.value.trim();
  const profiles = getProfiles();
  if (!markField(input, validateProfileName(name, profiles))) return;
  profiles.push({ id: createId(), name, wins: 0, losses: 0, teams: [] });
  if (!persist(profiles)) return;
  event.target.reset();
  input.setAttribute("aria-invalid", "false");
  renderProfiles();
  showMessage(`Entrenador ${name} creado correctamente.`);
});

$("#lista-perfiles").addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "cancel-edit") {
    editing = null;
    renderProfiles();
    return;
  }
  const profile = getProfiles().find(item => item.id === button.dataset.id);
  if (!profile) return;

  if (action === "select-profile") {
    setActiveProfileId(profile.id);
    editing = null;
    showMessage(`Entrenador activo: ${profile.name}.`);
    switchView("equipos");
  } else if (action === "rename-profile") {
    editing = { kind: "profile", id: profile.id };
    renderProfiles();
  } else if (action === "delete-profile") {
    if (!confirm(`¿Eliminar al entrenador ${profile.name} y todos sus equipos?`)) return;
    if (!persist(getProfiles().filter(item => item.id !== profile.id))) return;
    if (getActiveProfileId() === profile.id) setActiveProfileId(null);
    editing = null;
    renderProfiles();
    renderDuelSetup();
    showMessage("Entrenador eliminado.");
  }
});

$("#lista-perfiles").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.target;
  const input = form.querySelector("input");
  const profiles = getProfiles();
  const profile = profiles.find(item => item.id === form.dataset.id);
  if (!profile) return;
  const name = input.value.trim();
  if (!markField(input, validateProfileName(name, profiles, profile.id))) return;
  profile.name = name;
  if (!persist(profiles)) return;
  editing = null;
  renderProfiles();
  renderDuelSetup();
  showMessage("Entrenador renombrado.");
});

// ---------- Equipos ----------

$("#form-equipo").addEventListener("submit", event => {
  event.preventDefault();
  const profile = requireProfile();
  if (!profile) return;
  const input = $("#nombre-equipo");
  const name = input.value.trim();
  if (!markField(input, validateTeamName(name, profile.teams))) return;
  updateProfile(profile.id, item => { item.teams.push({ id: createId(), name, pokemon: [] }); });
  event.target.reset();
  input.setAttribute("aria-invalid", "false");
  renderTeams();
  renderDuelSetup();
  showMessage("Equipo creado correctamente.");
});

$("#lista-equipos").addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "cancel-edit") {
    editing = null;
    renderTeams();
    return;
  }
  const profile = requireProfile();
  if (!profile) return;
  const teamId = button.dataset.id || button.dataset.teamId;
  const team = profile.teams.find(item => item.id === teamId);
  if (!team) return;

  if (action === "rename-team") {
    editing = { kind: "team", id: team.id };
    renderTeams();
  } else if (action === "delete-team") {
    if (!confirm(`¿Eliminar el equipo ${team.name}?`)) return;
    updateProfile(profile.id, item => { item.teams = item.teams.filter(t => t.id !== team.id); });
    renderTeams();
    renderDuelSetup();
    showMessage("Equipo eliminado.");
  } else if (action === "remove-pokemon") {
    const pokemonId = Number(button.dataset.pokemonId);
    const pokemon = team.pokemon.find(item => item.id === pokemonId);
    if (!pokemon || !confirm(`¿Quitar a ${pokemon.name} del equipo ${team.name}?`)) return;
    updateProfile(profile.id, item => {
      const target = item.teams.find(t => t.id === team.id);
      target.pokemon = target.pokemon.filter(p => p.id !== pokemonId);
    });
    renderTeams();
    renderDuelSetup();
    showMessage(`${pokemon.name} salió del equipo.`);
  }
});

$("#lista-equipos").addEventListener("submit", event => {
  event.preventDefault();
  const profile = requireProfile();
  if (!profile) return;
  const form = event.target;
  const input = form.querySelector("input");
  const name = input.value.trim();
  if (!markField(input, validateTeamName(name, profile.teams, form.dataset.id))) return;
  updateProfile(profile.id, item => {
    const team = item.teams.find(t => t.id === form.dataset.id);
    if (!team) return false;
    team.name = name;
  });
  editing = null;
  renderTeams();
  renderDuelSetup();
  showMessage("Equipo renombrado.");
});

// ---------- Pokédex ----------

$("#form-busqueda").addEventListener("submit", async event => {
  event.preventDefault();
  const input = $("#busqueda-pokemon");
  const query = input.value.trim();
  if (!markField(input, query ? "" : "Escribí un nombre o número para buscar.")) return;

  const button = event.target.querySelector("button[type='submit']");
  const message = $("#mensaje-busqueda");
  $("#resultado-pokemon").innerHTML = "";
  message.className = "muted";
  message.innerHTML = `<span class="spinner" aria-hidden="true"></span>Buscando en la PokéAPI...`;
  button.disabled = true;
  try {
    foundPokemon = await searchPokemon(query);
    message.textContent = "¡Pokémon encontrado!";
    $("#resultado-pokemon").innerHTML = renderPokemonCard(foundPokemon, getActiveProfile());
  } catch (error) {
    foundPokemon = null;
    message.className = "error-text";
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

$("#resultado-pokemon").addEventListener("click", event => {
  if (event.target.id !== "agregar-pokemon" || !foundPokemon) return;
  const profile = getActiveProfile();
  if (!profile) return;
  const select = $("#equipo-para-agregar");
  const team = profile.teams.find(item => item.id === select.value);
  let error = "";
  if (!team) error = "Seleccioná un equipo.";
  else if (team.pokemon.length >= MAX_TEAM_SIZE) error = `Ese equipo ya tiene ${MAX_TEAM_SIZE} Pokémon.`;
  else if (team.pokemon.some(item => item.id === foundPokemon.id)) error = "Ese Pokémon ya está en el equipo.";
  if (!markField(select, error)) return;

  updateProfile(profile.id, item => {
    item.teams.find(t => t.id === team.id).pokemon.push(foundPokemon);
  });
  renderTeams();
  renderDuelSetup();
  showMessage(`${foundPokemon.name} se agregó a ${team.name}.`);
  $("#resultado-pokemon").innerHTML = renderPokemonCard(foundPokemon, getActiveProfile());
});

// ---------- Duelo ----------

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function hpMarkup(combatant) {
  const hp = Math.max(0, combatant.currentHp);
  const percent = Math.round(hp / combatant.stats.hp * 100);
  return `<div class="combatant">
    ${combatant.sprite ? `<img src="${escapeHTML(combatant.sprite)}" alt="${escapeHTML(combatant.name)}">` : ""}
    <div>
      <div class="combatant-name">${escapeHTML(combatant.name)}</div>
      <div class="hp-track" role="progressbar" aria-valuemin="0" aria-valuemax="${combatant.stats.hp}" aria-valuenow="${hp}"><div class="hp-fill" style="width:${percent}%"></div></div>
      <p class="hp-text">${hp}/${combatant.stats.hp} HP${hp === 0 ? " · Debilitado" : ""}</p>
    </div>
  </div>`;
}

function renderBattle() {
  const player = battle.player[battle.playerIndex];
  const rival = battle.rival[battle.rivalIndex];
  $("#pokemon-jugador").innerHTML = hpMarkup(player);
  $("#pokemon-rival").innerHTML = hpMarkup(rival);
  $("#movimientos-jugador").innerHTML = battle.finished ? "" : player.moves.map((move, index) =>
    `<button type="button" class="move-button" data-move="${index}">${escapeHTML(prettyName(move.name))}<br><small>Poder ${move.power}</small></button>`).join("");
  $("#turno-titulo").textContent = battle.finished ? "Duelo terminado" : `Tu turno: ${player.name}`;
  const log = $("#registro-batalla");
  log.innerHTML = battle.log.slice(-30).map(line => `<p>${escapeHTML(line)}</p>`).join("");
  log.scrollTop = log.scrollHeight;
  $("#resultado-duelo").innerHTML = battle.finished
    ? `<div class="winner">${battle.winner === "player" ? "¡Victoria! Ganaste el duelo." : "Derrota: el rival ganó esta vez. ¡Intentá de nuevo!"}</div>`
    : "";
  $("#nuevo-duelo").hidden = !battle.finished;
}

// Un ataque: el atacante usa un movimiento sobre el defensor y se registra en el log.
function attack(isPlayer, attacker, defender, move) {
  const result = applyMove(attacker, defender, move);
  const who = isPlayer ? `Tu ${attacker.name}` : `${attacker.name} rival`;
  battle.log.push(`${who} usó ${prettyName(move.name)} y causó ${result.damage} de daño. ${defender.name} queda con ${result.remainingHp} HP.`);
  if (result.fainted) battle.log.push(`${defender.name} se debilitó.`);
}

// Termina el duelo si un bando no tiene Pokémon vivos. Actualiza el récord una sola vez.
function checkBattleEnd() {
  const playerAlive = battle.player.some(pokemon => pokemon.currentHp > 0);
  const rivalAlive = battle.rival.some(pokemon => pokemon.currentHp > 0);
  if (playerAlive && rivalAlive) return false;
  battle.finished = true;
  battle.winner = playerAlive ? "player" : "rival";
  battle.log.push(battle.winner === "player" ? "¡Ganaste el duelo!" : "El equipo rival ganó el duelo.");
  updateProfile(battle.profileId, profile => {
    if (battle.winner === "player") profile.wins += 1;
    else profile.losses += 1;
  });
  renderProfiles();
  return true;
}

$("#iniciar-duelo").addEventListener("click", async () => {
  const profile = requireProfile();
  if (!profile) return;
  const select = $("#equipo-duelo");
  const team = profile.teams.find(item => item.id === select.value);
  let error = "";
  if (!team) error = "Seleccioná un equipo.";
  else if (team.pokemon.length === 0) error = "Ese equipo no tiene Pokémon. Agregá al menos uno desde la Pokédex.";
  if (!markField(select, error)) return;

  const button = $("#iniciar-duelo");
  button.disabled = true;
  button.innerHTML = `<span class="spinner" aria-hidden="true"></span>Preparando rival...`;
  try {
    const rivalIds = shuffle(AI_POOL).slice(0, AI_TEAM_SIZE);
    const rivalTeam = await Promise.all(rivalIds.map(getPokemonById));
    battle = {
      profileId: profile.id,
      player: team.pokemon.map(createCombatant),
      rival: rivalTeam.map(createCombatant),
      playerIndex: 0,
      rivalIndex: 0,
      finished: false,
      winner: null,
      log: ["¡Comienza el duelo! Ataca primero el Pokémon más veloz; en empate, el tuyo."]
    };
    $("#seleccion-equipo").hidden = true;
    $("#arena-duelo").hidden = false;
    renderBattle();
  } catch (failure) {
    showMessage(failure.message || "No se pudo preparar el equipo rival.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Iniciar duelo";
  }
});

$("#movimientos-jugador").addEventListener("click", event => {
  const button = event.target.closest("button[data-move]");
  if (!button || !battle || battle.finished) return;
  const player = battle.player[battle.playerIndex];
  const rival = battle.rival[battle.rivalIndex];
  const playerMove = player.moves[Number(button.dataset.move)];
  const rivalMove = randomMove(rival);

  // Orden por velocidad; en empate ataca primero el jugador.
  if (player.stats.speed >= rival.stats.speed) {
    attack(true, player, rival, playerMove);
    if (rival.currentHp > 0) attack(false, rival, player, rivalMove);
  } else {
    attack(false, rival, player, rivalMove);
    if (player.currentHp > 0) attack(true, player, rival, playerMove);
  }

  if (!checkBattleEnd()) {
    if (player.currentHp <= 0) {
      battle.playerIndex = battle.player.findIndex(item => item.currentHp > 0);
      battle.log.push(`¡Adelante, ${battle.player[battle.playerIndex].name}!`);
    }
    if (rival.currentHp <= 0) {
      battle.rivalIndex = battle.rival.findIndex(item => item.currentHp > 0);
      battle.log.push(`El rival envía a ${battle.rival[battle.rivalIndex].name}.`);
    }
  }
  renderBattle();
});

$("#nuevo-duelo").addEventListener("click", () => {
  battle = null;
  $("#arena-duelo").hidden = true;
  $("#seleccion-equipo").hidden = false;
  $("#resultado-duelo").innerHTML = "";
  renderDuelSetup();
});

// ---------- Arranque ----------

function restoreApp() {
  renderProfiles();
  renderDuelSetup();
  if (getActiveProfile()) {
    renderTeams();
    showView("equipos");
  } else {
    showView("perfiles");
  }
}
restoreApp();
