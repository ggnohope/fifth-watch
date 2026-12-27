package com.fifthwatch.game;

import java.util.*;

/**
 * A ninja card. There is one of each, so its id is all a message needs.
 *
 * @param id    "lookout1" to "shade6", or one of the three special cards
 * @param watch the watch it is played in, 0 to 4; -1 for the special cards, which are never played by choice
 * @param n     its number, 1 to 6: the order inside its watch, and which Masker it is; 0 for the special cards
 */
public record Card(String id, int watch, int n) {
    public static final List<String> ROLES = List.of("lookout", "diviner", "masker", "sleeper", "shade");
    public static final int LOOKOUTS = 0, DIVINERS = 1, MASKERS = 2, SLEEPERS = 3, SHADES = 4;
    /** The six Maskers by number. */
    public static final int SHAPESHIFTER = 1, GRAVEDIGGER = 2, TROUBLEMAKER = 3, MERCHANT = 4, THIEF = 5, JUDGE = 6;

    public static final Card MIRROR = new Card("mirror", -1, 0), MARTYR = new Card("martyr", -1, 0), MASTERMIND = new Card("mastermind", -1, 0);

    /** The whole deck of 33, always in the same order. */
    public static final List<Card> ALL;
    private static final Map<String, Card> BY_ID = new HashMap<>();

    static {
        List<Card> all = new ArrayList<>();
        for (int w = 0; w < ROLES.size(); w++) for (int n = 1; n <= 6; n++) all.add(new Card(ROLES.get(w) + n, w, n));
        all.addAll(List.of(MIRROR, MARTYR, MASTERMIND));
        ALL = List.copyOf(all);
        for (Card c : ALL) BY_ID.put(c.id, c);
    }

    /** The card with this id, or null. */
    public static Card of(Object id) { return id instanceof String s ? BY_ID.get(s) : null; }

    /** Mirror and Martyr are shown when somebody is about to kill you. */
    public boolean answers() { return this.equals(MIRROR) || this.equals(MARTYR); }

    boolean isMasker(int number) { return watch == MASKERS && n == number; }

    static List<String> ids(Collection<Card> cards) { return cards.stream().map(Card::id).toList(); }

    @Override
    public String toString() { return id; }
}
