package com.fifthwatch.lobby;

import com.fifthwatch.bot.Brain;
import com.fifthwatch.bot.Level;
import com.fifthwatch.game.Game;
import com.fifthwatch.game.GameException;
import com.fifthwatch.game.GameView;
import com.fifthwatch.game.Settings;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.security.SecureRandom;
import java.util.*;
import java.util.function.LongSupplier;

/**
 * A table of up to 11 players sharing one game. All methods are synchronized on the room.
 * <p>
 * The room is event-sourced: every change is an event that {@link #apply} replays onto the state,
 * and {@link #commit} also appends it to the {@link Store}. Loading a room replays its events,
 * which works because the game engine is deterministic for a given seed and action list.
 * <p>
 * The room also keeps the time. What happens in the game takes a while to be seen on the table ({@link Game#beat}),
 * so the clock of a decision starts only when its scene has been played, for people and computers alike.
 */
public final class Room {
    private static final Logger log = LoggerFactory.getLogger(Room.class);
    public static final int MIN_SEATS = 4, MAX_SEATS = 11;
    static final int VERSION = 1;
    private static final SecureRandom RNG = new SecureRandom();
    private static final long DAY = 24 * 3600_000L;
    /** A player who has been disconnected this long gets their choices made for them. */
    static final long AWAY_GRACE_MS = 15_000;
    /** A host who has been disconnected this long hands the room to the first player still here. */
    static final long HOST_GRACE_MS = 30_000;
    /** How long the result of a round stays on the table when somebody does not press on. */
    static final long DAWN_MS = 40_000;
    /** A seat with nothing to play in a watch answers by itself this long after the others could, and up to as much more. */
    static final long SILENT_MS = 2000, SILENT_MORE_MS = 4000;
    /** A computer player thinks this long, up to as much more, and longer over a life. */
    static final long BOT_MS = 1000, BOT_MORE_MS = 2000, BOT_KILL_MS = 1200;
    /** Computer players take these in order, skipping names already at the table. */
    private static final List<String> BOT_NAMES = List.of("Miên", "Khoa", "Hạc", "Sương", "Trúc", "Lam", "Đông", "Tuyết", "Phong", "Dạ", "Yên");

    static final class Seat {
        String name;
        final String token;
        Connection conn;
        long offlineSince;
        /** Removed from a game in progress by the host: the seat stays, the server plays it. */
        boolean out;
        /** How well the computer plays this seat, or null for a person's. Nobody is ever sent its token. */
        Level bot;
        /** The computer's head for the current game. Not persisted: it starts afresh after a restart. */
        Brain brain;

        Seat(String name, String token, Level bot) {
            this.name = name;
            this.token = token;
            this.bot = bot;
        }

        /** Whether a person is here; a computer player never counts as one. */
        boolean online() { return conn != null && conn.isOpen(); }
    }

    /** The clock of one pending choice. */
    private static final class Clock {
        /** When its scene has been played; when a computer (or a seat with nothing to choose) answers; when time is up. */
        long start, answer, end;
        /** A watch in which this seat has nothing to play: it answers by itself. */
        boolean silent;
    }

    final String code;
    private final Store store;
    private final LongSupplier time;
    private final List<Seat> seats = new ArrayList<>();
    private final List<Map<String, Object>> chat = new ArrayList<>();
    private Settings settings = new Settings();
    private Game game;
    private int host;
    private int chatSeq;
    volatile long lastActive;
    /** The clocks of the pending choices, by identity. Not persisted: after a restart every choice gets its full time again. */
    private final Map<Game.Task, Clock> clocks = new IdentityHashMap<>();
    /** When the scenes played so far are over on the table. */
    private long shownAt;
    /** Nobody was here to watch: the clocks stood still. */
    private boolean asleep;
    /** When the next computer player may say something. */
    private long nextTalk;
    private final Random autoRng = new Random();

