package com.fifthwatch.game;

import java.util.*;

/** Something the whole table sees happen, plus what single seats see of it. */
final class Event {
    final int seq, round;
    final Map<String, Object> open = new LinkedHashMap<>();
    /** By seat: fields only that seat is sent, on top of (or in place of) the open ones. */
    private final Map<Integer, Map<String, Object>> secret = new HashMap<>();

    Event(int seq, int round, String type, Object... fields) {
        this.seq = seq;
        this.round = round;
        open.put("seq", seq);
        open.put("e", type);
        for (int i = 0; i < fields.length; i += 2) open.put((String) fields[i], fields[i + 1]);
    }

    String type() { return (String) open.get("e"); }

    /** Adds a field for one seat's eyes. */
    Event only(int seat, String field, Object value) {
        secret.computeIfAbsent(seat, k -> new LinkedHashMap<>()).put(field, value);
        return this;
    }

    Map<String, Object> seenBy(int seat) {
        Map<String, Object> mine = secret.get(seat);
        if (mine == null) return open;
        Map<String, Object> m = new LinkedHashMap<>(open);
        m.putAll(mine);
        return m;
    }

    /** How long the page takes to show it, in milliseconds (the table in docs/contract.md). */
    int beat() {
        return switch (type()) {
            case "round" -> 1200;
            case "dealt" -> 2600;
            case "passed" -> 1800;
            case "discarded" -> 1200;
            case "watch" -> 2200;
            case "played", "dug", "looked", "traded", "answered" -> 1500;
            case "turn" -> 900;
            case "peeked" -> 1700;
            case "swapped" -> 2000;
            case "opened", "stole" -> 1600;
            case "spared" -> 1000;
            case "killed" -> 4500;
            case "gained" -> "martyr".equals(open.get("why")) ? 1200 : 0;
            case "lost" -> 700;
            case "dawn" -> 11_000;
            case "over" -> 4000;
            default -> 0; // "kept"
        };
    }
}
