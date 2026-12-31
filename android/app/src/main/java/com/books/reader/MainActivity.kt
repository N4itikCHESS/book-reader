package com.books.reader

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.togetherWith
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.viewmodel.compose.viewModel
import com.books.reader.data.LibraryRepository
import com.books.reader.ui.LibraryScreen
import com.books.reader.ui.ReaderScreen
import com.books.reader.ui.ReaderViewModel

class MainActivity : ComponentActivity() {

    @OptIn(ExperimentalSharedTransitionApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val repository = LibraryRepository(applicationContext)
        val launchUri = if (intent?.action == Intent.ACTION_VIEW) intent?.data else null

        setContent {
            val viewModel: ReaderViewModel = viewModel(factory = ReaderViewModel.Factory(repository))
            val uiState by viewModel.uiState.collectAsState()

            LaunchedEffect(launchUri) {
                if (launchUri != null) {
                    viewModel.importEpub(launchUri)
                }
            }

            val epubPicker = rememberLauncherForActivityResult(
                contract = ActivityResultContracts.OpenDocument()
            ) { uri ->
                if (uri != null) {
                    viewModel.importEpub(uri)
                }
            }

            val activeBookId = if (uiState.activeBookRecord != null && uiState.activeParsedBook != null) {
                uiState.activeBookRecord?.id
            } else {
                null
            }

            MaterialTheme {
                SharedTransitionLayout {
                    AnimatedContent(
                        targetState = activeBookId,
                        transitionSpec = {
                            (fadeIn(spring(dampingRatio = Spring.DampingRatioNoBouncy)) +
                                scaleIn(initialScale = 0.94f, animationSpec = spring(dampingRatio = Spring.DampingRatioNoBouncy)))
                                .togetherWith(
                                    fadeOut(spring(dampingRatio = Spring.DampingRatioNoBouncy)) +
                                        scaleOut(targetScale = 0.96f)
                                )
                        },
                        label = "bookHeroTransition"
                    ) { bookId ->
                        val record = uiState.activeBookRecord
                        val parsed = uiState.activeParsedBook
                        if (bookId != null && record != null && parsed != null) {
                            ReaderScreen(
                                record = record,
                                parsedBook = parsed,
                                settings = uiState.settings,
                                onUpdateSettings = viewModel::updateSettings,
                                onPositionChanged = { ch, off ->
                                    viewModel.updateReadingPosition(record.id, ch, off)
                                },
                                onToggleBookmark = { ch, off, title, snippet ->
                                    viewModel.toggleBookmark(record.id, ch, off, title, snippet)
                                },
                                onBack = viewModel::closeBook
                            )
                        } else {
                            LibraryScreen(
                                books = uiState.books,
                                coverProvider = viewModel::coverFileFor,
                                onOpenBook = viewModel::openBook,
                                onImportClick = {
                                    epubPicker.launch(arrayOf("application/epub+zip", "application/octet-stream"))
                                },
                                onDeleteBook = viewModel::deleteBook
                            )
                        }
                    }
                }
            }
        }
    }
}
