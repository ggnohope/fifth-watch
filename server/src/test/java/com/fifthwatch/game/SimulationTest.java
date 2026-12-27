package com.fifthwatch.game;

import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** Whole games with random players: they end, they are fair, and they can be played again from their actions. */
class SimulationTest {
    private static final int GAMES = 250;

    @Test
    void everyTableSizeFinishesItsGames() {
        Map<String, Integer> why = new TreeMap<>();
        Set<String> seen = new TreeSet<>();
        for (int n = Game.MIN_PLAYERS; n <= Game.MAX_PLAYERS; n++) {
            int rounds = 0, moth = 0, viper = 0, dead = 0, dawns = 0;
            for (int k = 0; k < GAMES; k++) {
                Random r = new Random(1000L * n + k);
                Game g = new Game(new Settings(), n, r.nextLong());
                int steps = 0, counted = 0;
                while (!g.phase.equals("over")) {
                    assertTrue(++steps < 20_000, "a game without an end");
                    assertFalse(g.pending.isEmpty(), "nobody is asked and the game is not over");
                    Players.step(g, r);
                    sound(g);
                    if (g.result != null && counted != g.round) {
                        counted = g.round;
                        dawns++;
                        why.merge(g.result.why, 1, Integer::sum);
                        if ("moth".equals(g.result.winner)) moth++;
                        if ("viper".equals(g.result.winner)) viper++;
                        dead += (int) g.players.stream().filter(p -> !p.alive).count();
                        for (Event e : g.log) seen.add(e.type());
                    }
                }
                rounds += g.round;
                assertFalse(g.winners.isEmpty());
                int best = g.players.stream().mapToInt(Player::total).max().orElseThrow();
                assertTrue(best >= g.s.target);
                for (int w : g.winners) assertEquals(best, g.players.get(w).total());
            }
            double average = rounds / (double) GAMES;
            System.out.printf("%2d players: %.1f rounds a game, %.0f%% moth, %.0f%% viper, %.1f dead a round%n",
                    n, average, 100.0 * moth / dawns, 100.0 * viper / dawns, dead / (double) dawns);
            assertTrue(average > 3 && average < 12, n + " players: " + average + " rounds");
            // Neither house has an edge: the scrolls differ only in their picture.
            assertEquals(1.0, moth / (double) viper, 0.15, n + " players: " + moth + " to " + viper);
        }
        System.out.println(why + " " + seen);
        assertEquals(Set.of("rank", "mastermind", "tie", "stray"), why.keySet());
        assertEquals(22, seen.size(), "every kind of event happens: " + seen);
    }

    /** Things that hold at every moment. */
    private static void sound(Game g) {
        Set<Card> all = new HashSet<>(g.discards);
        int cards = g.discards.size();
        for (Player p : g.players) {
            all.addAll(p.hand);
            p.played.forEach(c -> all.add(c.card));
            cards += p.hand.size() + p.played.size();
            assertFalse(p.open && p.masked);
        }
        assertEquals(cards, all.size(), "a card is in two places");
        if (!g.phase.equals("draft")) assertEquals(33 - g.undealt, cards, "a card is missing");
        assertEquals(House.forTable(g.n).size(), g.players.stream().map(p -> p.house).distinct().count());
        assertEquals(g.players.stream().mapToInt(p -> p.pebbles.size()).sum(), g.players.stream().flatMap(p -> p.pebbles.stream()).map(Pebble::id).distinct().count());
        Set<Integer> asked = new HashSet<>();
        for (Game.Task t : g.pending) {
            assertTrue(asked.add(t.player), "two tasks at once");
            if (g.phase.equals("night")) assertTrue(g.players.get(t.player).alive, "the dead are asked nothing at night");
        }
        if (g.phase.equals("night")) {
            assertEquals("act".equals(g.stage), g.acting != null);
            for (Game.Turn x : g.queue) assertTrue(g.players.get(x.seat()).alive);
        }
    }

    @Test
    void theSameActionsGiveTheSameGame() {
        for (int n = Game.MIN_PLAYERS; n <= Game.MAX_PLAYERS; n++) {
            Random r = new Random(n);
            long seed = r.nextLong();
            Game g = new Game(new Settings(), n, seed), again = new Game(new Settings(), n, seed);
            int step = 0;
            while (!g.phase.equals("over")) {
                if (++step == 40) {
                    g.retire(1);
                    again.retire(1);
                }
                int seat = g.pending.get(r.nextInt(g.pending.size())).player;
                Map<String, Object> a = Players.answer(GameView.view(g, seat), r);
                g.act(seat, a);
                again.act(seat, new HashMap<>(a));
                assertEquals(g.seq(), again.seq());
                assertEquals(g.beat(), again.beat());
            }
            for (int i = 0; i < n; i++) assertEquals(GameView.view(g, i).toString(), GameView.view(again, i).toString());
        }
    }

    /** A page may send anything; refused actions leave no trace, not even in what happens later. */
    @Test
    void refusedActionsChangeNothing() {
        List<Object> junk = Arrays.asList(null, "", "x", -1, 3, 99, 2.5, true, List.of(), List.of(-1), List.of(0, 0), List.of("lookout1", "shade6", 4), Map.of(), "mirror", "shade6");
        for (int k = 0; k < 40; k++) {
            Random r = new Random(k);
            int n = 4 + k % 8;
            long seed = r.nextLong();
            Game g = new Game(new Settings(), n, seed), calm = new Game(new Settings(), n, seed);
            for (int step = 0; step < 150 && !g.phase.equals("over"); step++) {
                for (int i = 0; i < 6; i++) {
                    int seat = r.nextInt(n);
                    Game.Task t = g.taskOf(seat);
                    Map<String, Object> a = new HashMap<>();
                    a.put("type", t != null && r.nextInt(5) > 0 ? t.answer() : junk.get(r.nextInt(junk.size())));
                    for (String f : List.of("card", "cards", "seats", "yes", "option", "give", "now")) if (r.nextInt(3) > 0) a.put(f, junk.get(r.nextInt(junk.size())));
                    String before = GameView.view(g, seat).toString();
                    try {
                        g.act(seat, a);
                        calm.act(seat, a); // it was in order after all
                    } catch (GameException e) {
                        assertTrue(Set.of("not_your_task", "bad_card", "bad_target", "bad_choice").contains(e.getMessage()), e.getMessage());
                        assertEquals(before, GameView.view(g, seat).toString());
                    }
                }
                if (g.phase.equals("over")) break;
                int seat = g.pending.get(0).player;
                Map<String, Object> a = Players.answer(GameView.view(g, seat), r);
                g.act(seat, a);
                calm.act(seat, a);
            }
            for (int i = 0; i < n; i++) assertEquals(GameView.view(calm, i).toString(), GameView.view(g, i).toString());
        }
    }

    /** Tables where everybody is away: the plainest answers alone also bring a game to its end. */
    @Test
    void autoActionsFinishAGame() {
        for (int n = Game.MIN_PLAYERS; n <= Game.MAX_PLAYERS; n++) {
            Random r = new Random(n);
            Game g = new Game(new Settings(), n, n);
            for (int steps = 0; !g.phase.equals("over"); steps++) {
                assertTrue(steps < 5000);
                Game.Task t = g.pending.get(r.nextInt(g.pending.size()));
                g.act(t.player, g.autoAction(t, r));
            }
        }
    }
}
