# PokéBattle

**Opción escogida:** Opción A: PokéBattle.

**Repositorio público de GitHub:** https://github.com/ivanniajimenez21-ctrl/POKEBATTLE

## Descripción
Aplicación web de una sola página para crear perfiles de entrenadores, armar equipos Pokémon con datos de la PokéAPI y combatir por turnos contra una IA. No tiene backend: todo se guarda en `localStorage`.

## Requisitos
- Navegador actualizado (Chrome, Edge o Firefox).
- Conexión a Internet para consultar la PokéAPI.
- Visual Studio Code con la extensión Live Server (recomendado) o cualquier servidor local estático.

## Cómo ejecutar
1. Descomprimí el ZIP y abrí la carpeta `POKEBATTLE` en Visual Studio Code.
2. Abrí `index.html` con Live Server (clic derecho → *Open with Live Server*).
3. Alternativa: desde la carpeta del proyecto ejecutá `python -m http.server 5500` y visitá `http://localhost:5500`.
4. No se necesita instalar dependencias ni configurar un backend.

> Importante: la aplicación usa módulos JavaScript (`type="module"`) y `localStorage`, por eso debe abrirse desde un servidor local y no directamente como archivo `file://`.

## Vistas (navegación tipo SPA en un solo `index.html`)
1. **Perfiles:** lista con victorias y derrotas; crear, renombrar (en línea) y eliminar (con confirmación); seleccionar el perfil activo.
2. **Equipos:** lista de equipos del perfil activo; crear, renombrar y eliminar equipos; ver los Pokémon de cada equipo y quitarlos.
3. **Pokédex:** buscar por nombre o número; ficha con sprite, tipos, stats (HP, ataque, defensa, velocidad) y 4 movimientos de combate; agregar a un equipo.
4. **Duelo:** elegir un equipo, enfrentar a un rival de 3 Pokémon, turnos con log, barras de HP y récord actualizado al terminar.

Rutas protegidas: Equipos y Duelo requieren un perfil activo; el duelo no inicia con un equipo vacío. En esos casos se muestra un mensaje o se redirige a Perfiles.

## Validaciones de formularios
- **Perfil:** obligatorio, entre 3 y 20 caracteres, sin repetir el nombre de otro perfil.
- **Equipo:** obligatorio, máximo 30 caracteres, sin repetir dentro del mismo perfil.
- **Agregar Pokémon:** máximo 6 por equipo y sin duplicados dentro del equipo.
- **Buscador:** no se puede buscar vacío; si el Pokémon no existe se muestra un mensaje claro.

Los errores se muestran junto al campo correspondiente, además de la validación nativa de HTML.

## Mecánica de batalla
- **Movimientos:** se recorre la lista `moves` del Pokémon (hasta 50 entradas) y se consulta cada `/move/` hasta juntar 4 movimientos con `power` distinto de `null`. Si faltan, se completa con *placaje* de poder 40.
- **Daño:** `Math.max(1, Math.floor((poderDelMovimiento * ataqueDelAtacante) / defensaDelDefensor * 0.5))`.
- **HP inicial:** stat `hp` del Pokémon.
- **Orden de turno:** ataca primero el Pokémon con mayor `speed`; en empate, el del jugador. Si el primer ataque deja al rival en 0 HP, el rival no ataca en ese turno.
- **Movimiento de la IA:** uno de sus 4 movimientos, elegido al azar.
- **Relevos:** cuando un Pokémon llega a 0 HP entra el siguiente de su equipo, en orden.
- **Fin:** el duelo termina cuando todos los Pokémon de un bando están en 0 HP.
- **Equipo de la IA:** 3 Pokémon elegidos al azar de una lista fija de números de la primera generación.

## Endpoints de la PokéAPI utilizados
- `https://pokeapi.co/api/v2/pokemon/{nombre-o-número}`: datos del Pokémon (sprite, tipos, stats y lista de movimientos).
- `https://pokeapi.co/api/v2/move/{nombre-o-número}`: poder y tipo de cada movimiento (se consulta desde la URL que devuelve el endpoint de Pokémon).

Documentación: https://pokeapi.co/docs/v2

## Caché y almacenamiento
- Cada Pokémon consultado se guarda en `localStorage` con sus 4 movimientos. Si ya está guardado, se usa ese dato y no se vuelve a consultar la API.
- Se guardan en `localStorage`: perfiles (con récord), equipos de cada perfil, caché de Pokémon y perfil activo. Los datos se conservan en el mismo navegador hasta que se borren los datos del sitio.

## Estructura
```text
POKEBATTLE/
├── index.html
├── README.md
├── css/
│   └── estilos.css
└── js/
    ├── app.js       (vistas, formularios, eventos y duelo)
    ├── api.js       (consultas a la PokéAPI y caché de movimientos)
    ├── batalla.js   (fórmula de daño y creación de combatientes)
    ├── storage.js   (lectura y escritura en localStorage)
    └── ui.js        (render de fichas, mensajes y errores)
```

## Diseño responsive
Breakpoints en 900 px, 700 px y 400 px. Pensado para poder jugar el duelo desde el celular.

## Pruebas realizadas antes de entregar
1. Crear dos perfiles y comprobar que no se aceptan nombres repetidos.
2. Renombrar y eliminar un perfil; comprobar la confirmación al eliminar.
3. Crear equipos y probar nombres duplicados dentro del mismo perfil.
4. Buscar `pikachu`, `25` y un nombre inexistente.
5. Agregar Pokémon, comprobar el límite de seis y evitar duplicados.
6. Recargar la página y verificar que perfiles, equipos y perfil activo sigan guardados.
7. Iniciar un duelo con un equipo vacío (debe impedirlo) y con Pokémon (debe permitirlo).
8. Terminar un duelo y revisar el récord de victorias y derrotas.
9. Revisar el diseño en anchos de 400, 700, 1000 y 1440 píxeles.

## Extras
Ninguno.

## Declaración de uso de IA
Utilicé una herramienta de inteligencia artificial como apoyo para planificar, revisar y explicar partes del código. Revisé el proyecto, comprendo su funcionamiento y realicé las pruebas indicadas.
