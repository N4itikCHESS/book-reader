package com.books.reader.data

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.palette.graphics.Palette
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.util.UUID

/**
 * Persists imported EPUB files, extracted cover art, reading progress,
 * bookmarks, and appearance settings inside app-internal storage.
 */
class LibraryRepository(
    private val context: Context,
    private val parser: EpubParser = EpubParser()
) {
    private val json = Json {
        ignoreUnknownKeys = true
        prettyPrint = true
    }

    private val libraryDir = File(context.filesDir, "books_library").apply { mkdirs() }
    private val indexFile = File(libraryDir, "library_index.json")
    private val settingsFile = File(libraryDir, "reader_settings.json")

    suspend fun loadBooks(): List<BookRecord> = withContext(Dispatchers.IO) {
        if (!indexFile.exists()) return@withContext emptyList()
        runCatching {
            json.decodeFromString<List<BookRecord>>(indexFile.readText())
                .sortedByDescending { it.position.updatedAtEpochMs.coerceAtLeast(it.addedAtEpochMs) }
        }.getOrDefault(emptyList())
    }

    suspend fun saveBooks(books: List<BookRecord>) = withContext(Dispatchers.IO) {
        indexFile.writeText(json.encodeToString(books))
    }

    suspend fun loadSettings(): ReaderSettings = withContext(Dispatchers.IO) {
        if (!settingsFile.exists()) return@withContext ReaderSettings()
        runCatching {
            json.decodeFromString<ReaderSettings>(settingsFile.readText())
        }.getOrDefault(ReaderSettings())
    }

    suspend fun saveSettings(settings: ReaderSettings) = withContext(Dispatchers.IO) {
        settingsFile.writeText(json.encodeToString(settings))
    }

    suspend fun importEpub(uri: Uri): BookRecord = withContext(Dispatchers.IO) {
        val bookId = UUID.randomUUID().toString()
        val bookFolder = File(libraryDir, bookId).apply { mkdirs() }
        val epubFile = File(bookFolder, "source.epub")

        context.contentResolver.openInputStream(uri)?.use { input ->
            epubFile.outputStream().use { output -> input.copyTo(output) }
        } ?: error("Could not read selected EPUB file.")

        val parsed = parser.parse(epubFile)
        var coverRel: String? = null
        var ambientArgb = 0xFF7B8794

        parsed.coverBytes?.let { bytes ->
            val coverFile = File(bookFolder, "cover.jpg")
            coverFile.writeBytes(bytes)
            coverRel = "$bookId/cover.jpg"

            val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            if (bitmap != null) {
                val palette = Palette.from(bitmap).generate()
                ambientArgb = palette.getMutedColor(palette.getDominantColor(0xFF7B8794.toInt())).toLong() and 0xFFFFFFFFL
                bitmap.recycle()
            }
        }

        val record = BookRecord(
            id = bookId,
            title = parsed.title,
            author = parsed.author,
            description = parsed.description,
            language = parsed.language,
            publisher = parsed.publisher,
            year = parsed.year,
            epubRelativePath = "$bookId/source.epub",
            coverRelativePath = coverRel,
            ambientColorArgb = ambientArgb,
            chapterCount = parsed.chapters.size,
            totalCharacters = parsed.totalCharacters
        )

        val current = loadBooks().toMutableList()
        current.add(0, record)
        saveBooks(current)
        record
    }

    suspend fun loadParsedBook(record: BookRecord): ParsedBook = withContext(Dispatchers.IO) {
        val file = File(libraryDir, record.epubRelativePath)
        parser.parse(file)
    }

    suspend fun deleteBook(bookId: String) = withContext(Dispatchers.IO) {
        File(libraryDir, bookId).deleteRecursively()
        val remaining = loadBooks().filterNot { it.id == bookId }
        saveBooks(remaining)
    }

    fun coverFile(record: BookRecord): File? {
        val rel = record.coverRelativePath ?: return null
        return File(libraryDir, rel).takeIf { it.exists() }
    }
}
