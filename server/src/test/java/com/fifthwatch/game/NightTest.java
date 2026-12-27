package com.fifthwatch.game;

import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** The draft, the order of cards inside a watch, dying, and seats the server plays. */
class NightTest {
    private static Rig four() { return new Rig("moth1", "viper1", "moth2", "viper2"); }

    @Test
    void theDraftPassesToTheLeft() {
        Game g = new Game(new Settings(), 5, 42);
        List<List<?>> dealt = new ArrayList<>();
        for (int i = 0; i < 5; i++) dealt.add((List<?>) g.taskOf(i).toJson().get("cards"));
        assertEquals(15, dealt.stream().flatMap(List::stream).distinct().count());
        for (int i = 4; i >= 0; i--) {
            assertEquals(1, g.taskOf(i).toJson().get("step"));
            g.act(i, Map.of("type", "keep", "card", dealt.get(i).get(0)));
        }
        for (int i = 0; i < 5; i++) {
            List<?> from = dealt.get((i + 1) % 5);
            assertEquals(from.subList(1, 3), g.taskOf(i).toJson().get("cards"));
            assertEquals(2, g.taskOf(i).toJson().get("step"));
        }
        for (int i = 0; i < 5; i++) g.act(i, Map.of("type", "keep", "card", dealt.get((i + 1) % 5).get(2)));
        for (int i = 0; i < 5; i++)
            assertEquals(List.of(dealt.get(i).get(0), dealt.get((i + 1) % 5).get(2)), Card.ids(g.players.get(i).hand));
        assertEquals(5, g.discards.size());
        assertEquals(18, g.undealt);
        assertEquals("night", g.phase);
        assertEquals("choose", g.stage);
        List<String> events = g.log.stream().map(Event::type).filter(e -> !e.equals("kept")).toList();
        assertEquals(List.of("round", "dealt", "passed", "discarded", "watch"), events);
    }

    @Test
    void theDraftRefusesOtherCards() {
        Game g = new Game(new Settings(), 4, 1);
        Object theirs = ((List<?>) g.taskOf(1).toJson().get("cards")).get(0);
        assertEquals("bad_card", assertThrows(GameException.class, () -> g.act(0, Map.of("type", "keep", "card", theirs))).getMessage());
        assertEquals("not_your_task", assertThrows(GameException.class, () -> g.act(0, Map.of("type", "ready"))).getMessage());
    }

    @Test
    void everybodyIsAskedAndNobodyIsNamed() {
        Rig r = four().hand(0, "lookout1").hand(1, "diviner1").watch(0);
        for (int i = 0; i < 4; i++) assertEquals("play", r.task(i));
        assertFalse(r.g.taskOf(0).idle());
        assertTrue(r.g.taskOf(1).idle());
        assertEquals(List.of(), r.view(1).get("waiting"));
        r.refused("bad_card", 1, "play", "cards", List.of("diviner1"));
        r.refused("bad_card", 0, "play", "cards", List.of("lookout1", "lookout1"));
        String before = r.view(2).toString();
        r.act(0, "play", "cards", List.of("lookout1"));
        assertEquals(before, r.view(2).toString(), "a pick shows nowhere until all are in");
        r.act(1, "play", "cards", List.of()).act(2, "play", "cards", List.of()).act(3, "play", "cards", List.of());
        assertEquals(List.of(Map.of("seat", 0, "card", "lookout1")), r.seen(2, "played").get("plays"));
    }

    @Test
    void cardsActInTheOrderOfTheirNumbers() {
        Rig r = four().hand(0, "sleeper5").hand(1, "sleeper2", "sleeper4").hand(2, "sleeper1").watch(3).play("sleeper5", "sleeper2", "sleeper4", "sleeper1");
        assertEquals("target", r.task(2));
        assertEquals(List.of("sleeper2", "sleeper4", "sleeper5"), ((List<?>) r.view(3).get("queue")).stream().map(x -> ((Map<?, ?>) x).get("card")).toList());
        r.target(2, 1);
        // Both cards of the dead are lost, and the last one still acts.
        assertEquals(List.of("killed", "lost", "lost", "turn"), r.since("killed"));
        assertEquals("target", r.task(0));
        assertEquals(List.of(2, 3), r.g.taskOf(0).toJson().get("from"));
        assertTrue(r.p(1).played.stream().allMatch(c -> c.acted));
    }

    @Test
    void aSilentCardIsGoneForTheNight() {
        Rig r = four().hand(0, "lookout1").watch(0).play();
        assertEquals(1, r.g.watch);
        for (int w = 1; w < 5; w++) {
            assertTrue(r.g.taskOf(0).idle());
            r.play();
        }
        assertEquals("dawn", r.g.phase);
        assertEquals(1, r.player(1, 0).get("hand"));
    }

