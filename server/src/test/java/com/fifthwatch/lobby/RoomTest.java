package com.fifthwatch.lobby;

import com.fifthwatch.game.Game;
import com.fifthwatch.lobby.Tables.Fake;
import com.fifthwatch.lobby.Tables.Table;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** Seats over flaky connections, the clock of every decision, talk, and what a room gives away. */
class RoomTest {
    private Table t;
    private Fake a, b, c, d;

    @BeforeEach
    void setUp() {
        t = new Table();
        a = t.sit("An");
        b = t.sit("Bình");
        c = t.sit("Chi");
        d = t.sit("Dũng");
    }

    private void start() { t.send(a, "t", "start"); }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> keep(Fake f) {
        return Map.of("type", "keep", "card", ((List<Object>) f.task().get("cards")).get(0));
    }

    /** Both picks of the draft, by everybody. */
    private void draft() {
        for (int k = 0; k < 2; k++) for (Fake f : List.of(a, b, c, d)) t.send(f, "t", "act", "a", keep(f));
    }

    @Test
    void fourAreNeededAndElevenFit() {
        Table small = new Table();
        Fake x = small.sit("X");
        small.sit("Y");
        small.sit("Z");
        small.send(x, "t", "start");
        assertEquals("need_players", x.error());
        for (int i = 0; i < 8; i++) small.send(x, "t", "addBot", "level", "easy");
        assertEquals(11, x.seats().size());
        small.send(x, "t", "addBot", "level", "easy");
        assertEquals("room_full", x.error());
        Fake late = new Fake();
        small.room.join(late, "Late", null);
        assertEquals("room_full", late.error());
        assertEquals(11, x.seats().stream().map(s -> s.get("name")).distinct().count());
    }

    @Test
    void onlyTheHostRunsTheRoom() {
        for (String what : List.of("settings", "addBot", "start", "kick", "botLevel")) {
            b.inbox.removeIf(m -> "error".equals(m.get("t")));
            t.send(b, "t", what, "seat", 2, "settings", Map.of("target", 4));
            assertEquals("host_only", b.error(), what);
        }
        t.send(a, "t", "settings", "settings", Map.of("target", 15, "timer", 20));
        assertEquals(Map.of("target", 15, "timer", 20), b.room().get("settings"));
    }

    @Test
    void aSeatIsKeptOverALostConnection() {
        start();
        String token = b.token();
        Object hand = b.game().get("me");
        t.room.disconnect(b);
        assertEquals(false, a.seats().get(1).get("online"));
        Fake again = new Fake();
        t.room.join(again, null, token);
        assertEquals(1, again.last("state").get("you"));
        assertEquals(hand, again.game().get("me"));
        Fake stranger = new Fake();
        t.room.join(stranger, "Eve", null);
        assertEquals("game_started", stranger.error());
    }

    @Test
    void aSecondTabTakesTheSeat() {
        Fake tab = new Fake();
        t.room.join(tab, null, b.token());
        assertNotNull(b.last("replaced"));
        assertFalse(b.open);
        assertEquals(4, tab.seats().size());
        // The old tab closing afterwards changes nothing.
        t.room.disconnect(b);
        assertEquals(true, a.seats().get(1).get("online"));
    }

    @Test
    void theHostMovesOnWhenGone() {
        start();
        t.room.disconnect(a);
        t.pass(Room.HOST_GRACE_MS + 1000);
        assertEquals(1, b.room().get("host"));
    }

    @Test
    void aRemovedPlayerIsPlayedByTheServer() {
        start();
        t.send(a, "t", "kick", "seat", 2);
        assertNotNull(c.last("kicked"));
        assertEquals(true, a.seats().get(2).get("out"));
        Fake back = new Fake();
        t.room.join(back, null, c.token());
        assertEquals("kicked", back.error());
        for (int k = 0; k < 2; k++) for (Fake f : List.of(a, b, d)) t.send(f, "t", "act", "a", keep(f));
        assertEquals("night", a.game().get("phase"));
        // In the lobby the seat simply goes.
        Table lobby = new Table();
        Fake x = lobby.sit("X"), y = lobby.sit("Y");
        lobby.send(x, "t", "kick", "seat", 1);
        assertNotNull(y.last("kicked"));
        assertEquals(1, x.seats().size());
    }

    @Test
    void lateAnswersAreGivenForYou() {
        t.send(a, "t", "settings", "settings", Map.of("target", 10, "timer", 20));
        start();
        long left = ((Number) a.room().get("left")).longValue();
        int scenes = 1200 + 2600;
        assertEquals(20_000 + scenes, left, "the scenes of the deal do not cost thinking time");
        t.pass(20_000 + scenes - 500);
        assertEquals("keep", a.task().get("type"));
        assertEquals(1, a.task().get("step"));
        t.pass(1000);
        assertEquals(2, a.task().get("step"));
    }

