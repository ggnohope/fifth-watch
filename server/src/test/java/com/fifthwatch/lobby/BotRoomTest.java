package com.fifthwatch.lobby;

import com.fifthwatch.lobby.Tables.Fake;
import com.fifthwatch.lobby.Tables.Table;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** One person who never touches anything among computer players: whole games through the room's own clock. */
class BotRoomTest {

    private static Table table(int bots, String level) {
        Table t = new Table();
        Fake me = t.sit("An");
        for (int i = 0; i < bots; i++) t.send(me, "t", "addBot", "level", level);
        t.send(me, "t", "settings", "settings", Map.of("target", 10, "timer", 20));
        t.send(me, "t", "start");
        return t;
    }

    @Test
    void wholeGamesAtEveryTableSize() {
        for (int bots : new int[] {3, 4, 6, 10})
            for (String level : List.of("easy", "normal")) {
                Table t = table(bots, level);
                long from = t.now;
                while (t.room.game().winners.isEmpty() && t.now - from < 4 * 3_600_000L) t.pass(5000);
                assertFalse(t.room.game().winners.isEmpty(), bots + " " + level + ": no winner after four hours");
                assertEquals(0, t.room.refusals, bots + " " + level + ": refused moves");
            }
    }

    @Test
    void computersTalkAndNeverAboutThemselves() {
        Table t = table(6, "normal");
        t.pass(20 * 60_000);
        List<Map<String, Object>> lines = new ArrayList<>();
        for (Map<String, Object> e : t.store.rooms.get("TEST1")) if ("chat".equals(e.get("e"))) lines.add(e);
        assertTrue(lines.size() > 8, "only " + lines.size() + " lines");
        for (Map<String, Object> l : lines) {
            assertTrue(Phrases.known((String) l.get("say")));
            assertNotEquals(l.get("seat"), l.get("about"));
        }
    }

    @Test
    void computersThinkAWhile() {
        Table t = table(3, "normal");
        t.pass(3000); // the deal is still on the table
        assertEquals(4, t.room.game().pending.size());
        t.pass(6000);
        assertEquals(1, t.room.game().pending.size(), "the computers have kept a card, the person has not");
    }
}