    @Test
    void theDeadAreNotAskedAndTargetsMayRunOut() {
        Rig r = four().hand(0, "sleeper3", "shade1").hand(1, "sleeper1").hand(2, "sleeper2");
        r.watch(3).play("sleeper3", "sleeper1", "sleeper2").target(1, 3).target(2, 1).target(0, 2);
        assertEquals("play", r.task(0));
        for (int i = 1; i < 4; i++) assertNull(r.task(i));
        r.play("shade1");
        assertEquals("shade1", r.seen(1, "lost").get("card"));
        assertEquals("moth", r.result(1).get("winner"));
        assertEquals(List.of(0, 2), ((List<?>) r.result(1).get("awards")).stream().map(x -> ((Map<?, ?>) x).get("seat")).toList(), "the dead of the house win too");
        for (int i = 0; i < 4; i++) assertEquals("ready", r.task(i), "at dawn the dead are back at the table");
    }

    @Test
    void retiredSeatsAreAnsweredAtOnce() {
        Game g = new Game(new Settings(), 4, 5);
        g.retire(2);
        assertNull(g.taskOf(2));
        for (int i : new int[] {0, 1, 3}) g.act(i, g.autoAction(g.taskOf(i), new Random(i)));
        assertNull(g.taskOf(2));
        assertEquals(2, g.players.get(2).hand.size());
        Random r = new Random(1);
        for (int steps = 0; !g.phase.equals("over"); steps++) {
            assertTrue(steps < 5000);
            assertNull(g.taskOf(2));
            Game.Task t = g.pending.get(0);
            g.act(t.player, g.autoAction(t, r));
        }
    }

    @Test
    void aTableOfRetiredSeatsRests() {
        Game g = new Game(new Settings(), 4, 5);
        for (int i = 0; i < 4; i++) g.retire(i);
        assertEquals("draft", g.phase);
        assertFalse(g.pending.isEmpty());
    }

    @Test
    void autoActionIsPlain() {
        Random rnd = new Random(1);
        Rig r = four().hand(0, "shade1").hand(1, "martyr").watch(4);
        assertEquals(List.of(), r.g.autoAction(r.g.taskOf(0), rnd).get("cards"));
        r.play("shade1").target(0, 1);
        assertEquals(false, r.g.autoAction(r.g.taskOf(0), rnd).get("yes"));
        r.act(0, "choose", "yes", true);
        assertEquals("martyr", r.g.autoAction(r.g.taskOf(1), rnd).get("card"), "dying for nothing would be a waste");
        Rig m = four().hand(0, "masker4").pebbles(0, 2).pebbles(1, 3).watch(2).play("masker4").target(0, 1);
        assertEquals("house", m.g.autoAction(m.g.taskOf(0), rnd).get("option"));
        m.act(0, "choose", "option", "house");
        assertNull(m.g.autoAction(m.g.taskOf(0), rnd).get("give"));
        assertTrue(m.g.autoAction(m.g.taskOf(0), rnd).containsKey("give"));
    }

    @Test
    void eventsTakeTheirTimeOnScreen() {
        Rig r = four().hand(0, "sleeper1").watch(3);
        r.g.clearBeat();
        assertEquals(0, r.g.beat());
        r.play("sleeper1");
        assertEquals(1500 + 900, r.g.beat());
        int seq = r.g.seq();
        r.target(0, 1);
        assertEquals(2400 + 4500 + 2200, r.g.beat(), "killed, then the next watch");
        assertEquals(seq + 2, r.g.seq());
        r.g.clearBeat();
        assertEquals(0, r.g.beat());
    }

    @Test
    void theLogKeepsTwoRounds() {
        Rig r = new Rig(30, 3, "moth1", "viper1", "moth2", "viper2");
        r.p(0).alive = r.p(1).alive = false; // a decision without a winner in one go is not the point here
        for (int round = 1; round <= 3; round++) {
            r.sleep();
            for (int i = 0; i < 4; i++) r.act(i, "ready");
            while (r.g.phase.equals("draft")) {
                Game.Task t = r.g.pending.get(0);
                r.g.act(t.player, r.g.autoAction(t, new Random(1)));
            }
        }
        assertEquals(4, r.g.round);
        List<Object> rounds = r.g.log.stream().filter(e -> e.type().equals("round")).map(e -> e.open.get("round")).toList();
        assertEquals(List.of(3, 4), rounds);
        for (int i = 1; i < r.g.log.size(); i++) assertEquals(r.g.log.get(i - 1).seq + 1, r.g.log.get(i).seq);
    }
}
