package com.books.reader.ui

import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.books.reader.data.BookRecord
import com.books.reader.data.BookmarkEntry
import com.books.reader.data.LibraryRepository
import com.books.reader.data.ParsedBook
import com.books.reader.data.ReaderSettings
import com.books.reader.data.ReadingPosition
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

data class BooksUiState(
    val books: List<BookRecord> = emptyList(),
    val settings: ReaderSettings = ReaderSettings(),
    val activeBookRecord: BookRecord? = null,
    val activeParsedBook: ParsedBook? = null,
    val isImporting: Boolean = false,
    val errorMessage: String? = null
)

class ReaderViewModel(
    private val repository: LibraryRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow(BooksUiState())
    val uiState: StateFlow<BooksUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            val books = repository.loadBooks()
            val settings = repository.loadSettings()
            _uiState.update { it.copy(books = books, settings = settings) }
        }
    }

    fun importEpub(uri: Uri) {
        viewModelScope.launch {
            _uiState.update { it.copy(isImporting = true, errorMessage = null) }
            runCatching { repository.importEpub(uri) }
                .onSuccess { imported ->
                    val updated = repository.loadBooks()
                    _uiState.update {
                        it.copy(books = updated, isImporting = false, activeBookRecord = imported)
                    }
                    openBook(imported)
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isImporting = false, errorMessage = err.message ?: "Failed to import EPUB")
                    }
                }
        }
    }

    fun openBook(record: BookRecord) {
        viewModelScope.launch {
            runCatching { repository.loadParsedBook(record) }
                .onSuccess { parsed ->
                    _uiState.update {
                        it.copy(activeBookRecord = record, activeParsedBook = parsed, errorMessage = null)
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(errorMessage = err.message ?: "Could not open book")
                    }
                }
        }
    }

    fun closeBook() {
        _uiState.update { it.copy(activeBookRecord = null, activeParsedBook = null) }
    }

    fun deleteBook(bookId: String) {
        viewModelScope.launch {
            repository.deleteBook(bookId)
            val remaining = repository.loadBooks()
            _uiState.update { it.copy(books = remaining) }
        }
    }

    fun updateSettings(next: ReaderSettings) {
        _uiState.update { it.copy(settings = next) }
        viewModelScope.launch { repository.saveSettings(next) }
    }

    fun updateReadingPosition(bookId: String, chapterIndex: Int, characterOffset: Int) {
        val now = System.currentTimeMillis()
        val updatedBooks = _uiState.value.books.map { book ->
            if (book.id == bookId) {
                book.copy(position = ReadingPosition(chapterIndex, characterOffset, now))
            } else {
                book
            }
        }
        val activeUpdated = updatedBooks.firstOrNull { it.id == bookId }
        _uiState.update { it.copy(books = updatedBooks, activeBookRecord = activeUpdated) }
        viewModelScope.launch { repository.saveBooks(updatedBooks) }
    }

    fun toggleBookmark(bookId: String, chapterIndex: Int, characterOffset: Int, chapterTitle: String, snippet: String) {
        val updatedBooks = _uiState.value.books.map { book ->
            if (book.id != bookId) return@map book
            val existing = book.bookmarks.firstOrNull {
                it.chapterIndex == chapterIndex && kotlin.math.abs(it.characterOffset - characterOffset) < 250
            }
            val nextBookmarks = if (existing != null) {
                book.bookmarks.filterNot { it.id == existing.id }
            } else {
                listOf(
                    BookmarkEntry(
                        id = UUID.randomUUID().toString(),
                        chapterIndex = chapterIndex,
                        characterOffset = characterOffset,
                        chapterTitle = chapterTitle,
                        snippet = snippet,
                        createdAtEpochMs = System.currentTimeMillis()
                    )
                ) + book.bookmarks
            }
            book.copy(bookmarks = nextBookmarks)
        }
        val activeUpdated = updatedBooks.firstOrNull { it.id == bookId }
        _uiState.update { it.copy(books = updatedBooks, activeBookRecord = activeUpdated) }
        viewModelScope.launch { repository.saveBooks(updatedBooks) }
    }

    fun dismissError() {
        _uiState.update { it.copy(errorMessage = null) }
    }

    fun coverFileFor(record: BookRecord) = repository.coverFile(record)

    class Factory(private val repository: LibraryRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T = ReaderViewModel(repository) as T
    }
}
