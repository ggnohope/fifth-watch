package com.fifthwatch.game;

/** An action the rules refuse. The message is a short code the page translates; the game is unchanged. */
public final class GameException extends RuntimeException {
    public GameException(String code) { super(code); }
}