    private Room(String code, Store store, LongSupplier time) {
        this.code = code;
        this.store = store;
        this.time = time;
        lastActive = time.getAsLong();
    }

    static Room create(String code, Store store) { return create(code, store, System::currentTimeMillis); }

    static Room create(String code, Store store, LongSupplier time) {
        Room r = new Room(code, store, time);
        r.commit(event("room", "v", VERSION, "code", code));
        return r;
    }

    static Room load(String code, List<Map<String, Object>> events, Store store) { return load(code, events, store, System::currentTimeMillis); }

    /** Rebuilds a room from its stored events. Throws if the events no longer replay. */
    static Room load(String code, List<Map<String, Object>> events, Store store, LongSupplier time) {
        Room r = new Room(code, store, time);
        for (Map<String, Object> e : events) r.apply(e);
        for (Seat s : r.seats) s.offlineSince = r.lastActive;
        if (r.game != null) r.game.clearBeat();
        r.asleep = true;
        return r;
    }

    synchronized boolean idle() { return seats.stream().noneMatch(Seat::online); }

    /** The game in progress, or null; for tests in this package. */
    synchronized Game game() { return game; }

    /** How long an idle room is kept: short for lobbies and finished games, longer for games in progress. */
    synchronized long ttl() { return !playing() ? DAY : 7 * DAY; }

    private boolean playing() { return game != null && game.winners.isEmpty(); }

    // ---------------------------------------------------------------- events

    private static Map<String, Object> event(String type, Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("e", type);
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    /** Applies then persists; nothing is stored when the event is rejected. */
    private void commit(Map<String, Object> e) {
        apply(e);
        store.append(code, e);
    }

    @SuppressWarnings("unchecked")
    private void apply(Map<String, Object> e) {
        switch (String.valueOf(e.get("e"))) {
            case "room" -> { }
            case "join" -> {
                Seat s = new Seat((String) e.get("name"), (String) e.get("token"), Level.of(e.get("bot")));
                s.offlineSince = lastActive;
                seats.add(s);
                // Only computers were left: the first person back runs the room.
                if (s.bot == null && seats.get(host).bot != null) host = seats.size() - 1;
            }
            case "bot" -> byToken((String) e.get("token")).bot = Level.of(e.get("level"));
            case "leave" -> {
                Seat s = byToken((String) e.get("token"));
                int idx = seats.indexOf(s);
                seats.remove(s);
                if (host == idx) host = firstPerson();
                else if (host > idx) host--;
            }
            case "kick" -> {
                Seat s = byToken((String) e.get("token"));
                s.out = true;
                game.retire(seats.indexOf(s));
            }
            case "host" -> host = seats.indexOf(byToken((String) e.get("token")));
            case "rename" -> byToken((String) e.get("token")).name = (String) e.get("name");
            case "settings" -> settings = Settings.fromJson((Map<String, Object>) e.get("settings"));
            case "start" -> {
                game = new Game(settings, seats.size(), ((Number) e.get("seed")).longValue());
                clocks.clear();
                for (Seat s : seats) s.brain = null;
            }
            case "restart" -> {
                game = null;
                clocks.clear();
                // Players taken out of the last game are not part of the next one.
                Seat h = seats.get(host);
                seats.removeIf(s -> s.out);
                host = Math.max(0, seats.indexOf(h));
            }
            case "act" -> game.act(((Number) e.get("seat")).intValue(), (Map<String, Object>) e.get("a"));
            case "chat" -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", ++chatSeq);
                for (String k : List.of("seat", "text", "say", "about", "dead")) if (e.get(k) != null) m.put(k, e.get(k));
                chat.add(m);
                if (chat.size() > 80) chat.remove(0);
            }
            default -> throw new IllegalStateException("Unknown event " + e.get("e"));
        }
    }

    /** The first seat a person has, or 0 when there is none. */
    private int firstPerson() {
        for (int i = 0; i < seats.size(); i++) if (seats.get(i).bot == null) return i;
        return 0;
    }

