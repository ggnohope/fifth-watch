package com.fifthwatch.game;

import java.util.*;

/** One seat as the server knows it, secrets included. */
final class Player {
    /** A card lying open on the board. acted: it has done its work, or never will. */
    static final class Played {
        final Card card;
        boolean acted;

        Played(Card card, boolean acted) {
            this.card = card;
            this.acted = acted;
        }
    }

    /** Something this player learned this round; house or card may be null. */
    record Known(int seat, House house, Card card, Card by, int watch) {}

    final int seat;
    /** Played by the server from now on: the person was taken off the table. */
    boolean retired;
    final List<Pebble> pebbles = new ArrayList<>();

    // This round.
    House house;
    boolean alive;
    /** The scroll lies open for all. */
    boolean open;
    /** The scroll was swapped by somebody else: its owner may not look at the new one. */
    boolean masked;
    final List<Card> hand = new ArrayList<>();
    final List<Played> played = new ArrayList<>();
    final List<Known> known = new ArrayList<>();

    Player(int seat) { this.seat = seat; }

    void newRound(House h) {
        house = h;
        alive = true;
        open = masked = false;
        hand.clear();
        played.clear();
        known.clear();
    }

    int total() { return pebbles.stream().mapToInt(Pebble::value).sum(); }

    /** The cards that could still answer a killer. */
    List<Card> answers() { return hand.stream().filter(Card::answers).toList(); }

    List<Card> cardsOf(int watch) { return hand.stream().filter(c -> c.watch() == watch).toList(); }
}
