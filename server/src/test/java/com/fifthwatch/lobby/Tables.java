package com.fifthwatch.lobby;

import com.fifthwatch.game.GameView;

import java.util.*;

/** What the room tests share: sockets that keep what they were sent, a store in memory and a clock moved by hand. */
final class Tables {
    private Tables() {}

    static final class Fake implements Connection {
        final List<Map<String, Object>> inbox = new ArrayList<>();
        boolean open = true;

        public void send(String text) { if (open) inbox.add(Json.parseObject(text)); }
        public boolean isOpen() { return open; }
        public void close() { open = false; }

        Map<String, Object> last(String type) {
            for (int i = inbox.size() - 1; i >= 0; i--) if (type.equals(inbox.get(i).get("t"))) return inbox.get(i);
            return null;
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> room() { return (Map<String, Object>) last("state").get("room"); }

        @SuppressWarnings("unchecked")
        Map<String, Object> game() { return (Map<String, Object>) last("state").get("game"); }

        @SuppressWarnings("unchecked")
        Map<String, Object> task() { return game() == null ? null : (Map<String, Object>) game().get("task"); }

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> seats() { return (List<Map<String, Object>>) room().get("seats"); }

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> chat() { return (List<Map<String, Object>>) last("state").get("chat"); }

        String token() { return (String) last("joined").get("token"); }

        String error() { Map<String, Object> e = last("error"); return e == null ? null : (String) e.get("code"); }
    }

    /** Keeps every room's events, like the file store, so a room can be rebuilt as after a restart. */
    static final class MemoryStore implements Store {
        final Map<String, List<Map<String, Object>>> rooms = new LinkedHashMap<>();
        public void append(String code, Map<String, Object> event) {
            // Through JSON and back, as a file would.
            rooms.computeIfAbsent(code, k -> new ArrayList<>()).add(Json.parseObject(Json.write(event)));
        }
        public void delete(String code) { rooms.remove(code); }
        public Map<String, List<Map<String, Object>>> loadAll() { return rooms; }
    }

    static final class Table {
        final MemoryStore store = new MemoryStore();
        long now = 1_000_000;
        Room room = Room.create("TEST1", store, () -> now);

        Fake sit(String name) {
            Fake f = new Fake();
            room.join(f, name, null);
            return f;
        }

        void send(Fake conn, Object... kv) {
            Map<String, Object> m = new LinkedHashMap<>();
            for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
            room.handle(conn, m);
        }

        /** Lets time pass as the server's clock does, a quarter of a second at a time. */
        void pass(long ms) {
            for (long end = now + ms; now < end; ) {
                now += 250;
                room.tick(now);
            }
        }

        Map<String, Object> view(int seat) { return GameView.view(room.game(), seat); }
    }
}
