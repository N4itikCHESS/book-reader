package com.books.reader.engine

import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Constraints
import com.books.reader.data.ParsedBook

data class PageSlice(
    val chapterIndex: Int,
    val chapterTitle: String,
    val pageInChapter: Int,
    val totalPagesInChapter: Int,
    val globalPageIndex: Int,
    val startOffset: Int,
    val endOffset: Int,
    val text: AnnotatedString
)

/**
 * Dynamic viewport-aware pagination engine backed by Compose [TextMeasurer].
 * Tracks exact (chapterIndex, characterOffset) so changing font size, line height,
 * or margins keeps the reader anchored to the exact same sentence.
 */
object Paginator {

    fun paginateBook(
        book: ParsedBook,
        textMeasurer: TextMeasurer,
        textStyle: TextStyle,
        viewportWidthPx: Int,
        viewportHeightPx: Int
    ): List<PageSlice> {
        if (viewportWidthPx <= 0 || viewportHeightPx <= 0) return emptyList()
        val constraints = Constraints(maxWidth = viewportWidthPx, maxHeight = viewportHeightPx)
        val allPages = mutableListOf<PageSlice>()

        book.chapters.forEach { chapter ->
            val chapterPages = mutableListOf<PageSlice>()
            val source = chapter.content
            var cursor = 0

            while (cursor < source.length) {
                val remaining = source.subSequence(cursor, source.length)
                val layout = textMeasurer.measure(
                    text = remaining,
                    style = textStyle,
                    constraints = constraints,
                    softWrap = true
                )

                val lastVisibleLine = (0 until layout.lineCount)
                    .lastOrNull { line -> layout.getLineBottom(line) <= viewportHeightPx }
                    ?: 0
                var sliceEndLocal = layout.getLineEnd(lastVisibleLine, visibleEnd = true)
                    .coerceAtLeast(1)

                // Back off slightly to a clean word boundary if splitting mid-word
                if (cursor + sliceEndLocal < source.length) {
                    val lastSpace = remaining.subSequence(0, sliceEndLocal).lastIndexOf(' ')
                    val lastNewline = remaining.subSequence(0, sliceEndLocal).lastIndexOf('\n')
                    val safeBreak = maxOf(lastSpace, lastNewline)
                    if (safeBreak > sliceEndLocal / 2) {
                        sliceEndLocal = safeBreak + 1
                    }
                }

                val sliceEnd = (cursor + sliceEndLocal).coerceAtMost(source.length)
                val sliceText = source.subSequence(cursor, sliceEnd)

                chapterPages += PageSlice(
                    chapterIndex = chapter.index,
                    chapterTitle = chapter.title,
                    pageInChapter = chapterPages.size,
                    totalPagesInChapter = 0,
                    globalPageIndex = 0,
                    startOffset = cursor,
                    endOffset = sliceEnd,
                    text = sliceText
                )

                cursor = sliceEnd
                while (cursor < source.length && source[cursor].isWhitespace() && source[cursor] != '\n') {
                    cursor++
                }
            }

            if (chapterPages.isEmpty()) {
                chapterPages += PageSlice(chapter.index, chapter.title, 0, 1, 0, 0, 0, AnnotatedString(""))
            }

            val total = chapterPages.size
            chapterPages.forEachIndexed { idx, slice ->
                allPages += slice.copy(
                    pageInChapter = idx,
                    totalPagesInChapter = total,
                    globalPageIndex = allPages.size
                )
            }
        }

        return allPages
    }

    /** Resolves exact global page index containing `(chapterIndex, characterOffset)`. */
    fun findPageIndex(pages: List<PageSlice>, chapterIndex: Int, characterOffset: Int): Int {
        if (pages.isEmpty()) return 0
        var lastInChapter = 0
        for (i in pages.indices) {
            val page = pages[i]
            if (page.chapterIndex == chapterIndex) {
                lastInChapter = i
                if (characterOffset in page.startOffset until page.endOffset) {
                    return i
                }
            }
        }
        return lastInChapter
    }

    /** Computes global reading progress percentage [0..100]. */
    fun calculateProgressPercent(
        book: ParsedBook,
        chapterIndex: Int,
        characterOffset: Int
    ): Int {
        val totalChars = book.totalCharacters.coerceAtLeast(1L)
        var consumed = 0L
        for (ch in book.chapters) {
            if (ch.index < chapterIndex) {
                consumed += ch.content.length.toLong().coerceAtLeast(1L)
            } else if (ch.index == chapterIndex) {
                consumed += characterOffset.coerceIn(0, ch.content.length).toLong()
                break
            }
        }
        return ((consumed.toDouble() / totalChars.toDouble()) * 100.0).toInt().coerceIn(0, 100)
    }
}
