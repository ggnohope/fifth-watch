package com.fifthwatch.game;

import java.util.*;

/**
 * One game, from the first deal until somebody reaches the target. All secrets live here; what a seat may
 * see of them is {@link GameView}'s business.
 * <p>
 * The same seed and the same actions always give the same game, so a room can be rebuilt from its log.
 * An action is checked completely before anything changes: a refused one leaves no trace.
 * <p>
 * The rules, with the choices made where the published text is silent, are in docs/rules.md.
 */
public final class Game {
    public static final int MIN_PLAYERS = 4, MAX_PLAYERS = 11;
    private static final List<Integer> PEBBLE_MIX = List.of(2, 2, 3, 3, 4);
    /** The bag holds this many mixes when full: 35 pebbles. */
    private static final int MIXES = 7;

    /** A choice the game waits for. It stays the same object until it is answered. */
    public static final class Task {
        public final int player;
        /** One of the task names in docs/contract.md. */
        public final String type;
        /** What the player is told with it: seen by nobody else. */
        private final Map<String, Object> data = new LinkedHashMap<>();
        // The same facts as objects, for checking the answer.
        private List<Card> cards = List.of();
        private List<Integer> from = List.of();
        private int count;
        private boolean optional;

        private Task(int player, String type) {
            this.player = player;
            this.type = type;
            data.put("type", type);
        }

        private Task with(String key, Object value) {
            data.put(key, value);
            return this;
        }

        private Task cards(List<Card> list) {
            cards = List.copyOf(list);
            return with("cards", Card.ids(cards));
        }

        /** Whether there is nothing to choose: a watch in which this player has no card to play. */
        public boolean idle() { return type.equals("play") && cards.isEmpty(); }

        /** As the player's page gets it. */
        public Map<String, Object> toJson() { return Collections.unmodifiableMap(data); }

        /** The kind of action that answers it. */
        String answer() {
            return switch (type) {
                case "kill", "open", "look" -> "choose";
                default -> type;
            };
        }
    }

    /** A card at work, or waiting for its number. */
    record Turn(int seat, Card card) {}

    public final Settings s;
    public final int n;
    /** "draft", "night", "dawn" or "over". */
    public String phase;
    public final List<Task> pending = new ArrayList<>();
    /** Empty until the phase is "over". */
    public List<Integer> winners = List.of();

    final List<Player> players = new ArrayList<>();
    final List<Event> log = new ArrayList<>();
    int round;
    /** 0 to 4 at night, 4 at dawn, null before the night. */
    Integer watch;
    /** At night "choose" (picking cards) or "act" (cards doing their work), otherwise null. */
    String stage;
    Turn acting;
    final List<Turn> queue = new ArrayList<>();
    final List<Card> discards = new ArrayList<>();
    /** Cards nobody was dealt this round. */
    int undealt;
    Dawn result;

    private final Random rng;
    private final List<Integer> bag = new ArrayList<>();
    private int seq, pebbleSeq, beat;

    /** Draft: which pick it is, and what lies before each seat. */
    private int step;
    private List<List<Card>> offered = List.of();
    /** Watch: what each seat has decided to play, null while it is still thinking. */
    private List<List<Card>> picks = List.of();
    /** Who the card at work is aimed at, and the pebble the Merchant saw there (null if he looked at the scroll). */
    private int victim = -1;
    private Pebble seenPebble;

    public Game(Settings s, int players, long seed) {
        if (players < MIN_PLAYERS || players > MAX_PLAYERS) throw new IllegalArgumentException("4 to 11 players, not " + players);
        this.s = s;
        n = players;
        rng = new Random(seed);
        for (int i = 0; i < n; i++) this.players.add(new Player(i));
        startRound();
    }

    // ---------------------------------------------------------------- the outside

    /** What the game waits for from this seat, or null. */
    public Task taskOf(int seat) {
        for (Task t : pending) if (t.player == seat) return t;
        return null;
    }