    private Seat byToken(String token) {
        for (Seat s : seats) if (s.token.equals(token)) return s;
        throw new IllegalStateException("Unknown seat");
    }

    // ---------------------------------------------------------------- connections

    synchronized void join(Connection conn, String name, String token) {
        lastActive = time.getAsLong();
        Seat seat = token == null ? null : seats.stream().filter(s -> s.token.equals(token) && s.bot == null).findFirst().orElse(null);
        if (seat != null && seat.out) { error(conn, "kicked"); return; }
        if (seat == null) {
            if (game != null) { error(conn, "game_started"); return; }
            if (seats.size() >= MAX_SEATS) { error(conn, "room_full"); return; }
            String newToken = newToken();
            commit(event("join", "name", cleanName(name, seats.size()), "token", newToken));
            seat = byToken(newToken);
        } else if (seat.conn != null && seat.conn != conn) {
            // The same seat opened somewhere else (another tab or device): tell the old page, so it
            // stops reconnecting and taking the seat back.
            seat.conn.send("{\"t\":\"replaced\"}");
            seat.conn.close();
        }
        seat.conn = conn;
        conn.send(Json.write(Map.of("t", "joined", "code", code, "token", seat.token)));
        wake(lastActive);
        broadcast();
    }

    public synchronized void leave(Connection conn) {
        Seat s = seatOf(conn);
        if (s == null) return;
        s.conn = null;
        s.offlineSince = time.getAsLong();
        if (game == null) commit(event("leave", "token", s.token));
        broadcast();
    }

    public synchronized void disconnect(Connection conn) {
        Seat s = seatOf(conn);
        if (s != null) {
            s.conn = null;
            s.offlineSince = time.getAsLong();
            broadcast();
        }
    }

    @SuppressWarnings("unchecked")
    public synchronized void handle(Connection conn, Map<String, Object> msg) {
        lastActive = time.getAsLong();
        Seat s = seatOf(conn);
        if (s == null) { error(conn, "not_joined"); return; }
        int idx = seats.indexOf(s);
        boolean isHost = idx == host;
        switch (String.valueOf(msg.get("t"))) {
            case "settings" -> {
                if (!isHost || game != null) { error(conn, "host_only"); return; }
                Settings next = Settings.fromJson((Map<String, Object>) msg.get("settings"));
                commit(event("settings", "settings", next.toJson()));
            }
            case "rename" -> {
                if (game == null) commit(event("rename", "token", s.token, "name", cleanName(String.valueOf(msg.get("name")), idx)));
            }
            case "addBot" -> {
                if (!isHost || game != null) { error(conn, "host_only"); return; }
                if (seats.size() >= MAX_SEATS) { error(conn, "room_full"); return; }
                Level level = Level.of(msg.get("level"));
                commit(event("join", "name", botName(), "token", newToken(), "bot", (level == null ? Level.NORMAL : level).id));
            }
            case "botLevel" -> {
                if (!isHost || game != null) { error(conn, "host_only"); return; }
                int target = seatNo(msg.get("seat"));
                Level level = Level.of(msg.get("level"));
                if (target < 0 || seats.get(target).bot == null || level == null) { error(conn, "bad_param"); return; }
                if (seats.get(target).bot == level) return;
                commit(event("bot", "token", seats.get(target).token, "level", level.id));
            }
            case "start" -> {
                if (!isHost || game != null) { error(conn, "host_only"); return; }
                if (seats.size() < MIN_SEATS) { error(conn, "need_players"); return; }
                shownAt = lastActive;
                commit(event("start", "seed", RNG.nextLong()));
                wind(lastActive);
            }
            case "restart" -> {
                if (!isHost || game == null || playing()) { error(conn, "host_only"); return; }
                commit(event("restart"));
            }
            case "act" -> {
                if (game == null) { error(conn, "not_started"); return; }
                if (!(msg.get("a") instanceof Map<?, ?> a)) { error(conn, "bad_param"); return; }
                try {
                    commit(event("act", "seat", idx, "a", a));
                } catch (GameException e) {
                    error(conn, e.getMessage());
                    return;
                } catch (ClassCastException | NullPointerException | IndexOutOfBoundsException e) {
                    error(conn, "bad_param");
                    return;
                }
                wind(lastActive);
            }
            case "chat" -> {
                Map<String, Object> e = chatEvent(idx, msg);
                if (e == null) { error(conn, "bad_param"); return; }
                say(e);
            }
            case "kick" -> {
                if (!isHost) { error(conn, "host_only"); return; }
                int target = seatNo(msg.get("seat"));
                if (target < 0 || target == idx || seats.get(target).out) { error(conn, "bad_param"); return; }
                kick(seats.get(target));
            }
            case "leave" -> { leave(conn); return; }
            default -> { return; }
        }
        broadcast();
    }

