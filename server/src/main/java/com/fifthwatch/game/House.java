package com.fifthwatch.game;

import java.util.*;

/** A house scroll. Rank 1 is the best. The Stray is alone and its rank (always 1) means nothing. */
public record House(String house, int rank) {
    public static final String MOTH = "moth", VIPER = "viper", STRAY = "stray";

    public boolean stray() { return house.equals(STRAY); }

    /** The scrolls for a table of n: as many Moths as Vipers from rank 1 on, and the Stray when somebody is left over. */
    static List<House> forTable(int n) {
        List<House> out = new ArrayList<>();
        for (int r = 1; r <= n / 2; r++) {
            out.add(new House(MOTH, r));
            out.add(new House(VIPER, r));
        }
        if (n % 2 == 1) out.add(new House(STRAY, 1));
        return out;
    }

    Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("house", house);
        m.put("rank", rank);
        return m;
    }

    /** The same with the seat it belongs to in front. */
    Map<String, Object> toJson(int seat) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("seat", seat);
        m.putAll(toJson());
        return m;
    }
}
