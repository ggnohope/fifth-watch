package com.fifthwatch.game;

import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** What every single card does, and what the table sees of it. */
class CardsTest {
    private static Rig four() { return new Rig("moth1", "viper1", "moth2", "viper2"); }

    private static Map<String, Object> house(String text) { return Rig.house(text).toJson(); }

    // ---------------------------------------------------------------- looking

    @Test
    void lookoutSeesAHouse() {
        Rig r = four().hand(0, "lookout3").watch(0).play("lookout3").target(0, 1);
        assertEquals(List.of(Rig.house("viper1").toJson(1)), r.seen(0, "peeked").get("houses"));
        assertEquals(List.of(1), r.seen(2, "peeked").get("targets"));
        assertFalse(r.seen(2, "peeked").containsKey("houses"));
        assertFalse(r.seen(1, "peeked").containsKey("houses"));
        assertEquals(Map.of("seat", 1, "house", house("viper1"), "by", "lookout3", "watch", 0), r.known(0).get(0));
        assertTrue(r.known(1).isEmpty());
        assertEquals(1, r.g.watch);
    }

    @Test
    void lookoutCannotPickHimselfOrTheDead() {
        Rig r = four().hand(0, "lookout3");
        r.p(2).alive = false;
        r.watch(0).play("lookout3");
        assertEquals(List.of(1, 3), r.g.taskOf(0).toJson().get("from"));
        r.refused("bad_target", 0, "target", "seats", List.of(0));
        r.refused("bad_target", 0, "target", "seats", List.of(2));
        r.refused("bad_target", 0, "target", "seats", List.of());
        r.refused("bad_target", 0, "target", "seats", List.of(1, 3));
        r.refused("bad_target", 0, "target", "seats", List.of(1.5));
        r.refused("not_your_task", 1, "target", "seats", List.of(3));
        r.target(0, 3);
    }

    @Test
    void divinerSeesAHouseAndAnUnplayedCard() {
        Rig r = four().hand(0, "diviner1").hand(1, "shade4").watch(1).play("diviner1").target(0, 1);
        assertEquals("shade4", r.seen(0, "peeked").get("card"));
        assertFalse(r.seen(1, "peeked").containsKey("card"));
        assertEquals("shade4", r.known(0).get(0).get("card"));
        assertEquals(house("viper1"), r.known(0).get(0).get("house"));
    }

    @Test
    void divinerSeesNoCardWhereNoneIsLeft() {
        Rig r = four().hand(0, "diviner1").hand(1, "diviner2").watch(1).play("diviner1", "diviner2").target(0, 1);
        assertFalse(r.seen(0, "peeked").containsKey("card"));
        assertFalse(r.known(0).get(0).containsKey("card"));
        assertEquals("target", r.task(1));
    }

    // ---------------------------------------------------------------- Maskers

    @Test
    void shapeshifterSwapsTwoOthers() {
        Rig r = four().hand(0, "masker1").watch(2).play("masker1");
        assertEquals(2, r.g.taskOf(0).toJson().get("count"));
        assertEquals(List.of(0, 1, 2, 3), r.g.taskOf(0).toJson().get("from"));
        r.refused("bad_target", 0, "target", "seats", List.of(1));
        r.refused("bad_target", 0, "target", "seats", List.of(1, 1));
        r.target(0, 1, 2);
        assertEquals(Rig.house("moth2"), r.p(1).house);
        assertEquals(Rig.house("viper1"), r.p(2).house);
        for (int seat : new int[] {1, 2}) {
            assertNull(r.me(seat).get("house"));
            assertEquals(true, r.me(seat).get("masked"));
        }
        assertEquals(house("moth1"), r.me(0).get("house"));
        // He saw them where they were, and knows where they are.
        assertEquals(List.of(Rig.house("viper1").toJson(1), Rig.house("moth2").toJson(2)), r.seen(0, "peeked").get("houses"));
        assertEquals(List.of(house("moth2"), house("viper1")), r.known(0).stream().map(k -> k.get("house")).toList());
        assertEquals(List.of(1, 2), r.seen(3, "swapped").get("targets"));
        assertFalse(r.seen(1, "peeked").containsKey("houses"));
        // Dawn shows everybody what they have become.
        r.sleep();
        assertEquals(house("moth2"), r.me(1).get("house"));
        assertEquals(false, r.me(1).get("masked"));
    }

    @Test
    void shapeshifterMaySwapHimself() {
        Rig r = four().hand(0, "masker1").watch(2).play("masker1").target(0, 0, 3);
        assertEquals(house("viper2"), r.me(0).get("house"));
        assertEquals(false, r.me(0).get("masked"));
        assertNull(r.me(3).get("house"));
        assertEquals(List.of(3), r.known(0).stream().map(k -> k.get("seat")).toList());
        assertEquals(house("moth1"), r.known(0).get(0).get("house"));
    }