    /** Answers the seat's task. Throws a GameException, and changes nothing, when the answer is not allowed. */
    public void act(int seat, Map<String, Object> a) {
        Task t = taskOf(seat);
        if (t == null || !t.answer().equals(a.get("type"))) throw new GameException("not_your_task");
        answer(t, a);
        playRetired();
    }

    /** The person at this seat is gone for good: from now on the game answers for it at once, as plainly as it can. */
    public void retire(int seat) {
        players.get(seat).retired = true;
        playRetired();
    }

    private void playRetired() {
        // With nobody left there is no game to keep going.
        while (players.stream().anyMatch(p -> !p.retired)) {
            Task t = pending.stream().filter(x -> players.get(x.player).retired).findFirst().orElse(null);
            if (t == null) return;
            answer(t, autoAction(t, rng));
        }
    }

    /**
     * The plainest legal answer, for players who are away or out of time: stay silent, spare, keep things as they
     * are, and where something must be picked pick any. Only a Mirror or a Martyr is used: it is that or dying for nothing.
     */
    public Map<String, Object> autoAction(Task t, Random r) {
        Map<String, Object> a = new LinkedHashMap<>();
        a.put("type", t.answer());
        switch (t.type) {
            case "keep" -> a.put("card", any(t.cards, r).id());
            case "play" -> a.put("cards", List.of());
            case "target" -> {
                List<Integer> seats = new ArrayList<>(t.from);
                Collections.shuffle(seats, r);
                a.put("seats", t.optional ? List.of() : List.copyOf(seats.subList(0, t.count)));
            }
            case "kill", "open" -> a.put("yes", false);
            case "look" -> a.put("option", "house");
            case "trade" -> a.put("give", null);
            case "dig" -> {
                a.put("card", any(t.cards, r).id());
                a.put("now", false);
            }
            case "answer" -> a.put("card", t.cards.get(0).id());
            default -> { } // ready
        }
        return a;
    }

    private static Card any(List<Card> cards, Random r) { return cards.get(r.nextInt(cards.size())); }

    /** The number of the last event. */
    public int seq() { return seq; }

    /** How long the events since the last clearBeat() take on screen, in milliseconds. */
    public int beat() { return beat; }

    public void clearBeat() { beat = 0; }

    // ---------------------------------------------------------------- round and draft

    private void startRound() {
        round++;
        phase = "draft";
        watch = null;
        stage = null;
        acting = null;
        result = null;
        queue.clear();
        discards.clear();
        log.removeIf(e -> e.round < round - 1);
        event("round", "round", round);

        List<House> scrolls = House.forTable(n);
        Collections.shuffle(scrolls, rng);
        List<Card> deck = new ArrayList<>(Card.ALL);
        Collections.shuffle(deck, rng);
        offered = new ArrayList<>();
        for (Player p : players) {
            p.newRound(scrolls.get(p.seat));
            offered.add(new ArrayList<>(deck.subList(3 * p.seat, 3 * p.seat + 3)));
        }
        undealt = deck.size() - 3 * n;
        event("dealt");
        askToKeep(1);
    }

    private void askToKeep(int step) {
        this.step = step;
        for (Player p : players) ask(new Task(p.seat, "keep").cards(offered.get(p.seat)).with("step", step));
    }

    private void keep(Task t, Card card) {
        Player p = players.get(t.player);
        done(t);
        offered.get(p.seat).remove(card);
        p.hand.add(card);
        event("kept", "seat", p.seat);
        if (!pending.isEmpty()) return;
        if (step == 1) {
            // Two cards go to the left: seat i passes to i - 1, so seat i gets what i + 1 had.
            Collections.rotate(offered, -1);
            event("passed");
            askToKeep(2);
        } else {
            offered.forEach(discards::addAll);
            offered = List.of();
            event("discarded");
            phase = "night";
            startWatch(0);
        }
    }

    // ---------------------------------------------------------------- the night

