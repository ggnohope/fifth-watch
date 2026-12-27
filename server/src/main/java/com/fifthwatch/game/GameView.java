package com.fifthwatch.game;

import java.util.*;

/**
 * What one seat is sent: the open table, and of the secrets only its own. Computer players are given the same.
 * The fields are described in client/src/shared/types.ts (GameJ).
 */
public final class GameView {
    private GameView() {}

    public static Map<String, Object> view(Game g, int seat) {
        boolean over = g.phase.equals("over");
        Player me = g.players.get(seat);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("round", g.round);
        m.put("phase", g.phase);
        m.put("watch", g.watch);
        m.put("stage", g.stage);
        m.put("you", seat);
        m.put("target", g.s.target);
        List<Object> players = new ArrayList<>();
        for (Player p : g.players) players.add(player(p, over || g.s.openPoints));
        m.put("players", players);

        Map<String, Object> mine = new LinkedHashMap<>();
        mine.put("house", me.masked ? null : me.house.toJson());
        mine.put("masked", me.masked);
        mine.put("hand", Card.ids(me.hand));
        mine.put("pebbles", me.pebbles.stream().map(Pebble::toJson).toList());
        mine.put("total", me.total());
        m.put("me", mine);

        m.put("known", me.known.stream().map(GameView::known).toList());
        Game.Task task = g.taskOf(seat);
        m.put("task", task == null ? null : task.toJson());
        m.put("acting", g.acting == null ? null : Game.onBoard(g.acting));
        m.put("queue", g.queue.stream().map(Game::onBoard).toList());
        m.put("waiting", waiting(g));
        m.put("discards", g.discards.size());
        m.put("deck", g.undealt);
        m.put("result", g.result == null ? null : result(g, seat));
        m.put("winners", g.winners);
        m.put("log", g.log.stream().map(e -> e.seenBy(seat)).toList());
        return m;
    }

    private static Map<String, Object> player(Player p, boolean points) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("seat", p.seat);
        m.put("alive", p.alive);
        m.put("pebbles", p.pebbles.size());
        m.put("hand", p.hand.size());
        List<Object> played = new ArrayList<>();
        for (Player.Played c : p.played) {
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("card", c.card.id());
            x.put("acted", c.acted);
            played.add(x);
        }
        m.put("played", played);
        m.put("open", p.open);
        m.put("house", p.open ? p.house.toJson() : null);
        if (points) m.put("total", p.total());
        return m;
    }

    private static Map<String, Object> known(Player.Known k) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("seat", k.seat());
        if (k.house() != null) m.put("house", k.house().toJson());
        if (k.card() != null) m.put("card", k.card().id());
        m.put("by", k.by().id());
        m.put("watch", k.watch());
        return m;
    }

    /**
     * Whom the table may see thinking. While cards are picked for a watch that is nobody: how fast a pick is made
     * would tell who has one. Somebody asked for a Mirror or a Martyr is not named either, only the attacker.
     */
    private static List<Integer> waiting(Game g) {
        if ("choose".equals(g.stage)) return List.of();
        return g.pending.stream().map(t -> t.type.equals("answer") ? g.acting.seat() : t.player).toList();
    }

    /** The result of the round as this seat sees it: of the pebbles won, only the value of its own. -1: nobody's. */
    static Map<String, Object> result(Game g, int seat) {
        Dawn d = g.result;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("winner", d.winner);
        m.put("why", d.why);
        List<Object> compare = new ArrayList<>();
        for (Integer[] x : d.compare) {
            Map<String, Object> c = new LinkedHashMap<>();
            c.put("moth", x[0]);
            c.put("viper", x[1]);
            compare.add(c);
        }
        m.put("compare", compare);
        List<Object> houses = new ArrayList<>();
        for (Player p : g.players) {
            Map<String, Object> h = p.house.toJson(p.seat);
            h.put("alive", p.alive);
            houses.add(h);
        }
        m.put("houses", houses);
        m.put("mastermind", d.mastermind);
        List<Object> awards = new ArrayList<>();
        for (Dawn.Award a : d.awards) {
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("seat", a.seat());
            x.put("why", a.why());
            // The last pebble in the row is the one just won.
            if (a.seat() == seat) x.put("value", g.players.get(seat).pebbles.getLast().value());
            awards.add(x);
        }
        m.put("awards", awards);
        return m;
    }
}