    @Test
    void shapeshifterLeavesOpenScrollsAlone() {
        Rig r = four().hand(0, "masker1");
        r.p(1).open = r.p(2).open = true;
        r.watch(2).play("masker1");
        assertEquals(List.of(0, 3), r.g.taskOf(0).toJson().get("from"));
        r = four().hand(0, "masker1");
        r.p(1).open = r.p(2).open = r.p(3).open = true;
        r.watch(2).play("masker1");
        assertEquals("masker1", r.seen(1, "lost").get("card"));
        assertEquals(3, r.g.watch);
    }

    @Test
    void whatWasSeenBeforeASwapStaysWhatWasSeen() {
        Rig r = four().hand(1, "lookout1").hand(0, "masker1").watch(0).play("lookout1").target(1, 2);
        r.play().play("masker1").target(0, 2, 3);
        assertEquals(house("moth2"), r.known(1).get(0).get("house"), "the Lookout is not told that his news is old");
        assertEquals(Rig.house("viper2"), r.p(2).house);
    }

    @Test
    void gravediggerKeepsACardForLater() {
        Rig r = four().hand(0, "masker2").discards("shade2", "mirror").watch(2).play("masker2");
        assertEquals(Set.of("shade2", "mirror"), new HashSet<>((List<?>) r.g.taskOf(0).toJson().get("cards")));
        assertEquals(List.of("shade2"), r.g.taskOf(0).toJson().get("now"));
        r.refused("bad_choice", 0, "dig", "card", "mirror", "now", true);
        r.refused("bad_card", 0, "dig", "card", "shade3", "now", false);
        r.act(0, "dig", "card", "shade2", "now", false);
        assertEquals("shade2", r.seen(0, "dug").get("card"));
        assertFalse(r.seen(1, "dug").containsKey("card"));
        assertFalse(r.seen(1, "dug").containsKey("now"));
        assertEquals(List.of(Card.MIRROR), r.g.discards);
        r.play().play("shade2").target(0, 1).act(0, "choose", "yes", true);
        assertFalse(r.p(1).alive);
    }

    @Test
    void gravediggerPlaysACardOfAPassedWatchAtOnce() {
        Rig r = four().hand(0, "masker2").hand(1, "masker3").discards("lookout5", "martyr").watch(2).play("masker2", "masker3");
        r.act(0, "dig", "card", "lookout5", "now", true);
        assertEquals("lookout5", r.seen(1, "dug").get("now"));
        assertEquals("lookout5", ((Map<?, ?>) r.view(1).get("acting")).get("card"));
        assertEquals(List.of(Map.of("seat", 1, "card", "masker3")), r.view(3).get("queue"));
        r.target(0, 3);
        assertEquals(house("viper2"), r.known(0).get(0).get("house"));
        assertEquals("target", r.task(1), "then the Troublemaker's number comes up");
        assertTrue(r.p(0).played.stream().allMatch(c -> c.acted));
    }

    @Test
    void gravediggerPlaysAKillerWhoIsAnswered() {
        Rig r = four().hand(0, "masker2", "masker5").hand(1, "mirror").discards("sleeper6", "lookout1").watch(2).play("masker2", "masker5");
        r.act(0, "dig", "card", "sleeper6", "now", true).target(0, 1);
        assertEquals("answer", r.task(1));
        r.act(1, "answer", "card", "mirror");
        assertFalse(r.p(0).alive);
        assertTrue(r.p(1).alive);
        // His Thief was still waiting for its number.
        assertEquals("masker5", r.seen(2, "lost").get("card"));
        assertEquals(3, r.g.watch);
    }

    @Test
    void gravediggerDigsUpAnotherMasker() {
        Rig r = four().hand(0, "masker2").discards("masker6", "masker1").watch(2).play("masker2");
        r.act(0, "dig", "card", "masker6", "now", true);
        assertEquals(true, r.player(1, 0).get("open"));
        r.target(0, 3);
        assertEquals("judge", r.seen(1, "killed").get("how"));
    }

    @Test
    void troublemakerMayOpenAScroll() {
        Rig r = four().hand(0, "masker3").watch(2).play("masker3").target(0, 1);
        assertEquals(house("viper1"), r.g.taskOf(0).toJson().get("house"));
        assertNull(r.player(2, 1).get("house"));
        r.refused("bad_choice", 0, "choose", "yes", "please");
        r.act(0, "choose", "yes", true);
        assertEquals(house("viper1"), r.player(2, 1).get("house"));
        assertEquals(0, r.seen(2, "opened").get("by"));

        r = four().hand(0, "masker3").watch(2).play("masker3").target(0, 1).act(0, "choose", "yes", false);
        assertNull(r.player(2, 1).get("house"));
        assertNull(r.seen(2, "opened"));
        assertEquals(house("viper1"), r.known(0).get(0).get("house"));
    }

