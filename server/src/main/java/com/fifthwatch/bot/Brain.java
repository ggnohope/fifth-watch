package com.fifthwatch.bot;

import java.util.*;

import static com.fifthwatch.bot.Seen.num;

/**
 * Plays one seat of one game. It is given what that seat's page would be sent and answers with an action a page
 * could send, so it knows no more and can do no more than a player: the game checks every move. It weighs moves by
 * imagining many tables that fit what it knows ({@link Odds}). What it remembers beyond the view (what was said, the
 * scroll it was dealt) is a convenience: after a restart it starts afresh and plays on.
 */
public final class Brain {
    private final Level level;
    private final boolean easy;
    private final Random rng;
    private final long seed;
    /** The round it is thinking about, and the scroll it was dealt in it. */
    private int round = -1, first = -1;
    private record Said(int seat, String id, int about) {}
    private final List<Said> heard = new ArrayList<>();
    /** Lines it has used this round. */
    private final Set<String> used = new HashSet<>();
    /** The house it claims this round, or -1 while it has not said. */
    private int claim = -1;

    public Brain(Level level, long seed) {
        this.level = level;
        this.easy = level == Level.EASY;
        this.seed = seed;
        rng = new Random(seed);
    }

    /** Somebody said one of the ready-made lines. about may be null. */
    public void hear(int seat, String id, Integer about) {
        heard.add(new Said(seat, id, about == null ? -1 : about));
        if (heard.size() > 60) heard.remove(0);
    }

    private Seen look(Map<String, Object> view) {
        int r = num(view.get("round"));
        if (r != round) {
            if (round >= 0) heard.clear();
            round = r;
            first = -1;
            used.clear();
            claim = -1;
        }
        Seen s = new Seen(view, first);
        if (first < 0 && !s.masked && s.events.stream().noneMatch(e -> "swapped".equals(e.get("e")))) first = s.sure[s.me];
        if (easy) forget(s);
        return s;
    }

    /** An easy player loses track of some of what it saw a watch or more ago. */
    private void forget(Seen s) {
        for (int i = 0; i < s.n; i++)
            if (i != s.me && !s.open[i] && s.sure[i] >= 0 && new Random(seed ^ round * 31L + i * 7919L + s.watch / 2).nextInt(100) < 35
                    && !(s.task != null && s.task.get("house") != null && num(s.task.get("seat")) == i)) s.sure[i] = -1;
    }

    // ---------------------------------------------------------------- choices

    /** The action for the task this seat has.
     *  @param view what the seat is sent (GameView.view)
     *  @param now  the time in milliseconds; computers do not need it yet, but a page would know it */
    public Map<String, Object> decide(Map<String, Object> view, long now) {
        Seen s = look(view);
        if (s.task == null) return null;
        return switch ((String) s.task.get("type")) {
            case "keep" -> act("keep", "card", keep(s, cards(s)));
            case "play" -> act("play", "cards", play(s, cards(s)));
            case "target" -> act("target", "seats", target(s, (String) s.task.get("card"), Seen.seats(s.task.get("from")), num(s.task.get("count")), Boolean.TRUE.equals(s.task.get("optional"))));
            case "kill" -> act("choose", "yes", kill(s, num(s.task.get("seat"))));
            case "open" -> act("choose", "yes", openIt(s, num(s.task.get("seat"))));
            case "look" -> act("choose", "option", lookAt(s, num(s.task.get("seat")), strings(s.task.get("options"))));
            case "trade" -> act("trade", "give", trade(s));
            case "dig" -> dig(s, cards(s), strings(s.task.get("now")));
            case "answer" -> act("answer", "card", answer(s, cards(s), num(s.task.get("by"))));
            case "ready" -> act("ready");
            default -> throw new IllegalStateException("Unknown task " + s.task.get("type"));
        };
    }

