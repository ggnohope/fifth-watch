package com.fifthwatch.game;

import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** Who wins a round, who gets a pebble, and how the game ends. */
class DawnTest {
    /** Everybody not named as living is dead; the night ends at once. */
    private static Rig dawn(Rig r, Integer... living) {
        for (Player p : r.g.players) p.alive = List.of(living).contains(p.seat);
        return r.watch(4).sleep();
    }

    private static Rig seven() { return new Rig("moth1", "viper1", "moth2", "viper2", "moth3", "viper3", "stray"); }

    private static Map<Object, Object> awards(Rig r) {
        Map<Object, Object> out = new TreeMap<>();
        for (Object x : (List<?>) r.result(0).get("awards")) out.put(((Map<?, ?>) x).get("seat"), ((Map<?, ?>) x).get("why"));
        return out;
    }

    private static List<List<Object>> compare(Rig r) {
        List<List<Object>> out = new ArrayList<>();
        for (Object x : (List<?>) r.result(0).get("compare")) out.add(Arrays.asList(((Map<?, ?>) x).get("moth"), ((Map<?, ?>) x).get("viper")));
        return out;
    }

    private static void check(Rig r, String winner, String why) {
        assertEquals(winner, r.result(0).get("winner"));
        assertEquals(why, r.result(0).get("why"));
        assertEquals(List.of("dawn"), r.since("dawn").subList(0, 1));
    }

    @Test
    void theBestLivingRankWins() {
        Rig r = dawn(seven(), 2, 3, 4, 5, 1);
        check(r, "viper", "rank");
        assertEquals(List.of(List.of(2, 1)), compare(r));
        assertEquals(Map.of(1, "win", 3, "win", 5, "win"), awards(r));
    }

    @Test
    void tiedRanksAreFollowedByTheNext() {
        Rig r = dawn(seven(), 0, 1, 2, 5, 6);
        check(r, "moth", "rank");
        assertEquals(List.of(List.of(1, 1), List.of(2, 3)), compare(r));
        assertEquals(Map.of(0, "win", 2, "win", 4, "win", 6, "stray"), awards(r));
    }

    @Test
    void oneMoreSurvivorBeatsNone() {
        Rig r = dawn(seven(), 0, 1, 5);
        check(r, "viper", "rank");
        assertEquals(List.of(Arrays.asList(1, 1), Arrays.asList(null, 3)), compare(r));
        r = dawn(seven(), 4);
        check(r, "moth", "rank");
        assertEquals(List.of(Arrays.asList(3, null)), compare(r));
    }

    @Test
    void aFullTiePaysTheSurvivors() {
        Rig r = dawn(seven(), 0, 1, 4, 5, 6);
        check(r, null, "tie");
        assertEquals(Map.of(0, "tie", 1, "tie", 4, "tie", 5, "tie", 6, "stray"), awards(r));
        assertEquals(1, r.p(6).pebbles.size(), "the Stray gets one, not two");
    }

    @Test
    void theStrayAlone() {
        Rig r = dawn(seven(), 6);
        check(r, null, "tie");
        assertEquals(Map.of(6, "stray"), awards(r));
        assertEquals(List.of(), compare(r));
    }

    @Test
    void nobodyLeft() {
        Rig r = seven();
        for (Player p : r.g.players) p.alive = false;
        r.watch(3);
        check(r, null, "nobody");
        assertEquals(Map.of(), awards(r));
        assertEquals("ready", r.task(3));
    }

    @Test
    void theMastermindDecides() {
        Rig r = dawn(seven().hand(4, "mastermind"), 0, 1, 4, 6);
        check(r, "moth", "mastermind");
        assertEquals(4, r.result(1).get("mastermind"));
        assertEquals(Map.of(0, "win", 2, "win", 4, "win", 6, "stray"), awards(r));
        assertEquals(List.of(Map.of("card", "mastermind", "acted", true)), r.player(1, 4).get("played"));
        // Against the ranks as well.
        check(dawn(seven().hand(5, "mastermind"), 0, 5), "viper", "mastermind");
    }

    @Test
    void theDeadMastermindDoesNot() {
        Rig r = dawn(seven().hand(5, "mastermind"), 0, 3);
        check(r, "moth", "rank");
        assertNull(r.result(0).get("mastermind"));
        assertEquals(1, r.player(0, 5).get("hand"), "and nobody learns that he had it");
    }

    @Test
    void theStraysMastermind() {
        Rig r = dawn(seven().hand(6, "mastermind"), 0, 1, 2, 6);
        check(r, null, "stray");
        assertEquals(Map.of(6, "stray"), awards(r));
    }

