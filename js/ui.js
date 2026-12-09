export function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function prettyName(name) {
  return String(name).replace(/-/g, " ");
}

export function showMessage(message, type = "success") {
  const box = document.querySelector("#app-message");
  box.textContent = message;
  box.className = `notice show ${type}`;
  window.clearTimeout(showMessage.timer);
  showMessage.timer = window.setTimeout(() => { box.className = "notice"; }, 4500);
}

// Muestra el error junto al campo (usa el elemento con id "<id del campo>-error").
// Devuelve true si el campo está bien.
export function markField(input, message = "") {
  const errorBox = document.getElementById(`${input.id}-error`);
  input.setAttribute("aria-invalid", message ? "true" : "false");
  if (errorBox) errorBox.textContent = message;
  if (message) input.focus();
  return !message;
}

export function showView(viewName) {
  document.querySelectorAll(".view").forEach(section => {
    section.hidden = section.id !== `vista-${viewName}`;
  });
  document.querySelectorAll(".main-nav [data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === viewName);
  });
}

export function emptyState(message) {
  return `<div class="empty-state">${escapeHTML(message)}</div>`;
}

export function renderPokemonCard(pokemon, profile) {
  const types = pokemon.types.map(type => `<span class="type-pill">${escapeHTML(type)}</span>`).join("");
  const stats = [
    ["HP", pokemon.stats.hp], ["Ataque", pokemon.stats.attack],
    ["Defensa", pokemon.stats.defense], ["Velocidad", pokemon.stats.speed]
  ].map(([label, value]) => `<div class="stat"><strong>${value}</strong><span>${label}</span></div>`).join("");
  const moves = pokemon.moves.map(move => `${escapeHTML(prettyName(move.name))} (poder ${move.power})`).join(" · ");
  const teams = profile?.teams || [];

  let addSection;
  if (!profile) {
    addSection = `<p class="field-help">Creá o seleccioná un perfil para agregar este Pokémon a un equipo.</p>`;
  } else if (!teams.length) {
    addSection = `<p class="field-help">Todavía no tenés equipos. Creá uno en la vista Equipos.</p>`;
  } else {
    const options = teams.map(team => `<option value="${escapeHTML(team.id)}">${escapeHTML(team.name)} (${team.pokemon.length}/6)</option>`).join("");
    addSection = `<div class="add-row">
        <label>Agregar a un equipo<select id="equipo-para-agregar">${options}</select></label>
        <button type="button" class="button primary" id="agregar-pokemon">Agregar Pokémon</button>
      </div>
      <p id="equipo-para-agregar-error" class="field-error" role="alert"></p>`;
  }

  return `<article class="pokemon-card">
    <div class="pokemon-art">${pokemon.sprite ? `<img src="${escapeHTML(pokemon.sprite)}" alt="Imagen de ${escapeHTML(pokemon.name)}">` : "<span>Sin imagen</span>"}</div>
    <div>
      <p class="eyebrow">N.º ${pokemon.id}</p>
      <h2 class="pokemon-name">${escapeHTML(pokemon.name)}</h2>
      <div class="type-list">${types}</div>
      <div class="stats-grid">${stats}</div>
      <h3>Movimientos de combate</h3>
      <p class="muted">${moves}</p>
      ${addSection}
    </div>
  </article>`;
}
