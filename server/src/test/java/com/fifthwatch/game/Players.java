package com.fifthwatch.game;

import java.util.*;

/** Random but legal players, who know nothing but the view they are sent. */
final class Players {
    private Players() {}

    @SuppressWarnings("unchecked")
    static Map<String, Object> answer(Map<String, Object> view, Random r) {
        Map<String, Object> t = (Map<String, Object>) view.get("task"), a = new LinkedHashMap<>();
        String type = (String) t.get("type");
        List<Object> cards = (List<Object>) t.getOrDefault("cards", List.of());
        a.put("type", type);
        switch (type) {
            case "keep" -> a.put("card", cards.get(r.nextInt(cards.size())));
            case "play" -> a.put("cards", cards.stream().filter(c -> r.nextInt(10) < 8).toList());
            case "target" -> {
                List<Object> from = new ArrayList<>((List<Object>) t.get("from"));
                Collections.shuffle(from, r);
                a.put("seats", (Boolean) t.get("optional") && r.nextInt(4) == 0 ? List.of() : from.subList(0, (Integer) t.get("count")));
            }
            case "kill", "open" -> {
                a.put("type", "choose");
                a.put("yes", r.nextBoolean());
            }
            case "look" -> {
                List<Object> options = (List<Object>) t.get("options");
                a.put("type", "choose");
                a.put("option", options.get(r.nextInt(options.size())));
            }
            case "trade" -> {
                List<Map<String, Object>> mine = (List<Map<String, Object>>) t.get("pebbles");
                a.put("give", r.nextInt(3) == 0 ? null : mine.get(r.nextInt(mine.size())).get("id"));
            }
            case "dig" -> {
                Object card = cards.get(r.nextInt(cards.size()));
                a.put("card", card);
                a.put("now", ((List<Object>) t.get("now")).contains(card) && r.nextBoolean());
            }
            case "answer" -> a.put("card", r.nextInt(5) == 0 ? null : cards.get(r.nextInt(cards.size())));
            case "ready" -> { }
            default -> throw new AssertionError(type);
        }
        return a;
    }

    /** One step of a game: somebody who is asked answers. Returns who it was. */
    static int step(Game g, Random r) {
        int seat = g.pending.get(r.nextInt(g.pending.size())).player;
        g.act(seat, answer(GameView.view(g, seat), r));
        return seat;
    }
}