    @Test
    void dawnOpensAllScrollsAndKeepsPebblesSecret() {
        Rig r = dawn(seven(), 0, 3);
        for (int i = 0; i < 7; i++) assertEquals(r.p(i).house.toJson(), r.player(1, i).get("house"));
        assertEquals(List.of("dawn", "gained", "gained", "gained"), r.since("dawn"));
        for (int viewer : new int[] {0, 1, 2}) for (Object source : List.of(r.result(viewer), r.seen(viewer, "dawn").get("result")))
            for (Object x : (List<?>) ((Map<?, ?>) source).get("awards")) {
                Map<?, ?> a = (Map<?, ?>) x;
                assertEquals(a.get("seat").equals(viewer) ? r.p(viewer).total() : null, a.get("value"));
            }
        assertFalse(r.player(0, 2).containsKey("total"));
        // Played with open points everybody sees the sum, still not what each pebble is worth.
        r.g.s.openPoints = true;
        for (int i = 0; i < 7; i++) assertEquals(r.p(i).total(), r.player(0, i).get("total"));
        assertEquals(List.of(0, 1, 2, 3, 4, 5, 6), r.view(0).get("waiting"));
        for (int i = 0; i < 6; i++) r.act(i, "ready");
        assertEquals(List.of(6), r.view(0).get("waiting"));
        assertEquals("dawn", r.g.phase);
        r.act(6, "ready");
        assertEquals("draft", r.g.phase);
        assertEquals(2, r.view(0).get("round"));
        assertNull(r.view(0).get("result"));
        assertNull(r.view(0).get("watch"));
        assertTrue(r.known(0).isEmpty());
        assertEquals(1, r.p(0).pebbles.size());
    }

    @Test
    void tenPointsWinTheGame() {
        Rig r = dawn(seven().pebbles(0, 4, 4).pebbles(3, 4, 3), 0, 3);
        assertEquals("over", r.g.phase);
        assertEquals(List.of(0), r.g.winners);
        assertEquals(List.of("dawn", "gained", "gained", "gained", "over"), r.since("dawn"));
        assertEquals(r.g.players.stream().map(Player::total).toList(), r.seen(5, "over").get("totals"));
        assertEquals(7, r.player(1, 3).get("total"));
        assertTrue(r.g.pending.isEmpty());
        r.refused("not_your_task", 0, "ready");
    }

    @Test
    void theHighestTotalWinsAndEqualTotalsShare() {
        Rig r = dawn(new Rig(4, 1, "moth1", "viper1", "moth2", "viper2").pebbles(1, 4, 4, 4).pebbles(3, 4, 4, 4).pebbles(0, 4), 0, 2);
        assertEquals(List.of(1, 3), r.g.winners, "even though their house lost this round");
    }

    @Test
    void aMartyrsPebbleOnlyCountsAtDawn() {
        Rig r = new Rig("moth1", "viper1", "moth2", "viper2").pebbles(1, 4, 4).hand(0, "sleeper1").hand(1, "martyr").watch(3);
        r.play("sleeper1").target(0, 1).act(1, "answer", "card", "martyr");
        assertEquals("night", r.g.phase);
        r.sleep();
        assertEquals("over", r.g.phase);
        assertTrue(r.g.winners.contains(1));
    }

    @Test
    void theBagRefills() {
        Rig r = new Rig(30, 9, "moth1", "viper1", "moth2", "viper2");
        Map<Integer, Integer> drawn = new TreeMap<>();
        for (int round = 0; round < 50; round++) { // 2 pebbles a round: far more than one bag of 35
            for (Player p : r.g.players) p.alive = true;
            for (Player p : r.g.players) p.pebbles.clear();
            r.watch(4).sleep();
            for (Player p : r.g.players) for (Pebble q : p.pebbles) drawn.merge(q.value(), 1, Integer::sum);
            for (int i = 0; i < 4; i++) r.act(i, "ready");
            while (r.g.phase.equals("draft")) {
                Game.Task t = r.g.pending.get(0);
                r.g.act(t.player, r.g.autoAction(t, new Random(1)));
            }
        }
        int all = drawn.values().stream().mapToInt(x -> x).sum();
        assertTrue(all >= 100);
        assertEquals(Set.of(2, 3, 4), drawn.keySet());
        assertEquals(0.4, drawn.get(2) / (double) all, 0.08);
        assertEquals(0.2, drawn.get(4) / (double) all, 0.08);
    }

    @Test
    void settingsAreClamped() {
        assertEquals(10, Settings.fromJson(null).target);
        assertEquals(45, Settings.fromJson(Map.of("timer", "long")).timer);
        assertEquals(4, Settings.fromJson(Map.of("target", -3)).target);
        assertEquals(30, Settings.fromJson(Map.of("target", 99)).target);
        assertEquals(0, Settings.fromJson(Map.of("timer", 0)).timer);
        assertEquals(20, Settings.fromJson(Map.of("timer", 1)).timer);
        assertEquals(90, Settings.fromJson(Map.of("timer", 5000)).timer);
        assertFalse(Settings.fromJson(Map.of("openPoints", "yes")).openPoints);
        assertTrue(Settings.fromJson(Map.of("openPoints", true)).openPoints);
        assertEquals(Map.of("target", 12, "timer", 30, "openPoints", false), Settings.fromJson(Map.of("target", 12, "timer", 31)).toJson());
    }
}
