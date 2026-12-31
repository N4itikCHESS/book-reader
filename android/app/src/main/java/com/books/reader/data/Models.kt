package com.books.reader.data

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import kotlinx.serialization.Serializable

@Serializable
enum class ReaderThemeMode(
    val displayName: String,
    val backgroundHex: Long,
    val surfaceHex: Long,
    val inkHex: Long,
    val mutedHex: Long,
    val backsideHex: Long,
    val isDark: Boolean
) {
    ORIGINAL("Original", 0xFFFCFCFA, 0xFFF2F0EA, 0xFF1B1B1E, 0xFF6D6D73, 0xFFF4F1EA, false),
    QUIET("Quiet", 0xFFF4ECDC, 0xFFE9DFCA, 0xFF382B1D, 0xFF7B6750, 0xFFEBE1CE, false),
    CALM("Calm", 0xFFDFE3E8, 0xFFD2D8DF, 0xFF222831, 0xFF596370, 0xFFD4D9E0, false),
    MIDNIGHT("Midnight", 0xFF0E0E10, 0xFF1A1A1E, 0xFFE6E4DF, 0xFF8E8E96, 0xFF17171A, true);

    val background: Color get() = Color(backgroundHex)
    val surface: Color get() = Color(surfaceHex)
    val ink: Color get() = Color(inkHex)
    val muted: Color get() = Color(mutedHex)
    val backside: Color get() = Color(backsideHex)
}

@Serializable
enum class ReaderFontFamily(val displayName: String) {
    CLASSIC_SERIF("Classic"),
    BOOK_SERIF("Book"),
    CLEAN_SANS("Sans")
}

@Serializable
enum class PageTurnMode(val displayName: String) {
    CURL("Curl"),
    SLIDE("Slide")
}

@Serializable
data class ReaderSettings(
    val theme: ReaderThemeMode = ReaderThemeMode.ORIGINAL,
    val fontFamily: ReaderFontFamily = ReaderFontFamily.BOOK_SERIF,
    val fontSizeSp: Float = 19f,
    val lineSpacingMultiplier: Float = 1.62f,
    val pageTurnMode: PageTurnMode = PageTurnMode.CURL
)

@Serializable
data class ReadingPosition(
    val chapterIndex: Int = 0,
    val characterOffset: Int = 0,
    val updatedAtEpochMs: Long = 0L
)

@Serializable
data class BookmarkEntry(
    val id: String,
    val chapterIndex: Int,
    val characterOffset: Int,
    val chapterTitle: String,
    val snippet: String,
    val createdAtEpochMs: Long
)

@Serializable
data class TocEntry(
    val title: String,
    val chapterIndex: Int,
    val href: String = ""
)

@Serializable
data class BookRecord(
    val id: String,
    val title: String,
    val author: String,
    val description: String = "",
    val language: String = "en",
    val publisher: String = "",
    val year: String = "",
    val epubRelativePath: String,
    val coverRelativePath: String? = null,
    val ambientColorArgb: Long = 0xFF8C96A0,
    val chapterCount: Int = 0,
    val totalCharacters: Long = 0L,
    val position: ReadingPosition = ReadingPosition(),
    val bookmarks: List<BookmarkEntry> = emptyList(),
    val addedAtEpochMs: Long = System.currentTimeMillis()
)

data class ParsedChapter(
    val index: Int,
    val id: String,
    val title: String,
    val href: String,
    val content: AnnotatedString
)

data class ParsedBook(
    val title: String,
    val author: String,
    val description: String,
    val language: String,
    val publisher: String,
    val year: String,
    val coverBytes: ByteArray?,
    val chapters: List<ParsedChapter>,
    val toc: List<TocEntry>
) {
    val totalCharacters: Long
        get() = chapters.sumOf { it.content.length.toLong().coerceAtLeast(1L) }
}
