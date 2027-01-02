package com.lockin.dto;

/**
 * The user's rank. Ranks come from XP, XP from check-ins and trophies, and a rank is never taken back.
 * rank is the ladder position from 0 (Novice); nextRank is null at the top.
 */
public record RankDto(
        int xp,
        int rank,
        String rankName,
        Integer nextRank,
        String nextRankName,
        Integer nextRankXp,   // XP where the next rank starts
        int rankStartXp,      // XP where this rank started
        int todayXp,
        int seenRank          // highest rank whose rank-up show has been seen
) {}
