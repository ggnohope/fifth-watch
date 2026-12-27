# Fifth Watch (Canh Năm)

![A ninja leaps past the full moon over a snowy courtyard](docs/gallery/leap.jpg)

A hidden-role card game for 4 to 11 people in the browser, on a 3D table drawn in ink and snow. Two houses, Moth and
Viper, send their people into the same courtyard. Nobody knows who is who. In five watches of the night everybody
looks, tricks and strikes; at dawn the house with the best rank still standing wins the round. Computer players can
fill empty seats. The page speaks Vietnamese and English.

Play: https://fifth-watch.onrender.com (a free server: after a quiet while the first visit takes about a minute)

The rules follow the board game *Night of the Ninja* by Justin Gary (Brotherwise Games). Names, characters, symbols
and all pictures here are our own. This is a private fan project, not affiliated with or endorsed by the makers.

## Gallery

All pictures are taken in the game itself, drawn by its own renderer.

<table>
  <tr>
    <td width="50%"><img src="docs/gallery/judge.jpg" alt="A judge raises his blade before the moon, the condemned kneels"><br><sub>The Judge</sub></td>
    <td width="50%"><img src="docs/gallery/sleepwalker.jpg" alt="A sleepwalker in a straw hat strikes in the dark"><br><sub>The Sleepwalker</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/gallery/after-the-cut.jpg" alt="Crows rise in the moment after the cut"><br><sub>The moment after</sub></td>
    <td width="50%"><img src="docs/gallery/table.jpg" alt="The table from above, the last lantern burning red"><br><sub>The fifth watch: one lantern still burns</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/gallery/dawn.jpg" alt="A green coiled viper brushed on the snow inside the ring of players"><br><sub>Dawn: House Viper wins the round</sub></td>
    <td width="50%"><img src="docs/gallery/eleven-players.jpg" alt="Eleven ninjas round a wide ring of benches"><br><sub>A table for eleven</sub></td>
  </tr>
</table>

## Run it

Needs Java 21 and Node 22.

```bash
cd client && npm install && npm run build     # the page, into client/dist
cd ../server && ./mvnw spring-boot:run        # http://localhost:8080
```

While working on the page, keep the server running and use Vite, which passes the socket on:

```bash
cd client && npm run dev                      # http://localhost:5173
```

One file for a server: `cd server && ./mvnw package`, then `java -jar target/fifth-watch.jar`. Or `docker build -t fifth-watch .`.

| Setting | Meaning |
| --- | --- |
| `PORT` | default 8080 |
| `DATA_DIR` | where rooms are kept, default `data`; `none` keeps them in memory only |

## Deploy

Every push to `main` runs `.github/workflows/ci.yml`: types, all tests, and whole games over real sockets against both the
jar and the Docker image with 512 MB. Only when that is green does Render build and publish it (`render.yaml`). The free
plan has no disk, so running games end with a new deploy; mount one at `/app/data` to keep them.

## How it is built

- `server/`: Java 21, Spring Boot. It owns every rule and sends each player only what that player may know. A room is
  a list of events; after a restart it is rebuilt by playing them again.
- `client/`: React, TypeScript, Vite. `src/table3d` is the live table on a small WebGL2 renderer of our own, without a 3D library.
- `docs/rules.md`: the rules exactly as the engine plays them, with the choices we made where the rulebook is silent.
- `docs/contract.md`: messages, events and the 3D table's interface. Change it together with `client/src/shared/types.ts`.

## Tests

```bash
cd server && ./mvnw test                                        # rules, secrecy, rooms, computer players
cd client && npx tsc --noEmit                                   # types
node scripts/smoke-multiplayer.mjs http://localhost:8080 7      # seven people play a whole game over real sockets
```
