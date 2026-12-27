package com.fifthwatch.bot;

import com.fifthwatch.game.*;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** Computer players against each other, straight on the rules engine. */
class ArenaTest {

    /** Plays one game; levels by seat. Returns the winners. */
    private static List<Integer> play(Level[] levels, long seed) {
        Game g = new Game(new Settings(), levels.length, seed);
        Brain[] brains = new Brain[levels.length];
        for (int i = 0; i < brains.length; i++) brains[i] = new Brain(levels[i], seed * 31 + i);
        for (int guard = 0; g.winners.isEmpty(); guard++) {
            assertTrue(guard < 20_000, "endless game");
            Game.Task t = g.pending.get(0);
            g.act(t.player, brains[t.player].decide(GameView.view(g, t.player), 0));
        }
        return g.winners;
    }

    @Test
    void normalBeatsEasy() {
        double normal = 0, easy = 0;
        for (int k = 0; k < 160; k++) {
            Level[] seats = new Level[6];
            for (int i = 0; i < 6; i++) seats[i] = (i + k) % 2 == 0 ? Level.NORMAL : Level.EASY;
            List<Integer> won = play(seats, 1000 + k);
            for (int w : won) if (seats[w] == Level.NORMAL) normal += 1.0 / won.size(); else easy += 1.0 / won.size();
        }
        System.out.printf("normal %.0f, easy %.0f of 160 games%n", normal, easy);
        assertTrue(normal > easy * 1.15, "normal " + normal + ", easy " + easy);
    }

    @Test
    void everyDecisionIsLegalAndQuick() {
        for (int n = 4; n <= 11; n++) for (int k = 0; k < 6; k++) {
            Level[] seats = new Level[n];
            Arrays.fill(seats, k % 2 == 0 ? Level.NORMAL : Level.EASY);
            long t0 = System.nanoTime();
            play(seats, n * 100L + k);
            assertTrue(System.nanoTime() - t0 < 5_000_000_000L);
        }
    }
}