    @Test
    void openingAMaskedScrollShowsItToItsOwnerToo() {
        Rig r = four().hand(0, "masker1").hand(3, "masker3").watch(2).play("masker1", "masker3").target(0, 1, 2);
        r.target(3, 1).act(3, "choose", "yes", true);
        assertEquals(house("moth2"), r.me(1).get("house"));
        assertEquals(false, r.me(1).get("masked"));
        assertNull(r.me(2).get("house"));
    }

    @Test
    void merchantLooksAtAHouseAndTradesForAnyPebble() {
        Rig r = four().hand(0, "masker4").pebbles(0, 2).pebbles(1, 4, 4).watch(2).play("masker4").target(0, 1);
        assertEquals(List.of("house", "pebble"), r.g.taskOf(0).toJson().get("options"));
        r.refused("bad_choice", 0, "choose", "option", "hand");
        r.act(0, "choose", "option", "house");
        assertEquals(house("viper1"), r.seen(0, "looked").get("house"));
        assertFalse(r.seen(1, "looked").containsKey("house"));
        assertEquals(house("viper1"), r.known(0).get(0).get("house"));
        assertEquals("trade", r.task(0));
        r.refused("bad_choice", 0, "trade", "give", r.p(1).pebbles.get(0).id());
        r.act(0, "trade", "give", r.p(0).pebbles.get(0).id());
        assertEquals(4, r.p(0).total());
        assertEquals(6, r.p(1).total());
        assertEquals(4, r.seen(0, "traded").get("got"));
        assertEquals(2, r.seen(1, "traded").get("got"));
        assertEquals(4, r.seen(1, "traded").get("gave"));
        assertEquals(true, r.seen(2, "traded").get("done"));
        assertFalse(r.seen(2, "traded").containsKey("got"));
    }

    @Test
    void merchantTradesForThePebbleHeSaw() {
        for (long seed = 0; seed < 12; seed++) {
            Rig r = new Rig(10, seed, "moth1", "viper1", "moth2", "viper2").hand(0, "masker4").pebbles(0, 3).pebbles(1, 2, 4).watch(2);
            r.play("masker4").target(0, 1).act(0, "choose", "option", "pebble");
            int value = (int) r.seen(0, "looked").get("value");
            assertFalse(r.seen(1, "looked").containsKey("value"));
            assertEquals(value, r.g.taskOf(0).toJson().get("value"));
            assertTrue(r.known(0).isEmpty(), "a pebble is no news about a house");
            r.act(0, "trade", "give", r.p(0).pebbles.get(0).id());
            assertEquals(value, r.p(0).total());
            assertEquals(9 - value, r.p(1).total());
        }
    }

    @Test
    void merchantMayKeepHisPebbles() {
        Rig r = four().hand(0, "masker4").pebbles(0, 2).pebbles(1, 4).watch(2).play("masker4").target(0, 1);
        r.act(0, "choose", "option", "pebble").act(0, "trade", "give", null);
        assertEquals(2, r.p(0).total());
        assertEquals(false, r.seen(2, "traded").get("done"));
    }

    @Test
    void merchantWithoutPebblesOnlyLooks() {
        Rig r = four().hand(0, "masker4").pebbles(1, 4).watch(2).play("masker4").target(0, 1).act(0, "choose", "option", "pebble");
        assertNull(r.seen(0, "traded"));
        assertEquals(3, r.g.watch);
        // And where the other has none, the scroll is all there is.
        r = four().hand(0, "masker4").pebbles(0, 4).watch(2).play("masker4").target(0, 1);
        assertEquals("house", r.seen(0, "looked").get("what"));
        assertEquals(3, r.g.watch);
    }

    @Test
    void thiefTakesFromSomebodyWithMorePebbles() {
        Rig r = four().hand(0, "masker5").pebbles(0, 4).pebbles(1, 2, 2).pebbles(2, 4).watch(2).play("masker5");
        assertEquals(house("moth1"), r.player(3, 0).get("house"));
        assertEquals(List.of(1), r.g.taskOf(0).toJson().get("from"));
        r.target(0, 1);
        assertEquals(6, r.p(0).total());
        assertEquals(1, r.p(1).pebbles.size());
        assertEquals(2, r.seen(0, "stole").get("value"));
        assertEquals(2, r.seen(1, "stole").get("value"));
        assertFalse(r.seen(2, "stole").containsKey("value"));
    }

