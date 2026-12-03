package com.nuvio.tv.ui.screens.player

import androidx.compose.runtime.Immutable

/** A chapter of the playing file, as its container lists it. */
@Immutable
data class PlayerChapter(
    val startMs: Long,
    val title: String?
)

internal object PlayerChapters {

    /** Going back within this much of a chapter's start goes to the chapter before, as in mpv. */
    const val PREVIOUS_RESTART_THRESHOLD_MS = 3_000L

    /**
     * Sorted, one per start time, and only when there are at least two: a lone chapter (often a
     * single "Chapter 1" at 0) has nothing to skip to.
     */
    fun normalize(chapters: List<PlayerChapter>): List<PlayerChapter> {
        val sorted = chapters
            .filter { it.startMs >= 0L }
            .sortedBy { it.startMs }
            .distinctBy { it.startMs }
        return if (sorted.size < 2) emptyList() else sorted
    }

    /** Index of the chapter playing at [positionMs], or -1 before the first one starts. */
    fun indexAt(chapters: List<PlayerChapter>, positionMs: Long): Int =
        chapters.indexOfLast { it.startMs <= positionMs }

    fun nextStartMs(chapters: List<PlayerChapter>, positionMs: Long): Long? =
        chapters.firstOrNull { it.startMs > positionMs }?.startMs

    // Chapter names releases give the end credits, in the languages they usually come in.
    private val CREDITS_TITLE = Regex(
        """(?i)\b(end ?credits?|credits?|ending|outro|end ?roll|staff ?roll|ed|cr[eé]ditos( finales)?|g[eé]n[eé]rique( de fin)?|abspann|titoli di coda|napisy( ko[nń]cowe)?|титры)\b"""
    )

    /**
     * When IntroDB / AniSkip have no credits for this episode, the file's own chapters often do
     * ("Credits", "Ending", "ED"…): the next-episode card then appears when the credits start
     * (promoter, 28-11). Only a chapter in the last 40% counts, so an "ED" chapter name mid-episode
     * or a cold-open chapter can never trigger it.
     */
    fun withChapterCredits(
        intervals: List<com.nuvio.tv.data.repository.SkipInterval>,
        chapters: List<PlayerChapter>,
        durationMs: Long
    ): List<com.nuvio.tv.data.repository.SkipInterval> {
        if (durationMs <= 0L || chapters.size < 2) return intervals
        if (intervals.any { it.type in PlayerNextEpisodeRules.OUTRO_SEGMENT_TYPES }) return intervals
        val index = chapters.indexOfLast { chapter ->
            chapter.startMs >= durationMs * 6 / 10 && chapter.title?.let(CREDITS_TITLE::containsMatchIn) == true
        }
        if (index < 0) return intervals
        val startMs = chapters[index].startMs
        val endMs = (chapters.getOrNull(index + 1)?.startMs ?: durationMs).coerceAtMost(durationMs)
        if (endMs <= startMs) return intervals
        return intervals + com.nuvio.tv.data.repository.SkipInterval(
            startTime = startMs / 1_000.0, endTime = endMs / 1_000.0, type = "outro", provider = "chapters"
        )
    }

    /** The current chapter's start, or the one before when [positionMs] is right after that start. */
    fun previousStartMs(chapters: List<PlayerChapter>, positionMs: Long): Long? {
        val index = indexAt(chapters, positionMs)
        if (index < 0) return null
        val current = chapters[index].startMs
        if (positionMs - current > PREVIOUS_RESTART_THRESHOLD_MS || index == 0) return current
        return chapters[index - 1].startMs
    }
}
