package com.fifthwatch.bot;

import java.util.*;

/**
 * What a seat can tell from the view it is sent: the table as it lies, and what it learned this round, followed
 * through every swap. A scroll is a number: 0 to 9 for Moth 1 to 10, 10 to 19 for Viper, {@link #STRAY}, or -1 when unknown.
 */
final class Seen {
    static final int MOTH = 0, VIPER = 1, STRAY = 20;

    final Map<String, Object> view;
    final int me, n, round, watch, target;
    final String phase, stage;
    final boolean[] alive, open;
    final int[] pebbles, hand;
    /** Scrolls this seat is sure of, its own included (unless it was swapped away unseen). */
    final int[] sure;
    final boolean masked;
    final List<String> cards;
    final List<int[]> own; // pebbles: id, value
    final int total;
    /** Seats whose hand is known to hold this unplayed card (from a Diviner). */
    final Map<String, Integer> holds = new HashMap<>();
    /** This round's events, oldest first. */
    final List<Map<String, Object>> events = new ArrayList<>();
    final Map<String, Object> task;

    /** first: the scroll this seat was dealt, if it was still seen at the time; -1 otherwise. */
    @SuppressWarnings("unchecked")
    Seen(Map<String, Object> view, int first) {
        this.view = view;
        me = num(view.get("you"));
        round = num(view.get("round"));
        watch = view.get("watch") == null ? -1 : num(view.get("watch"));
        target = num(view.get("target"));
        phase = (String) view.get("phase");
        stage = (String) view.get("stage");
        List<Map<String, Object>> ps = list(view.get("players"));
        n = ps.size();
        alive = new boolean[n];
        open = new boolean[n];
        pebbles = new int[n];
        hand = new int[n];
        sure = new int[n];
        Arrays.fill(sure, -1);
        for (Map<String, Object> p : ps) {
            int i = num(p.get("seat"));
            alive[i] = Boolean.TRUE.equals(p.get("alive"));
            open[i] = Boolean.TRUE.equals(p.get("open"));
            pebbles[i] = num(p.get("pebbles"));
            hand[i] = num(p.get("hand"));
        }
        Map<String, Object> mine = (Map<String, Object>) view.get("me");
        masked = Boolean.TRUE.equals(mine.get("masked"));
        cards = new ArrayList<>((List<String>) mine.get("hand"));
        own = new ArrayList<>();
        for (Map<String, Object> p : list(mine.get("pebbles"))) own.add(new int[] {num(p.get("id")), num(p.get("value"))});
        total = num(mine.get("total"));
        int now = scroll(mine.get("house"));

        for (Map<String, Object> e : list(view.get("log"))) {
            if ("round".equals(e.get("e"))) events.clear();
            events.add(e);
        }
        sure[me] = first >= 0 ? first : now;
        for (Map<String, Object> e : events) {
            switch ((String) e.get("e")) {
                case "peeked" -> {
                    for (Map<String, Object> h : list(e.get("houses"))) sure[num(h.get("seat"))] = scroll(h);
                    List<Integer> t = seats(e.get("targets"));
                    if (num(e.get("seat")) == me && e.get("card") != null && !t.isEmpty()) holds.put((String) e.get("card"), t.get(0));
                }
                case "looked" -> { if (e.get("house") != null) sure[num(e.get("target"))] = scroll(e.get("house")); }
                case "opened" -> sure[num(e.get("seat"))] = scroll(e);
                case "swapped" -> {
                    List<Integer> t = seats(e.get("targets"));
                    int a = t.get(0), b = t.get(1), x = sure[a];
                    sure[a] = sure[b];
                    sure[b] = x;
                }
                case "played" -> { for (Map<String, Object> p : list(e.get("plays"))) holds.remove((String) p.get("card")); }
                default -> { }
            }
        }
        // The page may still show things this seat learned in ways the log does not repeat.
        for (Map<String, Object> p : ps) if (p.get("house") != null) sure[num(p.get("seat"))] = scroll(p.get("house"));
        if (now >= 0) sure[me] = now;
        task = (Map<String, Object>) view.get("task");
        if (task != null && task.get("house") != null && task.get("seat") != null) sure[num(task.get("seat"))] = scroll(task.get("house"));
        // Two seats can never hold the same scroll: if a swap left a contradiction, believe the later sight only.
        Set<Integer> taken = new HashSet<>();
        if (sure[me] >= 0) taken.add(sure[me]);
        for (int i = 0; i < n; i++) if (i != me && sure[i] >= 0 && !taken.add(sure[i]) && !open[i]) sure[i] = -1;
    }

    /** The house of a scroll: 0 Moth, 1 Viper, 2 Stray. */
    static int house(int scroll) { return scroll / 10; }

    /** Its rank, from 0 for the best. */
    static int rank(int scroll) { return scroll % 10; }

    static int num(Object o) { return o instanceof Number x ? x.intValue() : 0; }

    /** {house, rank} as a number. */
    static int scroll(Object o) {
        if (!(o instanceof Map<?, ?> h) || h.get("house") == null) return -1;
        return switch (String.valueOf(h.get("house"))) {
            case "moth" -> num(h.get("rank")) - 1;
            case "viper" -> 10 + num(h.get("rank")) - 1;
            default -> STRAY;
        };
    }

    @SuppressWarnings("unchecked")
    static List<Map<String, Object>> list(Object o) { return o instanceof List<?> l ? (List<Map<String, Object>>) l : List.of(); }

    static List<Integer> seats(Object o) {
        List<Integer> out = new ArrayList<>();
        if (o instanceof Iterable<?> l) for (Object x : l) out.add(num(x));
        return out;
    }
}