    private static Map<String, Object> act(String type, Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", type);
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    private static List<String> cards(Seen s) { return strings(s.task.get("cards")); }

    private static List<String> strings(Object o) {
        List<String> out = new ArrayList<>();
        if (o instanceof Iterable<?> l) for (Object x : l) out.add(String.valueOf(x));
        return out;
    }

    /** What the seat makes of the others now. */
    private Odds odds(Seen s) {
        double danger = !s.phase.equals("night") ? 0.25 : new double[] {0.24, 0.24, 0.2, 0.13, 0.04}[Math.max(0, s.watch)];
        return new Odds(s, lean(s), danger, easy ? 24 : 240, rng);
    }

    /** What others did and said, turned into a leaning for each seat and house. */
    private double[][] lean(Seen s) {
        double[][] w = new double[s.n][3];
        for (double[] x : w) Arrays.fill(x, 1);
        if (!easy) {
            int[] at = s.sure;
            for (Map<String, Object> e : s.events) {
                int by, on;
                switch ((String) e.get("e")) {
                    case "killed" -> {
                        by = num(e.get("by"));
                        on = num(e.get("seat"));
                        // Who kills a player they looked at (Shade) or could have spared rarely shares the house.
                        double less = switch (String.valueOf(e.get("how"))) { case "shade" -> 0.2; case "judge" -> 0.45; case "sleeper" -> 0.65; default -> 1; };
                        pull(w, at, by, on, less);
                    }
                    case "spared" -> pull(w, at, num(e.get("seat")), num(e.get("target")), 4);
                    case "opened" -> { by = num(e.get("by")); on = num(e.get("seat")); if (by != on) pull(w, at, by, on, 0.5); }
                    default -> { }
                }
            }
        }
        // Words count for little, and for less when they come from somebody who is likely to be against us.
        for (Said q : heard) {
            if (q.seat >= s.n || q.about >= s.n) continue;
            double trust = easy ? 2.5 : 1.3;
            int mine = s.sure[s.me] < 0 ? -1 : Seen.house(s.sure[s.me]), theirs = s.sure[q.seat] < 0 ? -1 : Seen.house(s.sure[q.seat]);
            if (!easy && mine >= 0 && theirs >= 0) trust = mine == theirs ? 3 : 0.8;
            switch (q.id) {
                case "iAmMoth" -> w[q.seat][0] *= easy ? 2.5 : 1.25;
                case "iAmViper" -> w[q.seat][1] *= easy ? 2.5 : 1.25;
                case "iAmStray" -> w[q.seat][2] *= easy ? 2.5 : 1.3;
                case "isMoth" -> { if (q.about >= 0) w[q.about][0] *= trust; }
                case "isViper" -> { if (q.about >= 0) w[q.about][1] *= trust; }
                default -> { }
            }
        }
        return w;
    }

    /** by did something to on: by is `factor` times as likely to share its house. */
    private static void pull(double[][] w, int[] sure, int by, int on, double factor) {
        if (sure[on] >= 0) w[by][Seen.house(sure[on])] *= factor;
        else if (sure[by] >= 0) w[on][Seen.house(sure[by])] *= factor;
    }

    private double noise() { return easy ? rng.nextDouble() * 0.12 : rng.nextDouble() * 0.004; }

    // ---------------------------------------------------------------- draft

    private String keep(Seen s, List<String> from) {
        String best = null;
        double top = -9;
        for (String c : from) {
            double v = worth(s, c) + rng.nextDouble() * (easy ? 0.7 : 0.06);
            if (v > top) { top = v; best = c; }
        }
        return best;
    }

    /** How good a card is to have in this round, before the night. */
    private double worth(Seen s, String card) {
        int scroll = s.sure[s.me], rank = scroll < 0 ? 5 : Seen.rank(scroll);
        boolean stray = scroll == Seen.STRAY;
        boolean richer = false;
        for (int i = 0; i < s.n; i++) richer |= i != s.me && s.pebbles[i] > s.pebbles[s.me];
        boolean info = s.cards.stream().anyMatch(c -> c.startsWith("lookout") || c.startsWith("diviner"));
        boolean killer = s.cards.stream().anyMatch(c -> c.startsWith("sleeper") || c.startsWith("shade") || c.equals("masker6"));
        double early = (6 - number(card)) * 0.012;
        return switch (role(card)) {
            case "lookout" -> 0.42 + (killer ? 0.16 : 0);
            case "diviner" -> 0.47 + (killer ? 0.16 : 0);
            case "sleeper" -> (stray ? 0.45 : 0.6) + (info ? 0.14 : 0) + early;
            case "shade" -> (stray ? 0.45 : 0.72) + (info ? 0.04 : 0) + early;
            case "mirror" -> stray ? 0.85 : 0.5 + (rank == 0 ? 0.2 : rank == 1 ? 0.08 : 0);
            case "martyr" -> stray ? 0.7 : 0.62;
            case "mastermind" -> stray ? 0.1 : 0.95;
            case "masker" -> switch (number(card)) {
                case 1 -> stray ? 0.5 : 0.52;
                case 2 -> 0.58;
                case 3 -> stray ? 0.25 : 0.4;
                case 4 -> s.own.stream().anyMatch(p -> p[1] < 4) ? 0.55 : 0.4;
                case 5 -> richer ? 1.05 : 0.08;
                default -> stray ? 0.4 : 0.7;
            };
            default -> 0.3;
        };
    }

    private static String role(String card) { return card.replaceAll("\\d", ""); }

    private static int number(String card) {
        char c = card.charAt(card.length() - 1);
        return Character.isDigit(c) ? c - '0' : 0;
    }

    // ---------------------------------------------------------------- night

    private List<String> play(Seen s, List<String> can) {
        List<String> out = new ArrayList<>();
        if (can.isEmpty()) return out;
        Odds o = odds(s);
        for (String c : can) if (use(s, o, c)) out.add(c);
        return out;
    }

    private boolean use(Seen s, Odds o, String card) {
        // Now and then it lets a card go: others should not be sure that silence means nothing.
        if (rng.nextInt(100) < (easy ? 12 : 2)) return false;
        return switch (role(card)) {
            case "sleeper" -> easy || best(s, o, others(s)) > o.now() + 0.005;
            case "masker" -> switch (number(card)) {
                case 1 -> easy || swap(s, o, others(s, true)).gain > 0.03;
                case 4 -> others(s).stream().anyMatch(i -> !s.open[i] || s.pebbles[i] > 0);
                case 5 -> richest(s, others(s)) >= 0;
                case 6 -> easy ? rng.nextBoolean() : best(s, o, others(s)) > o.now() + 0.04;
                default -> true;
            };
            default -> true;
        };
    }

    /** Living players this seat could pick; with itself where that is allowed. */
    private static List<Integer> others(Seen s, boolean... self) {
        List<Integer> out = new ArrayList<>();
        for (int i = 0; i < s.n; i++) if (s.alive[i] && (i != s.me || self.length > 0) && !(self.length > 0 && s.open[i])) out.add(i);
        return out;
    }

    private double best(Seen s, Odds o, List<Integer> from) {
        double top = -9;
        for (int i : from) top = Math.max(top, victim(s, o, i));
        return top;
    }

    /** What killing this player is worth, with a little extra for those who are a danger or ahead. */
    private double victim(Seen s, Odds o, int seat) {
        double v = o.strike(seat);
        if (easy) return v;
        for (Map.Entry<String, Integer> h : s.holds.entrySet()) if (h.getValue() == seat && (h.getKey().startsWith("shade") || h.getKey().startsWith("sleeper"))) v += 0.05;
        if (heard.stream().anyMatch(q -> q.seat == seat && q.about == s.me && q.id.equals("killThem"))) v += 0.02;
        // Whoever has won most is worth stopping, a little.
        return v + 0.004 * s.pebbles[seat];
    }

    private List<Integer> target(Seen s, String card, List<Integer> from, int count, boolean optional) {
        if (from.isEmpty()) return List.of();
        if (count == 2) {
            Pair p = swap(s, odds(s), from);
            return List.of(p.a, p.b);
        }
        String role = role(card);
        int n = number(card);
        if (role.equals("masker") && n == 5) {
            int r = richest(s, from);
            return r >= 0 ? List.of(r) : optional ? List.of() : List.of(from.get(0));
        }
        boolean lethal = role.equals("sleeper") || role.equals("masker") && n == 6;
        Odds o = odds(s);
        int pick = from.get(0);
        double top = -99;
        for (int i : from) {
            double v;
            if (lethal || role.equals("shade")) {
                v = victim(s, o, i);
                // A Shade sees the scroll first, so a guess is worth more than a friend it is sure of.
                if (role.equals("shade") && s.sure[i] < 0) v += 0.01;
            } else if (role.equals("masker") && n == 4) {
                v = s.pebbles[i] > 0 && s.own.stream().anyMatch(p -> p[1] < 4) ? 1 + s.pebbles[i] * 0.05 : s.sure[i] < 0 ? 0.6 : 0;
            } else {
                // Looking: at somebody unknown, best at one whose fall would change the round.
                v = s.sure[i] >= 0 ? -1 : Math.abs(o.kill(i) - o.now());
                if (role.equals("diviner") && s.hand[i] == 0) v -= 0.05;
            }
            v += rng.nextDouble() * (easy ? 0.4 : 0.02);
            if (v > top) { top = v; pick = i; }
        }
        return List.of(pick);
    }

    /** The one with most pebbles among those with more than this seat has, or -1. */
    private int richest(Seen s, List<Integer> from) {
        int pick = -1;
        double top = 0;
        for (int i : from) {
            double v = s.pebbles[i] + rng.nextDouble() * 0.5;
            if (s.pebbles[i] > s.pebbles[s.me] && v > top) { top = v; pick = i; }
        }
        return pick;
    }

    private record Pair(int a, int b, double gain) {}

    private Pair swap(Seen s, Odds o, List<Integer> from) {
        double now = o.now();
        Pair top = null;
        for (int x = 0; x < from.size(); x++)
            for (int y = x + 1; y < from.size(); y++) {
                int a = from.get(x), b = from.get(y);
                double v = o.swap(a, b) - now + noise() * 3;
                // Seeing two scrolls is worth something too.
                v += (s.sure[a] < 0 ? 0.01 : 0) + (s.sure[b] < 0 ? 0.01 : 0);
                if (top == null || v > top.gain) top = new Pair(a, b, v);
            }
        return top == null ? new Pair(-1, -1, -1) : top;
    }

    private boolean kill(Seen s, int seat) {
        Odds o = odds(s);
        return victim(s, o, seat) + noise() > o.now() + (Seen.house(Math.max(0, s.sure[s.me])) == 2 ? 0.02 : 0);
    }

    private boolean openIt(Seen s, int seat) {
        int mine = s.sure[s.me], theirs = s.sure[seat];
        if (mine < 0 || theirs < 0 || mine == Seen.STRAY) return rng.nextInt(4) == 0;
        // Show an enemy who matters to the whole table; never a friend.
        return Seen.house(theirs) != Seen.house(mine) && (Seen.rank(theirs) <= s.n / 4 || rng.nextInt(3) == 0);
    }

    private String lookAt(Seen s, int seat, List<String> options) {
        boolean pebble = options.contains("pebble"), cheap = s.own.stream().anyMatch(p -> p[1] < 4);
        if (pebble && (cheap || s.sure[seat] >= 0 || !options.contains("house"))) return "pebble";
        return options.contains("house") ? "house" : options.get(0);
    }

    private Integer trade(Seen s) {
        int[] low = null;
        for (int[] p : s.own) if (low == null || p[1] < low[1]) low = p;
        if (low == null) return null;
        // An unseen pebble is worth 2.8 on average.
        double theirs = s.task.get("value") != null ? num(s.task.get("value")) : 2.8;
        return theirs > low[1] ? low[0] : null;
    }

    private Map<String, Object> dig(Seen s, List<String> two, List<String> now) {
        String best = two.get(0);
        double top = -9;
        for (String c : two) {
            String r = role(c);
            boolean soon = now.contains(c), later = r.equals("sleeper") || r.equals("shade") || r.equals("mirror") || r.equals("martyr") || r.equals("mastermind");
            double v = (soon || later ? worth(s, c) : 0) + noise();
            if (v > top) { top = v; best = c; }
        }
        String r = role(best);
        boolean keep = r.equals("sleeper") || r.equals("shade") || !now.contains(best);
        // A killer is worth more at once than a watch later, unless it is still unclear whom to strike.
        if (keep && now.contains(best) && !easy) {
            Odds o = odds(s);
            keep = best(s, o, others(s)) < o.now() + 0.08;
        }
        return act("dig", "card", best, "now", !keep);
    }

    private String answer(Seen s, List<String> can, int by) {
        if (can.size() == 1) return can.get(0);
        if (can.isEmpty()) return null;
        // Mirror: live, and the attacker falls. Martyr: fall, and take a pebble.
        Odds o = odds(s);
        return o.fall() + 1 > o.strike(by) + noise() ? "martyr" : "mirror";
    }

    // ---------------------------------------------------------------- talk

    /** Something to say at the table ({say, about?}), or null. Asked every few seconds; mostly it keeps quiet. */
    public Map<String, Object> talk(Map<String, Object> view) {
        Seen s = look(view);
        if (rng.nextInt(100) >= (s.alive[s.me] ? 30 : 12)) return null;
        if (s.phase.equals("dawn") || s.phase.equals("over")) return line("wellPlayed", -1);
        if (s.phase.equals("draft")) return null;
        List<Integer> living = others(s);
        if (living.isEmpty()) return null;
        int any = living.get(rng.nextInt(living.size())), mine = s.sure[s.me] < 0 ? 2 : Seen.house(s.sure[s.me]);

        for (int k = s.events.size() - 1; k >= 0 && k > s.events.size() - 8; k--) {
            Map<String, Object> e = s.events.get(k);
            if ("killed".equals(e.get("e")) && num(e.get("seat")) == s.me && num(e.get("by")) != s.me && s.alive[num(e.get("by"))]) return line("revenge", num(e.get("by")));
        }
        for (int i : living) {
            if (s.sure[i] < 0 || s.open[i] || mine == 2) continue;
            int theirs = Seen.house(s.sure[i]);
            boolean enemy = theirs != mine && theirs != 2;
            int what = rng.nextInt(10);
            if (enemy && what < 4) return line("killThem", i);
            // Mostly true, sometimes turned round.
            if (theirs != 2 && what < 7) return line((theirs == 0) == (what != 6) ? "isMoth" : "isViper", i);
            if (what < 8) return line("iKnowThem", i);
            if (!enemy) return line(what == 8 ? "trust" : "spareThem", i);
        }
        return switch (rng.nextInt(9)) {
            case 0, 1, 2 -> {
                // Two in three tell the truth; the Stray always hides.
                if (claim < 0) claim = mine == 2 ? rng.nextInt(2) : rng.nextInt(3) < 2 ? mine : 1 - mine;
                yield line(claim == 0 ? "iAmMoth" : "iAmViper", -1);
            }
            case 3 -> line("whoKnows", -1);
            case 4 -> line("quiet", any);
            case 5 -> line("suspect", any);
            case 6 -> line("trust", any);
            case 7 -> s.watch >= 3 ? line("spareMe", -1) : null;
            default -> null;
        };
    }

    private Map<String, Object> line(String id, int about) {
        if (!used.add(id)) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("say", id);
        if (about >= 0) m.put("about", about);
        return m;
    }

    @Override
    public String toString() { return "Brain(" + level.id + ")"; }
}
