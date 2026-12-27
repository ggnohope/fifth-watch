package com.fifthwatch.bot;

import java.util.*;

/**
 * Many ways the table might really be, all of which fit what a seat knows and lean towards what it believes, and how
 * the round would end in each. Comparing two moves over the same worlds tells which is better for the seat.
 */
final class Odds {
    private final Seen s;
    private final int worlds;
    /** Per world: the scroll of every seat, and who else falls before dawn (as bits). */
    private final byte[][] scroll;
    private final int[] falls;
    private final int living;

    /**
     * lean[seat][house]: how much more than chance the seat is believed to be of a house (1 = no idea).
     * danger: the chance that a living player still falls before dawn.
     */
    Odds(Seen s, double[][] lean, double danger, int worlds, Random rng) {
        this.s = s;
        this.worlds = worlds;
        scroll = new byte[worlds][s.n];
        falls = new int[worlds];
        int bits = 0;
        for (int i = 0; i < s.n; i++) if (s.alive[i]) bits |= 1 << i;
        living = bits;

        List<Integer> pool = new ArrayList<>(), blank = new ArrayList<>();
        for (int k = 0; k < s.n / 2; k++) { pool.add(k); pool.add(10 + k); }
        if (s.n % 2 == 1) pool.add(Seen.STRAY);
        for (int i = 0; i < s.n; i++) if (s.sure[i] >= 0) pool.remove((Integer) s.sure[i]); else blank.add(i);

        for (int w = 0; w < worlds; w++) {
            List<Integer> left = new ArrayList<>(pool);
            Collections.shuffle(blank, rng);
            for (int i = 0; i < s.n; i++) scroll[w][i] = (byte) s.sure[i];
            for (int seat : blank) {
                double sum = 0;
                for (int x : left) sum += lean[seat][Seen.house(x)];
                double at = rng.nextDouble() * sum;
                int k = 0;
                while (k < left.size() - 1 && (at -= lean[seat][Seen.house(left.get(k))]) > 0) k++;
                scroll[w][seat] = (byte) (int) left.remove(k);
            }
            for (int i = 0; i < s.n; i++) if (rng.nextDouble() < danger * (i != s.me && s.open[i] ? 1.3 : 1)) falls[w] |= 1 << i;
        }
    }

    /** Pebbles this seat may expect at dawn as things stand. */
    double now() { return value(0, 0, -1, -1); }

    /** ... if one more player falls now. */
    double kill(int seat) { return value(1 << seat, 0, -1, -1); }

    /** ... if this seat falls. */
    double fall() { return value(1 << s.me, 0, -1, -1); }

    /** ... if this seat kills somebody and cannot fall in this instant. */
    double strike(int seat) { return value(1 << seat, 1 << s.me, -1, -1); }

    /** ... if two scrolls change places. */
    double swap(int a, int b) { return value(0, 0, a, b); }

    private double value(int dead, int safe, int a, int b) {
        Integer known = s.holds.get("mastermind");
        int master = s.cards.contains("mastermind") ? s.me : known != null ? known : -1;
        double sum = 0;
        for (int w = 0; w < worlds; w++) {
            byte[] h = scroll[w];
            int up = living & ~dead & ~(falls[w] & ~safe), moth = 0, viper = 0;
            for (int i = 0; i < s.n; i++) {
                if ((up >> i & 1) == 0) continue;
                int x = h[i == a ? b : i == b ? a : i];
                if (x < 10) moth |= 1 << x;
                else if (x < 20) viper |= 1 << (x - 10);
            }
            int mine = Seen.house(h[s.me == a ? b : s.me == b ? a : s.me]);
            boolean here = (up >> s.me & 1) == 1;
            if (mine == 2) { sum += here ? 1 : 0; continue; }
            int wins; // the house, 2 = a tie, 3 = nobody
            if (master >= 0 && (up >> master & 1) == 1) {
                int m = Seen.house(h[master == a ? b : master == b ? a : master]);
                wins = m == 2 ? 3 : m;
            } else {
                // The best rank that only one house still has decides.
                int differ = moth ^ viper;
                wins = differ == 0 ? 2 : (moth & differ & -differ) != 0 ? Seen.MOTH : Seen.VIPER;
            }
            sum += wins == mine || wins == 2 && here ? 1 : 0;
        }
        return sum / worlds;
    }

    /** How surely a seat is of one house: 0 = no idea, 1 = certain. */
    double lean(int seat, int house) {
        int k = 0;
        for (byte[] h : scroll) if (Seen.house(h[seat]) == house) k++;
        return (double) k / worlds;
    }
}