    /** A seat number from a message, or -1. */
    private int seatNo(Object o) {
        return o instanceof Number n && n.intValue() >= 0 && n.intValue() < seats.size() ? n.intValue() : -1;
    }

    /**
     * The host takes a player off the table. In the lobby the seat simply goes; in a game the seat
     * stays (its scroll and cards are part of the round) and the server plays it from then on.
     * Either way the player's page is told, and their token no longer gets them back in.
     */
    private void kick(Seat target) {
        Connection c = target.conn;
        target.conn = null;
        target.offlineSince = lastActive;
        if (game == null) commit(event("leave", "token", target.token));
        else {
            commit(event("kick", "token", target.token));
            wind(lastActive);
        }
        if (c != null) c.send("{\"t\":\"kicked\"}");
    }

    // ---------------------------------------------------------------- talk

    /** Checks what somebody wants to say; null when it is empty or not one of the lines. Accepts `about` and, as an alias, `seat`. */
    private Map<String, Object> chatEvent(int seat, Map<String, Object> msg) {
        Map<String, Object> e = event("chat", "seat", seat);
        if (msg.get("say") instanceof String id) {
            if (!Phrases.known(id)) return null;
            e.put("say", id);
            if (Phrases.about(id)) {
                int about = seatNo(msg.containsKey("about") ? msg.get("about") : msg.get("seat"));
                if (about < 0 || about == seat) return null;
                e.put("about", about);
            }
        } else {
            if (!(msg.get("text") instanceof String t)) return null;
            String text = t.replaceAll("\\p{Cntrl}", " ").strip();
            if (text.isEmpty()) return null;
            e.put("text", text.length() > 240 ? text.substring(0, 240) : text);
        }
        if (playing() && !alive(seat)) e.put("dead", true);
        return e;
    }

    @SuppressWarnings("unchecked")
    private boolean alive(int seat) {
        List<Map<String, Object>> ps = (List<Map<String, Object>>) GameView.view(game, seat).get("players");
        return Boolean.TRUE.equals(ps.get(seat).get("alive"));
    }

    private void say(Map<String, Object> e) {
        commit(e);
        if (e.get("say") == null) return;
        for (Seat s : seats) if (s.brain != null) s.brain.hear((Integer) e.get("seat"), (String) e.get("say"), (Integer) e.get("about"));
    }

    // ---------------------------------------------------------------- the clock

    /** After a move: adds the time its scenes take on the table and starts the clocks of new choices. */
    private void wind(long now) {
        if (game == null) return;
        shownAt = Math.max(shownAt, now) + game.beat();
        game.clearBeat();
        clocks.keySet().removeIf(t -> game.pending.stream().noneMatch(p -> p == t));
        for (Game.Task t : game.pending) if (!clocks.containsKey(t)) clocks.put(t, clock(t, shownAt));
    }

