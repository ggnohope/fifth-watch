package com.fifthwatch.game;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** A game put into a chosen position: who is of which house, holds what, owns which pebbles. */
final class Rig {
    final Game g;

    /** Scrolls by seat, such as "moth1" or "stray". Nobody holds any card yet. */
    Rig(String... houses) { this(10, 7, houses); }

    Rig(int target, long seed, String... houses) {
        Settings s = new Settings();
        s.target = target;
        s.openPoints = false; // the strictest case for everything that must stay hidden
        g = new Game(s, houses.length, seed);
        while (g.phase.equals("draft")) {
            Game.Task t = g.pending.get(0);
            g.act(t.player, g.autoAction(t, new Random(1)));
        }
        for (Player p : g.players) {
            p.house = house(houses[p.seat]);
            p.hand.clear();
        }
        g.discards.clear();
    }

    static House house(String text) {
        return text.equals("stray") ? new House("stray", 1) : new House(text.substring(0, text.length() - 1), text.charAt(text.length() - 1) - '0');
    }

    Player p(int seat) { return g.players.get(seat); }

    Rig hand(int seat, String... ids) {
        for (String id : ids) p(seat).hand.add(Card.of(id));
        return this;
    }

    /** Gives pebbles with ids far from the game's own. */
    Rig pebbles(int seat, int... values) {
        for (int v : values) p(seat).pebbles.add(new Pebble(1000 + 10 * seat + p(seat).pebbles.size(), v));
        return this;
    }

    Rig discards(String... ids) {
        for (String id : ids) g.discards.add(Card.of(id));
        return this;
    }

    /** Starts the watch over with the hands as they are now. */
    Rig watch(int w) {
        g.pending.clear();
        g.queue.clear();
        g.startWatch(w);
        return this;
    }

    /** These cards are played (whoever holds them), everybody else stays silent. */
    Rig play(String... ids) {
        Set<Integer> done = new HashSet<>();
        for (String id : ids) {
            int seat = g.players.stream().filter(p -> p.hand.contains(Card.of(id))).findFirst().orElseThrow().seat;
            if (done.add(seat)) act(seat, "play", "cards", g.taskOf(seat).toJson().get("cards") instanceof List<?> l
                    ? l.stream().filter(List.of(ids)::contains).toList() : List.of());
        }
        for (Game.Task t : List.copyOf(g.pending)) if (t.type.equals("play") && !done.contains(t.player)) act(t.player, "play", "cards", List.of());
        return this;
    }

    Rig act(int seat, String type, Object... kv) {
        Map<String, Object> a = new LinkedHashMap<>();
        a.put("type", type);
        for (int i = 0; i < kv.length; i += 2) a.put((String) kv[i], kv[i + 1]);
        g.act(seat, a);
        return this;
    }

    Rig target(int seat, Integer... seats) { return act(seat, "target", "seats", List.of(seats)); }

    /** Lets every watch pass in silence until dawn. */
    Rig sleep() {
        while (g.phase.equals("night")) {
            Game.Task t = g.pending.get(0);
            assertEquals("play", t.type);
            act(t.player, "play", "cards", List.of());
        }
        return this;
    }

    Map<String, Object> view(int seat) { return GameView.view(g, seat); }

    @SuppressWarnings("unchecked")
    Map<String, Object> me(int seat) { return (Map<String, Object>) view(seat).get("me"); }

    @SuppressWarnings("unchecked")
    Map<String, Object> player(int viewer, int seat) { return ((List<Map<String, Object>>) view(viewer).get("players")).get(seat); }

    @SuppressWarnings("unchecked")
    List<Map<String, Object>> known(int seat) { return (List<Map<String, Object>>) view(seat).get("known"); }

    @SuppressWarnings("unchecked")
    Map<String, Object> result(int seat) { return (Map<String, Object>) view(seat).get("result"); }

    /** The last event of this kind as the seat was sent it, or null. */
    @SuppressWarnings("unchecked")
    Map<String, Object> seen(int seat, String type) {
        Map<String, Object> last = null;
        for (Map<String, Object> e : (List<Map<String, Object>>) view(seat).get("log")) if (type.equals(e.get("e"))) last = e;
        return last;
    }

    /** The kinds of events from the last one of this kind on. */
    List<String> since(String type) {
        List<String> all = g.log.stream().map(Event::type).toList();
        return all.subList(all.lastIndexOf(type), all.size());
    }

    String task(int seat) { return g.taskOf(seat) == null ? null : g.taskOf(seat).type; }

    void refused(String code, int seat, String type, Object... kv) {
        assertEquals(code, assertThrows(GameException.class, () -> act(seat, type, kv)).getMessage());
    }
}
