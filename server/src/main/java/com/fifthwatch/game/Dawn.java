package com.fifthwatch.game;

import java.util.*;

/** How a round ends: which house wins, why, and who gets a pebble. */
final class Dawn {
    record Award(int seat, String why) {}

    /** The house that won, or null. */
    final String winner;
    /** "rank", "mastermind", "tie", "stray" (the Stray's Mastermind) or "nobody" (none alive). */
    final String why;
    /** Living ranks side by side, best first, up to the pair that decided; null where a house has nobody left. */
    final List<Integer[]> compare = new ArrayList<>();
    /** Whose Mastermind decided it, or null. */
    final Integer mastermind;
    final List<Award> awards = new ArrayList<>();

    Dawn(List<Player> players) {
        List<Player> living = players.stream().filter(p -> p.alive).toList();
        Player mind = living.stream().filter(p -> p.hand.contains(Card.MASTERMIND)).findFirst().orElse(null);
        mastermind = mind == null ? null : mind.seat;
        if (living.isEmpty()) {
            winner = null;
            why = "nobody";
        } else if (mind != null) {
            winner = mind.house.stray() ? null : mind.house.house();
            why = winner == null ? "stray" : "mastermind";
        } else {
            winner = byRank(ranks(living, House.MOTH), ranks(living, House.VIPER));
            why = winner == null ? "tie" : "rank";
        }
        for (Player p : players) {
            // One pebble at most: the Stray's own reward already covers a tie.
            if (p.house.stray()) { if (p.alive) awards.add(new Award(p.seat, "stray")); }
            else if (p.house.house().equals(winner)) awards.add(new Award(p.seat, "win"));
            else if (why.equals("tie") && p.alive) awards.add(new Award(p.seat, "tie"));
        }
    }

    private static List<Integer> ranks(List<Player> living, String house) {
        return living.stream().filter(p -> p.house.house().equals(house)).map(p -> p.house.rank()).sorted().toList();
    }

    /** Best against best, then the next ones; a house with one more survivor beats a house without. */
    private String byRank(List<Integer> moth, List<Integer> viper) {
        for (int i = 0; i < Math.max(moth.size(), viper.size()); i++) {
            Integer m = i < moth.size() ? moth.get(i) : null, v = i < viper.size() ? viper.get(i) : null;
            compare.add(new Integer[] {m, v});
            if (m == null) return House.VIPER;
            if (v == null) return House.MOTH;
            if (!m.equals(v)) return m < v ? House.MOTH : House.VIPER;
        }
        return null;
    }
}