    private Clock clock(Game.Task t, long start) {
        Clock c = new Clock();
        c.start = start;
        c.silent = t.type.equals("play") && playable(t.player).isEmpty();
        if (t.type.equals("ready")) {
            c.answer = start;
            c.end = start + DAWN_MS;
        } else {
            c.answer = c.silent ? start + SILENT_MS + autoRng.nextInt((int) SILENT_MORE_MS)
                    : start + BOT_MS + autoRng.nextInt((int) BOT_MORE_MS) + (t.type.equals("kill") || t.type.equals("target") ? BOT_KILL_MS : 0);
            c.end = game.s.timer > 0 ? start + game.s.timer * 1000L : Long.MAX_VALUE;
        }
        return c;
    }

    /** What a seat could play in this watch: its own task lists it. */
    private List<?> playable(int seat) {
        return GameView.view(game, seat).get("task") instanceof Map<?, ?> task && task.get("cards") instanceof List<?> l ? l : List.of();
    }

    /** Somebody is back at an empty table: every choice gets its full time again. */
    private void wake(long now) {
        if (!asleep || deserted()) return;
        asleep = false;
        clocks.clear();
        shownAt = Math.max(shownAt, now);
        wind(now);
    }

    /** Whether nobody is left to watch: no person online who is still in the game. */
    private boolean deserted() { return seats.stream().noneMatch(s -> s.online() && !s.out); }

    /**
     * Called a few times a second: hands the room on when the host is gone, answers for computers, seats with
     * nothing to choose, people who are away or out, and those whose time is up. Every answer is logged like
     * any other action, so a restart replays it without thinking again.
     */
    synchronized void tick(long now) {
        boolean changed = moveHost(now);
        if (playing()) {
            // Wait rather than play a table of empty seats.
            if (deserted()) asleep = true;
            else {
                wake(now);
                // Every answer that is due in this moment, then one picture of it all.
                for (Game.Task t : List.copyOf(game.pending)) changed |= answer(t, now);
                changed |= chatter(now);
            }
        }
        if (changed) broadcast();
    }

    /** Answers one pending choice if it is due and nobody else will. */
    private boolean answer(Game.Task t, long now) {
        // An earlier answer of this tick may have moved the game on.
        if (!playing() || game.pending.stream().noneMatch(p -> p == t)) return false;
        Clock c = clocks.get(t);
        if (c == null || now < c.start) return false;
        Seat s = seats.get(t.player);
        boolean ready = t.type.equals("ready"), late = now >= c.end;
        if (s.bot != null && !s.out) {
            if (now < c.answer && !late) return false;
            botMove(t, s, now);
            return true;
        }
        boolean away = !s.online() && now - s.offlineSince > AWAY_GRACE_MS;
        boolean due = late || c.silent && now >= c.answer || s.out && now >= c.answer || away || ready && !s.online();
        if (!due) return false;
        autoAct(t, now);
        return true;
    }

    /**
     * Lets a computer player move. It is given only what a person in its seat would be sent. Should its
     * move be refused, the seat makes the plainest legal move instead.
     */
    private void botMove(Game.Task t, Seat s, long now) {
        try {
            commit(event("act", "seat", t.player, "a", brain(s).decide(GameView.view(game, t.player), now)));
            wind(now);
        } catch (RuntimeException e) {
            refusals++;
            log.warn("Computer player's move refused in room {} ({}, {}): {}", code, game.phase, t.type, e.toString());
            autoAct(t, now);
        }
    }

    /** How often a computer's own move was refused; for tests in this package. */
    int refusals;

    private Brain brain(Seat s) {
        if (s.brain == null) {
            s.brain = new Brain(s.bot, autoRng.nextLong());
            // What was said before a restart, as far as it is still remembered.
            for (Map<String, Object> m : chat) if (m.get("say") != null) s.brain.hear((Integer) m.get("seat"), (String) m.get("say"), (Integer) m.get("about"));
        }
        return s.brain;
    }

