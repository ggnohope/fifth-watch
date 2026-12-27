package com.fifthwatch.game;

import java.util.*;

/** An Honor pebble worth 2, 3 or 4. Its id stays with it when it changes hands and says nothing about its value. */
public record Pebble(int id, int value) {
    Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("value", value);
        return m;
    }
}