    @Test
    void withoutATimerOnlyAwayPlayersAreMoved() {
        t.send(a, "t", "settings", "settings", Map.of("target", 10, "timer", 0));
        start();
        assertNull(a.room().get("left"));
        for (Fake f : List.of(a, b, c)) t.send(f, "t", "act", "a", keep(f));
        t.pass(600_000);
        assertEquals(1, d.task().get("step"), "everybody waits for somebody who is here");
        t.room.disconnect(d);
        t.pass(20_000);
        assertEquals(2, a.task().get("step"));
    }

    @Test
    void anEmptyTableWaits() {
        start();
        for (Fake f : List.of(a, b, c, d)) t.room.disconnect(f);
        int events = t.store.rooms.get("TEST1").size();
        t.pass(3_600_000);
        assertEquals(events, t.store.rooms.get("TEST1").size());
        Fake back = new Fake();
        t.room.join(back, null, a.token());
        assertTrue(((Number) back.room().get("left")).longValue() >= 40_000, "full time again");
    }

    /** Who has nothing to play in a watch must look exactly like somebody who is still thinking. */
    @Test
    void silenceTellsNothing() {
        start();
        draft();
        for (int guard = 0; guard < 400 && "night".equals(a.game().get("phase")); guard++) {
            Map<String, Object> task = a.task();
            if (task != null && "play".equals(task.get("type"))) {
                List<Object> waits = new ArrayList<>();
                for (Fake f : List.of(a, b, c, d)) { waits.add(f.game().get("waiting")); waits.add(f.room().get("left")); }
                for (int i = 2; i < waits.size(); i++) assertEquals(waits.get(i % 2), waits.get(i));
                assertEquals(List.of(), a.game().get("waiting"));
            }
            t.pass(1000);
        }
        assertNotEquals("night", a.game().get("phase"));
    }

    @Test
    void aSeatWithNothingToPlayAnswersByItself() {
        t.send(a, "t", "settings", "settings", Map.of("target", 10, "timer", 0));
        start();
        draft();
        // The first watches may pass without anybody having a choice; four players hold too many cards for all of them to.
        Game g = t.room.game();
        for (int s = 0; s < 120 && (g.pending.isEmpty() || g.pending.stream().anyMatch(Game.Task::idle)); s++) t.pass(1000);
        // Without a timer only those with a real choice are still waited for, and for as long as they like.
        assertEquals("choose", t.view(0).get("stage"));
        int waited = g.pending.size();
        assertTrue(waited > 0 && g.pending.stream().noneMatch(Game.Task::idle));
        t.pass(600_000);
        assertEquals(waited, g.pending.size());
    }

    @Test
    void talkIsCheckedAndTheDeadAreMarked() {
        t.send(a, "t", "chat", "text", "  xin chào \n mọi người ");
        assertEquals("xin chào   mọi người", a.chat().get(0).get("text"));
        t.send(a, "t", "chat", "text", "x".repeat(999));
        assertEquals(240, ((String) b.chat().get(1).get("text")).length());
        t.send(a, "t", "chat", "say", "nonsense");
        assertEquals("bad_param", a.error());
        t.send(b, "t", "chat", "say", "suspect", "about", 0);
        assertEquals(0, a.chat().get(2).get("about"));
        t.send(b, "t", "chat", "say", "suspect", "about", 1);
        assertEquals("bad_param", b.error(), "nobody talks about themselves like that");
    }

    @Test
    void aRestartBringsTheSameTableBack() {
        start();
        draft();
        t.pass(30_000);
        List<Map<String, Object>> before = new ArrayList<>();
        for (int i = 0; i < 4; i++) before.add(t.view(i));
        Room again = Room.load("TEST1", t.store.rooms.get("TEST1"), t.store, () -> t.now);
        for (int i = 0; i < 4; i++) assertEquals(Json.write(before.get(i)), Json.write(com.fifthwatch.game.GameView.view(again.game(), i)));
        Fake back = new Fake();
        again.join(back, null, d.token());
        assertEquals(3, back.last("state").get("you"));
    }

    @Test
    void nonsenseIsRefusedWithoutHarm() {
        start();
        int events = t.store.rooms.get("TEST1").size();
        for (Object bad : new Object[] {null, "x", 7, Map.of(), Map.of("type", "keep"), Map.of("type", "keep", "card", "shade9"), Map.of("type", "target", "seats", List.of(1)), Map.of("type", "play", "cards", 3)}) {
            Map<String, Object> m = new HashMap<>();
            m.put("t", "act");
            m.put("a", bad);
            t.room.handle(a, m);
            assertNotNull(a.error());
        }
        assertEquals(events, t.store.rooms.get("TEST1").size());
    }

    @Test
    void anotherGameAfterThisOne() {
        t.send(a, "t", "settings", "settings", Map.of("target", 4, "timer", 20));
        start();
        t.send(a, "t", "restart");
        assertEquals("host_only", a.error(), "not in the middle of a game");
        for (int k = 0; k < 4000 && !"over".equals(a.game().get("phase")); k++) t.pass(5000);
        assertEquals("over", a.game().get("phase"));
        t.send(a, "t", "restart");
        assertEquals(false, a.room().get("started"));
        start();
        assertEquals(1, a.game().get("round"));
    }
}