    private void autoAct(Game.Task t, long now) {
        try {
            commit(event("act", "seat", t.player, "a", game.autoAction(t, autoRng), "auto", true));
        } catch (RuntimeException e) {
            log.warn("Automatic move failed in room {} ({}, {}): {}", code, game.phase, t.type, e.toString());
        }
        wind(now);
    }

    /** Now and then a computer player says something, one at a time and never over a scene. */
    private boolean chatter(long now) {
        if (now < nextTalk || now < shownAt) return false;
        nextTalk = now + 2500 + autoRng.nextInt(5000);
        List<Integer> bots = new ArrayList<>();
        for (int i = 0; i < seats.size(); i++) if (seats.get(i).bot != null && !seats.get(i).out) bots.add(i);
        if (bots.isEmpty()) return false;
        int i = bots.get(autoRng.nextInt(bots.size()));
        Map<String, Object> line = brain(seats.get(i)).talk(GameView.view(game, i));
        Map<String, Object> e = line == null ? null : chatEvent(i, line);
        if (e == null) return false;
        say(e);
        return true;
    }

    /** When the host has been away for a while (or was taken out), the first player still here becomes host. */
    private boolean moveHost(long now) {
        if (seats.isEmpty()) return false;
        Seat h = seats.get(host);
        if (!h.out && h.bot == null && (h.online() || now - h.offlineSince < HOST_GRACE_MS)) return false;
        for (Seat s : seats) {
            if (s != h && s.online() && !s.out) {
                commit(event("host", "token", s.token));
                return true;
            }
        }
        return false;
    }

    // ---------------------------------------------------------------- what each page is sent

    private void broadcast() {
        long now = time.getAsLong();
        for (int i = 0; i < seats.size(); i++) {
            Seat s = seats.get(i);
            if (s.online()) s.conn.send(Json.write(state(i, now)));
        }
    }

    private Map<String, Object> state(int seat, long now) {
        List<Object> list = new ArrayList<>();
        for (Seat s : seats) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", s.name);
            m.put("online", s.bot != null || s.online());
            m.put("out", s.out);
            if (s.bot != null) m.put("bot", s.bot.id);
            list.add(m);
        }
        Map<String, Object> room = new LinkedHashMap<>();
        room.put("code", code);
        room.put("host", host);
        room.put("seats", list);
        room.put("settings", settings.toJson());
        room.put("started", game != null);
        room.put("left", left(seat, now));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("t", "state");
        m.put("you", seat);
        m.put("room", room);
        m.put("chat", chat);
        m.put("game", game == null ? null : GameView.view(game, seat));
        return m;
    }

    /**
     * Time left for this seat's own choice, or else for the choice the table waits for. All choices of a
     * watch start together, so this tells nobody who is still thinking.
     */
    private Long left(int seat, long now) {
        if (!playing()) return null;
        long end = -1;
        for (Game.Task t : game.pending) {
            Clock c = clocks.get(t);
            if (c == null) continue;
            if (t.player == seat) { end = c.end; break; }
            end = Math.max(end, c.end);
        }
        return end < 0 || end == Long.MAX_VALUE ? null : Math.max(0, end - now);
    }

    private Seat seatOf(Connection conn) {
        for (Seat s : seats) if (s.conn == conn) return s;
        return null;
    }

    static void error(Connection conn, String code) {
        conn.send(Json.write(Map.of("t", "error", "code", code)));
    }

    private String botName() {
        return BOT_NAMES.stream().filter(n -> seats.stream().noneMatch(s -> s.name.equalsIgnoreCase(n))).findFirst().orElse(BOT_NAMES.get(0));
    }

    private static String cleanName(String name, int idx) {
        String n = name == null ? "" : name.replaceAll("[\\p{Cntrl}<>]", "").strip();
        if (n.length() > 20) n = n.substring(0, 20).strip();
        return n.isEmpty() || n.equals("null") ? "Player " + (idx + 1) : n;
    }

    private static String newToken() {
        byte[] b = new byte[18];
        RNG.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }
}
