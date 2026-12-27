package com.fifthwatch.game;

import java.util.*;

/** What the host chooses before the game. */
public final class Settings {
    static final List<Integer> TIMERS = List.of(0, 20, 30, 45, 60, 90);
    static final int LEAST_TARGET = 4, MOST_TARGET = 30;

    /** Points that win. */
    public int target = 10;
    /** Seconds per decision; 0 = no limit. */
    public int timer = 45;
    /** Whether everybody sees how many points the others have; if not, only how many pebbles, as in the board game. */
    public boolean openPoints = false;

    /** Anything missing or strange falls back to the default, anything out of range to the nearest allowed value. */
    public static Settings fromJson(Map<String, Object> m) {
        Settings s = new Settings();
        if (m == null) return s;
        if (m.get("target") instanceof Number t) s.target = Math.max(LEAST_TARGET, Math.min(MOST_TARGET, t.intValue()));
        if (m.get("timer") instanceof Number t) {
            long asked = t.intValue();
            s.timer = TIMERS.stream().min(Comparator.comparingLong(x -> Math.abs(x - asked))).orElseThrow();
            // "No limit" is a choice of its own, never the nearest thing to a short time.
            if (s.timer == 0 && asked > 0) s.timer = 20;
        }
        if (m.get("openPoints") instanceof Boolean b) s.openPoints = b;
        return s;
    }

    public Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("target", target);
        m.put("timer", timer);
        m.put("openPoints", openPoints);
        return m;
    }
}