    @Test
    void thiefMayLeaveItAndMayFindNobodyRicher() {
        Rig r = four().hand(0, "masker5").pebbles(1, 2).watch(2).play("masker5").target(0);
        assertEquals(0, r.p(0).pebbles.size());
        assertEquals(3, r.g.watch);
        r = four().hand(0, "masker5").pebbles(0, 2).pebbles(1, 4).watch(2).play("masker5");
        assertEquals(true, r.player(1, 0).get("open"), "the scroll opens all the same");
        assertEquals("masker5", r.seen(1, "lost").get("card"));
    }

    @Test
    void judgeKillsWithoutAnswer() {
        Rig r = four().hand(0, "masker6").hand(1, "mirror", "martyr").watch(2).play("masker6").target(0, 1);
        assertEquals(house("moth1"), r.player(3, 0).get("house"));
        assertFalse(r.p(1).alive);
        assertEquals(Map.of("seq", r.seen(3, "killed").get("seq"), "e", "killed", "seat", 1, "by", 0, "how", "judge"), r.seen(3, "killed"));
        assertNull(r.player(3, 1).get("house"), "the scroll of the dead stays closed");
    }

    // ---------------------------------------------------------------- killers and answers

    @Test
    void sleepwalkerKillsBlindly() {
        Rig r = four().hand(0, "sleeper1").watch(3).play("sleeper1");
        assertEquals(false, r.g.taskOf(0).toJson().get("optional"));
        r.target(0, 2);
        assertFalse(r.p(2).alive);
        assertEquals("sleeper", r.seen(1, "killed").get("how"));
        assertTrue(r.known(0).isEmpty());
    }

    @Test
    void shadeLooksAndDecides() {
        Rig r = four().hand(0, "shade1").watch(4).play("shade1").target(0, 1);
        assertEquals("kill", r.task(0));
        assertEquals(house("viper1"), r.g.taskOf(0).toJson().get("house"));
        r.act(0, "choose", "yes", false);
        assertTrue(r.p(1).alive);
        assertEquals(1, r.seen(2, "spared").get("target"));
        assertEquals("dawn", r.g.phase);
        assertEquals("shade", four().hand(0, "shade1").watch(4).play("shade1").target(0, 1).act(0, "choose", "yes", true).seen(2, "killed").get("how"));
    }

    @Test
    void mirrorTurnsTheBlade() {
        Rig r = four().hand(0, "shade1", "mirror").hand(1, "mirror").watch(4);
        r.p(0).hand.remove(Card.MIRROR); // there is only one
        r.hand(0, "martyr").play("shade1").target(0, 1).act(0, "choose", "yes", true);
        assertEquals(List.of(0), r.view(2).get("waiting"), "the table sees the attacker waited for, not who holds an answer");
        assertEquals(0, r.g.taskOf(1).toJson().get("by"));
        r.refused("bad_card", 1, "answer", "card", "martyr");
        r.act(1, "answer", "card", "mirror");
        assertTrue(r.p(1).alive);
        assertFalse(r.p(0).alive, "and his own Martyr does not answer a Mirror");
        assertEquals(List.of("answered", "killed", "dawn"), r.since("answered").subList(0, 3));
        assertEquals("mirror", r.seen(2, "killed").get("how"));
        assertEquals(1, r.seen(2, "killed").get("by"));
        assertEquals(List.of(Map.of("card", "mirror", "acted", true)), r.player(2, 1).get("played"));
    }

    @Test
    void martyrDiesForAPebble() {
        Rig r = four().hand(0, "sleeper1").hand(1, "martyr").watch(3).play("sleeper1").target(0, 1).act(1, "answer", "card", "martyr");
        assertFalse(r.p(1).alive);
        assertEquals(1, r.p(1).pebbles.size());
        assertEquals(List.of("answered", "killed", "gained", "watch"), r.since("answered"));
        assertEquals(r.p(1).total(), r.seen(1, "gained").get("value"));
        assertFalse(r.seen(0, "gained").containsKey("value"));
        assertEquals("martyr", r.seen(0, "gained").get("why"));
    }

    @Test
    void anAnswerMayBeWithheldAndOneOfTwoChosen() {
        Rig r = four().hand(0, "sleeper1").hand(1, "martyr", "mirror").watch(3).play("sleeper1").target(0, 1);
        assertEquals(List.of("martyr", "mirror"), r.g.taskOf(1).toJson().get("cards"));
        r.act(1, "answer", "card", null);
        assertFalse(r.p(1).alive);
        assertNull(r.seen(0, "answered"));
        assertEquals(0, r.p(1).pebbles.size());
        assertEquals(2, r.player(0, 1).get("hand"));
    }
}
