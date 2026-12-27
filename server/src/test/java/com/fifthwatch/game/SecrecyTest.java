package com.fifthwatch.game;

import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** No page is ever sent what its player may not know, however hard one reads its messages. */
class SecrecyTest {
    /** Fields of each event the whole table may see. */
    private static final Map<String, Set<String>> OPEN = Map.ofEntries(
            Map.entry("round", Set.of("round")), Map.entry("dealt", Set.of()), Map.entry("kept", Set.of("seat")), Map.entry("passed", Set.of()),
            Map.entry("discarded", Set.of()), Map.entry("watch", Set.of("watch")), Map.entry("played", Set.of("plays")), Map.entry("turn", Set.of("seat", "card")),
            Map.entry("peeked", Set.of("seat", "targets")), Map.entry("swapped", Set.of("seat", "targets")), Map.entry("dug", Set.of("seat", "now")),
            Map.entry("opened", Set.of("seat", "house", "rank", "by")), Map.entry("looked", Set.of("seat", "target", "what")),
            Map.entry("traded", Set.of("seat", "target", "done")), Map.entry("stole", Set.of("seat", "target")), Map.entry("spared", Set.of("seat", "target")),
            Map.entry("answered", Set.of("seat", "card", "by")), Map.entry("killed", Set.of("seat", "by", "how")), Map.entry("gained", Set.of("seat", "why")),
            Map.entry("lost", Set.of("seat", "card")), Map.entry("dawn", Set.of("result")), Map.entry("over", Set.of("winners", "totals")));
    /** The other fields, and which seats in the event may see them. */
    private static final Map<String, Map<String, List<String>>> SECRET = Map.of(
            "peeked", Map.of("houses", List.of("seat"), "card", List.of("seat")), "dug", Map.of("card", List.of("seat")),
            "looked", Map.of("house", List.of("seat"), "value", List.of("seat")), "traded", Map.of("got", List.of("seat", "target"), "gave", List.of("seat", "target")),
            "stole", Map.of("value", List.of("seat", "target")), "gained", Map.of("value", List.of("seat")));

    @Test
    void viewsHoldNothingHidden() {
        for (int n = Game.MIN_PLAYERS; n <= Game.MAX_PLAYERS; n++) for (int k = 0; k < 6; k++) {
            Random r = new Random(100L * n + k);
            Settings s = new Settings();
            s.openPoints = false;
            Game g = new Game(s, n, r.nextLong());
            while (!g.phase.equals("over")) {
                boolean choosing = "choose".equals(g.stage) && g.pending.size() > 1;
                List<String> before = new ArrayList<>();
                if (choosing) for (int i = 0; i < n; i++) before.add(GameView.view(g, i).toString());
                int who = Players.step(g, r);
                if (choosing) for (int i = 0; i < n; i++) if (i != who) assertEquals(before.get(i), GameView.view(g, i).toString(), "a pick leaked");
                for (int seat = 0; seat < n; seat++) {
                    checkEvents(g, seat);
                    checkBlind(g, seat, r);
                    checkOwn(g, seat);
                }
            }
        }
    }

    /** Every event carries the open fields, and secret ones only for those who were there. */
    @SuppressWarnings("unchecked")
    private static void checkEvents(Game g, int seat) {
        for (Map<String, Object> e : (List<Map<String, Object>>) GameView.view(g, seat).get("log")) {
            String type = (String) e.get("e");
            for (String f : e.keySet()) {
                if (f.equals("e") || f.equals("seq") || OPEN.get(type).contains(f)) continue;
                List<String> who = SECRET.getOrDefault(type, Map.of()).get(f);
                assertNotNull(who, type + " has an unknown field " + f);
                assertTrue(who.stream().anyMatch(w -> Integer.valueOf(seat).equals(e.get(w))), "seat " + seat + " was sent " + f + " of " + e);
            }
            if (type.equals("dawn")) for (Object x : (List<Object>) ((Map<String, Object>) e.get("result")).get("awards")) {
                Map<String, Object> a = (Map<String, Object>) x;
                assertEquals(Integer.valueOf(seat).equals(a.get("seat")), a.containsKey("value"));
            }
        }
    }

    /** Whatever the others hide could be something else entirely, and this seat's view would be the same to the letter. */
    private static void checkBlind(Game g, int seat, Random r) {
        String truth = GameView.view(g, seat).toString();
        record Kept(Player p, House house, List<Card> hand, List<Pebble> pebbles) {}
        List<Kept> kept = new ArrayList<>();
        List<Card> discards = List.copyOf(g.discards);
        boolean over = g.phase.equals("over");
        for (Player p : g.players) {
            kept.add(new Kept(p, p.house, List.copyOf(p.hand), List.copyOf(p.pebbles)));
            if (!p.open && (p.seat != seat || p.masked)) p.house = new House("moth", 100 + p.seat);
            if (p.seat == seat) continue;
            p.hand.replaceAll(c -> Card.ALL.get(r.nextInt(33)));
            if (!over) p.pebbles.replaceAll(q -> new Pebble(q.id() + 500, 7));
        }
        g.discards.replaceAll(c -> Card.ALL.get(r.nextInt(33)));
        try {
            assertEquals(truth, GameView.view(g, seat).toString());
        } finally {
            for (Kept x : kept) {
                x.p.house = x.house;
                x.p.hand.clear();
                x.p.hand.addAll(x.hand);
                x.p.pebbles.clear();
                x.p.pebbles.addAll(x.pebbles);
            }
            g.discards.clear();
            g.discards.addAll(discards);
        }
    }

    /** A seat gets its own task and nobody else's, its own cards, and is told when its scroll was swapped. */
    private static void checkOwn(Game g, int seat) {
        Map<String, Object> v = GameView.view(g, seat);
        Player p = g.players.get(seat);
        Game.Task t = g.taskOf(seat);
        assertEquals(t == null ? null : t.toJson(), v.get("task"));
        Map<?, ?> me = (Map<?, ?>) v.get("me");
        assertEquals(Card.ids(p.hand), me.get("hand"));
        assertEquals(p.masked, me.get("house") == null);
        assertEquals(p.total(), me.get("total"));
        if ("choose".equals(g.stage)) assertEquals(List.of(), v.get("waiting"));
        for (Game.Task x : g.pending) if (x.type.equals("answer") && x.player != seat) {
            assertEquals(List.of(g.acting.seat()), v.get("waiting"));
            assertNull(v.get("task"));
        }
        for (Object k : (List<?>) v.get("known")) assertNotEquals(seat, ((Map<?, ?>) k).get("seat"), "what one knows is about others");
    }

    @Test
    void theThirdPartySeesOnlyThatSomethingHappens() {
        Rig r = new Rig("moth1", "viper1", "moth2", "viper2").hand(0, "sleeper1").hand(1, "mirror").watch(3).play("sleeper1").target(0, 1);
        String third = r.view(2).toString();
        assertFalse(third.contains("mirror"));
        assertFalse(r.view(0).toString().contains("mirror"));
        assertNull(r.view(0).get("task"));
    }
}
