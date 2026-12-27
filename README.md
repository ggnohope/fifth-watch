# Fifth Watch (Canh Năm)

A hidden-role card game for 4 to 11 people in the browser, on a 3D table drawn in ink and snow. Two houses, Moth and
Viper, send their people into the same courtyard. Nobody knows who is who. In five watches of the night everybody
looks, tricks and strikes; at dawn the house with the best rank still standing wins the round. Computer players can
fill empty seats. The page speaks Vietnamese and English.

Play: https://fifth-watch.onrender.com (a free server: after a quiet while the first visit takes about a minute)

The rules follow the board game *Night of the Ninja* by Justin Gary (Brotherwise Games). Names, characters, symbols
and all pictures here are our own. This is a private fan project, not affiliated with or endorsed by the makers.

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