    void startWatch(int w) {
        watch = w;
        stage = "choose";
        event("watch", "watch", w);
        picks = new ArrayList<>(Collections.nCopies(n, null));
        // Everybody alive is asked, also those with nothing to play: who is not asked would be known to have nothing.
        for (Player p : players) if (p.alive) ask(new Task(p.seat, "play").cards(p.cardsOf(w)));
        if (pending.isEmpty()) dawn();
    }

    private void pick(Task t, List<Card> cards) {
        done(t);
        picks.set(t.player, cards);
        if (pending.isEmpty()) openPicks();
    }

    /** All picks open together and then act by their numbers. */
    private void openPicks() {
        List<Map<String, Object>> plays = new ArrayList<>();
        for (Player p : players) {
            List<Card> cards = picks.get(p.seat);
            if (cards == null) continue;
            for (Card c : cards) {
                p.hand.remove(c);
                p.played.add(new Player.Played(c, false));
                queue.add(new Turn(p.seat, c));
            }
        }
        queue.sort(Comparator.comparingInt(x -> x.card.n()));
        for (Turn x : queue) plays.add(onBoard(x));
        event("played", "plays", plays);
        stage = "act";
        nextCard();
    }

    static Map<String, Object> onBoard(Turn x) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("seat", x.seat);
        m.put("card", x.card.id());
        return m;
    }

    private void nextCard() {
        acting = null;
        if (!queue.isEmpty()) begin(queue.remove(0));
        else if (watch < Card.SHADES && players.stream().anyMatch(p -> p.alive)) startWatch(watch + 1);
        else dawn();
    }

    /** The card at work is finished, whether or not its owner still stands. */
    private void finish() {
        acted(acting);
        nextCard();
    }

    private void acted(Turn x) {
        for (Player.Played c : players.get(x.seat).played) if (c.card.equals(x.card)) c.acted = true;
    }

    /** The card does nothing: nobody to aim at, or its owner is dead. */
    private void lose(Turn x) {
        event("lost", "seat", x.seat, "card", x.card.id());
        acted(x);
    }

    private void begin(Turn x) {
        acting = x;
        victim = -1;
        seenPebble = null;
        event("turn", "seat", x.seat, "card", x.card.id());
        Player me = players.get(x.seat);
        List<Integer> others = players.stream().filter(p -> p.alive && p != me).map(p -> p.seat).toList();
        if (x.card.watch() != Card.MASKERS) { aim(others, 1, false); return; }
        switch (x.card.n()) {
            case Card.SHAPESHIFTER -> aim(players.stream().filter(p -> p.alive && !p.open).map(p -> p.seat).toList(), 2, false);
            case Card.GRAVEDIGGER -> dig();
            case Card.THIEF -> {
                openScroll(me, me.seat);
                aim(others.stream().filter(o -> players.get(o).pebbles.size() > me.pebbles.size()).toList(), 1, true);
            }
            case Card.JUDGE -> {
                openScroll(me, me.seat);
                aim(others, 1, false);
            }
            default -> aim(others, 1, false); // Troublemaker, Merchant
        }
    }

    /** Asks the owner of the card at work whom it is meant for, unless there is nobody. */
    private void aim(List<Integer> from, int count, boolean optional) {
        if (from.size() < count) {
            lose(acting);
            nextCard();
            return;
        }
        Task t = new Task(acting.seat, "target").with("card", acting.card.id()).with("from", from).with("count", count).with("optional", optional);
        t.from = from;
        t.count = count;
        t.optional = optional;
        ask(t);
    }

    private void aimed(Task t, List<Integer> seats) {
        done(t);
        if (seats.isEmpty()) { finish(); return; } // the Thief thought better of it
        Player me = players.get(t.player), them = players.get(seats.get(0));
        victim = them.seat;
        Card card = acting.card;
        switch (card.watch()) {
            case Card.LOOKOUTS -> { peek(me, them, null); finish(); }
            case Card.DIVINERS -> { peek(me, them, them.hand.isEmpty() ? null : any(them.hand, rng)); finish(); }
            case Card.SLEEPERS -> attack("sleeper");
            case Card.SHADES -> {
                peek(me, them, null);
                ask(new Task(me.seat, "kill").with("seat", them.seat).with("house", them.house.toJson()));
            }
            default -> {
                switch (card.n()) {
                    case Card.SHAPESHIFTER -> { swap(me, them, players.get(seats.get(1))); finish(); }
                    case Card.TROUBLEMAKER -> {
                        peek(me, them, null);
                        if (them.open) finish(); // nothing left to open
                        else ask(new Task(me.seat, "open").with("seat", them.seat).with("house", them.house.toJson()));
                    }
                    case Card.MERCHANT -> {
                        // Without pebbles there the scroll is all there is to see.
                        if (them.pebbles.isEmpty()) look(me, them, "house");
                        else ask(new Task(me.seat, "look").with("seat", them.seat).with("options", List.of("house", "pebble")));
                    }
                    case Card.THIEF -> { steal(me, them); finish(); }
                    default -> { die(them, me.seat, "judge"); finish(); }
                }
            }
        }
    }

    // ---------------------------------------------------------------- looking, opening, swapping

    /** me looks at their scroll, and at one of their cards if there is one to see. */
    private void peek(Player me, Player them, Card card) {
        Event e = event("peeked", "seat", me.seat, "targets", List.of(them.seat)).only(me.seat, "houses", List.of(them.house.toJson(them.seat)));
        if (card != null) e.only(me.seat, "card", card.id());
        me.known.add(new Player.Known(them.seat, them.house, card, acting.card, watch));
    }

    private void openScroll(Player p, int by) {
        if (p.open) return;
        p.open = true;
        p.masked = false;
        event("opened", "seat", p.seat, "house", p.house.house(), "rank", p.house.rank(), "by", by);
    }

    private void swap(Player me, Player a, Player b) {
        List<Integer> both = List.of(a.seat, b.seat);
        event("peeked", "seat", me.seat, "targets", both).only(me.seat, "houses", List.of(a.house.toJson(a.seat), b.house.toJson(b.seat)));
        House was = a.house;
        a.house = b.house;
        b.house = was;
        for (Player p : List.of(a, b)) {
            p.masked = p != me;
            // He moved the scrolls himself, so he knows where they are now, not only where they were.
            if (p != me) me.known.add(new Player.Known(p.seat, p.house, null, acting.card, watch));
        }
        event("swapped", "seat", me.seat, "targets", both);
    }

    // ---------------------------------------------------------------- the Gravedigger

    private void dig() {
        List<Card> found = new ArrayList<>(discards);
        Collections.shuffle(found, rng);
        found = found.subList(0, Math.min(2, found.size()));
        if (found.isEmpty()) {
            lose(acting);
            nextCard();
            return;
        }
        ask(new Task(acting.seat, "dig").cards(found).with("now", found.stream().filter(c -> c.watch() >= 0).map(Card::id).toList()));
    }

    /** Playing it at once puts it to work straight away, before the Maskers with higher numbers. */
    private void dug(Task t, Card card, boolean now) {
        done(t);
        Player me = players.get(t.player);
        discards.remove(card);
        if (now) event("dug", "seat", me.seat, "now", card.id()).only(me.seat, "card", card.id());
        else event("dug", "seat", me.seat).only(me.seat, "card", card.id());
        acted(acting);
        if (!now) {
            me.hand.add(card);
            nextCard();
            return;
        }
        me.played.add(new Player.Played(card, false));
        begin(new Turn(me.seat, card));
    }

    // ---------------------------------------------------------------- pebbles

    private void look(Player me, Player them, String what) {
        Event e = event("looked", "seat", me.seat, "target", them.seat, "what", what);
        Task t = new Task(me.seat, "trade").with("seat", them.seat);
        if (what.equals("house")) {
            e.only(me.seat, "house", them.house.toJson());
            t.with("house", them.house.toJson());
            me.known.add(new Player.Known(them.seat, them.house, null, acting.card, watch));
        } else {
            seenPebble = any(them);
            e.only(me.seat, "value", seenPebble.value());
            t.with("value", seenPebble.value());
        }
        if (me.pebbles.isEmpty() || them.pebbles.isEmpty()) { finish(); return; } // nothing to trade
        ask(t.with("pebbles", me.pebbles.stream().map(Pebble::toJson).toList()));
    }

    private Pebble any(Player p) { return p.pebbles.get(rng.nextInt(p.pebbles.size())); }

    /** Mine for theirs: the one I saw, or any of them after looking at the scroll. give = null: no trade. */
    private void trade(Task t, Pebble give) {
        done(t);
        Player me = players.get(t.player), them = players.get(victim);
        Event e = event("traded", "seat", me.seat, "target", them.seat, "done", give != null);
        if (give != null) {
            Pebble take = seenPebble != null ? seenPebble : any(them);
            me.pebbles.set(me.pebbles.indexOf(give), take);
            them.pebbles.set(them.pebbles.indexOf(take), give);
            e.only(me.seat, "got", take.value()).only(me.seat, "gave", give.value());
            e.only(them.seat, "got", give.value()).only(them.seat, "gave", take.value());
        }
        finish();
    }

    private void steal(Player me, Player them) {
        Pebble p = any(them);
        them.pebbles.remove(p);
        me.pebbles.add(p);
        event("stole", "seat", me.seat, "target", them.seat).only(me.seat, "value", p.value()).only(them.seat, "value", p.value());
    }

    private void gain(Player p, String why) {
        if (bag.isEmpty()) {
            for (int i = 0; i < MIXES; i++) bag.addAll(PEBBLE_MIX);
            Collections.shuffle(bag, rng);
        }
        Pebble q = new Pebble(++pebbleSeq, bag.remove(bag.size() - 1));
        p.pebbles.add(q);
        event("gained", "seat", p.seat, "why", why).only(p.seat, "value", q.value());
    }

    // ---------------------------------------------------------------- killing

    /** A Sleepwalker or a Shade strikes; somebody with a Mirror or a Martyr gets to answer first. */
    private void attack(String how) {
        Player them = players.get(victim);
        List<Card> answers = them.answers();
        if (answers.isEmpty()) {
            die(them, acting.seat, how);
            finish();
        } else ask(new Task(them.seat, "answer").with("by", acting.seat).cards(answers));
    }

    private void answered(Task t, Card card) {
        done(t);
        Player them = players.get(t.player), attacker = players.get(acting.seat);
        if (card != null) {
            them.hand.remove(card);
            them.played.add(new Player.Played(card, true));
            event("answered", "seat", them.seat, "card", card.id(), "by", attacker.seat);
        }
        if (Card.MIRROR.equals(card)) die(attacker, them.seat, "mirror");
        else {
            die(them, attacker.seat, acting.card.watch() == Card.SLEEPERS ? "sleeper" : "shade");
            if (card != null) gain(them, "martyr");
        }
        finish();
    }

    private void die(Player p, int by, String how) {
        p.alive = false;
        event("killed", "seat", p.seat, "by", by, "how", how);
        // Open cards that were still waiting for their number die with their owner.
        for (Turn x : queue.stream().filter(x -> x.seat == p.seat).toList()) {
            queue.remove(x);
            lose(x);
        }
    }

    // ---------------------------------------------------------------- dawn

    private void dawn() {
        phase = "dawn";
        watch = Card.SHADES;
        stage = null;
        result = new Dawn(players);
        for (Player p : players) {
            p.open = true;
            p.masked = false;
        }
        if (result.mastermind != null) {
            Player m = players.get(result.mastermind);
            m.hand.remove(Card.MASTERMIND);
            m.played.add(new Player.Played(Card.MASTERMIND, true));
        }
        Event e = event("dawn");
        for (Dawn.Award a : result.awards) gain(players.get(a.seat()), a.why());
        // Written now that the pebbles are drawn: everybody sees the result, and the value of their own pebble in it.
        e.open.put("result", GameView.result(this, -1));
        for (Dawn.Award a : result.awards) e.only(a.seat(), "result", GameView.result(this, a.seat()));

        int best = players.stream().mapToInt(Player::total).max().orElse(0);
        if (best < s.target) {
            for (Player p : players) ask(new Task(p.seat, "ready"));
            return;
        }
        phase = "over";
        winners = players.stream().filter(p -> p.total() == best).map(p -> p.seat).toList();
        event("over", "winners", winners, "totals", players.stream().map(Player::total).toList());
    }

    // ---------------------------------------------------------------- answers from outside

    /** Reads and checks an answer; only when all of it is in order does the game move. */
    private void answer(Task t, Map<String, Object> a) {
        switch (t.type) {
            case "keep" -> keep(t, oneOf(t.cards, a.get("card")));
            case "play" -> {
                if (!(a.get("cards") instanceof List<?> ids)) throw new GameException("bad_card");
                List<Card> cards = new ArrayList<>();
                for (Object id : ids) {
                    Card c = oneOf(t.cards, id);
                    if (cards.contains(c)) throw new GameException("bad_card");
                    cards.add(c);
                }
                pick(t, cards);
            }
            case "target" -> {
                if (!(a.get("seats") instanceof List<?> list)) throw new GameException("bad_target");
                List<Integer> seats = new ArrayList<>();
                for (Object o : list) {
                    if (!(o instanceof Number x) || x.doubleValue() != x.intValue() || !t.from.contains(x.intValue()) || seats.contains(x.intValue()))
                        throw new GameException("bad_target");
                    seats.add(x.intValue());
                }
                if (seats.size() != t.count && !(t.optional && seats.isEmpty())) throw new GameException("bad_target");
                aimed(t, seats);
            }
            case "kill" -> {
                boolean yes = yes(a);
                done(t);
                if (yes) attack("shade");
                else {
                    event("spared", "seat", t.player, "target", victim);
                    finish();
                }
            }
            case "open" -> {
                boolean yes = yes(a);
                done(t);
                if (yes) openScroll(players.get(victim), t.player);
                finish();
            }
            case "look" -> {
                if (!"house".equals(a.get("option")) && !"pebble".equals(a.get("option"))) throw new GameException("bad_choice");
                done(t);
                look(players.get(t.player), players.get(victim), (String) a.get("option"));
            }
            case "trade" -> {
                Object id = a.get("give");
                Pebble give = id == null ? null : players.get(t.player).pebbles.stream()
                        .filter(p -> id instanceof Number x && x.doubleValue() == p.id()).findFirst().orElseThrow(() -> new GameException("bad_choice"));
                trade(t, give);
            }
            case "dig" -> {
                Card card = oneOf(t.cards, a.get("card"));
                boolean now = Boolean.TRUE.equals(a.get("now"));
                if (now && card.watch() < 0) throw new GameException("bad_choice");
                dug(t, card, now);
            }
            case "answer" -> answered(t, a.get("card") == null ? null : oneOf(t.cards, a.get("card")));
            case "ready" -> {
                done(t);
                if (pending.isEmpty()) startRound();
            }
            default -> throw new IllegalStateException(t.type);
        }
    }

    private static Card oneOf(List<Card> cards, Object id) {
        Card c = Card.of(id);
        if (c == null || !cards.contains(c)) throw new GameException("bad_card");
        return c;
    }

    private static boolean yes(Map<String, Object> a) {
        if (a.get("yes") instanceof Boolean b) return b;
        throw new GameException("bad_choice");
    }

    private void ask(Task t) { pending.add(t); }

    private void done(Task t) { pending.remove(t); }

    private Event event(String type, Object... fields) {
        Event e = new Event(++seq, round, type, fields);
        log.add(e);
        beat += e.beat();
        return e;
    }
}
