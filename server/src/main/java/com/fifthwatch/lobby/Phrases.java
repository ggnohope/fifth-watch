package com.fifthwatch.lobby;

import java.util.Map;
import java.util.Set;

/**
 * The ready-made lines of the table talk, sent as {t:'chat', say:<id>, about?:<seat>}. The page has the words;
 * {p} is the player the line is about.
 * <pre>
 * id          about  English                                  Tiếng Việt
 * iAmMoth     -      I am House Moth.                         Tôi thuộc nhà Moth.
 * iAmViper    -      I am House Viper.                        Tôi thuộc nhà Viper.
 * iAmStray    -      I am the Stray.                          Tôi là Stray.
 * isMoth      yes    {p} is House Moth.                       {p} thuộc nhà Moth.
 * isViper     yes    {p} is House Viper.                      {p} thuộc nhà Viper.
 * iKnowThem   yes    I have seen {p}'s scroll.                Tôi đã xem lá nhà của {p}.
 * trust       yes    I trust {p}.                             Tôi tin {p}.
 * suspect     yes    I don't trust {p}.                       {p} đáng ngờ lắm.
 * killThem    yes    Take out {p}!                            Hạ {p} đi!
 * spareThem   yes    Leave {p} alone.                         Đừng động vào {p}.
 * spareMe     -      Don't strike me, I'm on your side.       Đừng giết tôi, tôi cùng phe bạn.
 * whoKnows    -      Has anyone seen a scroll?                Có ai xem được lá nhà nào chưa?
 * quiet       yes    You are very quiet, {p}.                 Sao {p} im lặng thế?
 * revenge     yes    You will pay for that, {p}.              {p} sẽ phải trả giá.
 * hurry       -      The night is short. Hurry!               Đêm ngắn lắm, nhanh lên!
 * wellPlayed  -      Well played.                             Chơi hay lắm.
 * </pre>
 */
public final class Phrases {
    /** Every line by id, and whether it is about another player. */
    private static final Map<String, Boolean> ABOUT = Map.ofEntries(
            Map.entry("iAmMoth", false), Map.entry("iAmViper", false), Map.entry("iAmStray", false),
            Map.entry("isMoth", true), Map.entry("isViper", true), Map.entry("iKnowThem", true),
            Map.entry("trust", true), Map.entry("suspect", true), Map.entry("killThem", true), Map.entry("spareThem", true),
            Map.entry("spareMe", false), Map.entry("whoKnows", false), Map.entry("quiet", true), Map.entry("revenge", true),
            Map.entry("hurry", false), Map.entry("wellPlayed", false));

    private Phrases() {}

    public static Set<String> ids() { return ABOUT.keySet(); }

    public static boolean known(String id) { return ABOUT.containsKey(id); }

    /** Whether the line names another player. */
    public static boolean about(String id) { return ABOUT.getOrDefault(id, false); }
}
