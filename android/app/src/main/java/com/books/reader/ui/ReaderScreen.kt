package com.books.reader.ui

import android.annotation.SuppressLint
import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBackIosNew
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.FormatListBulleted
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.books.reader.data.BookRecord
import com.books.reader.data.ParsedBook
import com.books.reader.data.ReaderFontFamily
import com.books.reader.data.ReaderSettings
import com.books.reader.data.ReaderThemeMode
import com.books.reader.ui.theme.liquidGlass
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.Locale
import java.util.zip.ZipFile

@Suppress("DEPRECATION")
@SuppressLint("SetJavaScriptEnabled")
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReaderScreen(
    record: BookRecord,
    parsedBook: ParsedBook,
    settings: ReaderSettings,
    onUpdateSettings: (ReaderSettings) -> Unit,
    onPositionChanged: (Int, Int) -> Unit,
    onToggleBookmark: (Int, Int, String, String) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    val prefs = remember { context.getSharedPreferences("books_reader_prefs", Context.MODE_PRIVATE) }
    val mainHandler = remember { Handler(Looper.getMainLooper()) }
    val latestOnPositionChanged by rememberUpdatedState(onPositionChanged)
    val initialBgArgb = settings.theme.background.toArgb()

    var showHud by remember { mutableStateOf(false) }
    var showAppearanceSheet by remember { mutableStateOf(false) }
    var showTocSheet by remember { mutableStateOf(false) }
    var marginPx by remember { mutableFloatStateOf(prefs.getFloat("page_margin_px", 24f)) }

    var currentChapterIndex by remember {
        mutableIntStateOf(record.position.chapterIndex.coerceIn(0, (parsedBook.chapters.size - 1).coerceAtLeast(0)))
    }
    var pageInChapter by remember { mutableIntStateOf(record.position.characterOffset.coerceAtLeast(0)) }
    var totalPagesInChapter by remember { mutableIntStateOf(1) }
    var jumpToEndOnLoad by remember { mutableStateOf(false) }

    var extractedDir by remember { mutableStateOf<File?>(null) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var loadedChapterHref by remember { mutableStateOf<String?>(null) }
    var pageLoadedTick by remember { mutableIntStateOf(0) }

    // Unzip the full EPUB (XHTML, CSS, images, SVGs, fonts) once into app-internal storage
    LaunchedEffect(record.id) {
        extractedDir = withContext(Dispatchers.IO) {
            val libraryDir = File(context.filesDir, "books_library")
            val epubFile = File(libraryDir, record.epubRelativePath)
            val targetDir = File(libraryDir, "${record.id}/extracted")
            val marker = File(targetDir, ".extracted_ok")
            if (!marker.exists() && epubFile.exists()) {
                targetDir.mkdirs()
                val canonicalRoot = targetDir.canonicalPath + File.separator
                ZipFile(epubFile).use { zip ->
                    val entries = zip.entries()
                    while (entries.hasMoreElements()) {
                        val entry = entries.nextElement()
                        val outFile = File(targetDir, entry.name)
                        if (!outFile.canonicalPath.startsWith(canonicalRoot)) continue
                        if (entry.isDirectory) {
                            outFile.mkdirs()
                        } else {
                            outFile.parentFile?.mkdirs()
                            zip.getInputStream(entry).use { input ->
                                outFile.outputStream().use { output -> input.copyTo(output) }
                            }
                        }
                    }
                }
                marker.writeText("ok")
            }
            targetDir
        }
    }

    val currentChapter = parsedBook.chapters.getOrNull(currentChapterIndex)
    val chapterCount = parsedBook.chapters.size.coerceAtLeast(1)
    val percent = remember(currentChapterIndex, pageInChapter, totalPagesInChapter, chapterCount) {
        val chapterFraction = pageInChapter.toFloat() / totalPagesInChapter.coerceAtLeast(1).toFloat()
        (((currentChapterIndex + chapterFraction) / chapterCount.toFloat()) * 100f).toInt().coerceIn(0, 100)
    }

    val isBookmarked = remember(record.bookmarks, currentChapterIndex, pageInChapter) {
        record.bookmarks.any {
            it.chapterIndex == currentChapterIndex && it.characterOffset == pageInChapter
        }
    }

    // Load chapter XHTML file whenever the chapter changes
    LaunchedEffect(extractedDir, currentChapterIndex, webViewRef) {
        val dir = extractedDir ?: return@LaunchedEffect
        val wv = webViewRef ?: return@LaunchedEffect
        val chapter = parsedBook.chapters.getOrNull(currentChapterIndex) ?: return@LaunchedEffect
        if (loadedChapterHref != chapter.href) {
            val chapterFile = File(dir, chapter.href)
            if (chapterFile.exists()) {
                loadedChapterHref = chapter.href
                wv.loadUrl(Uri.fromFile(chapterFile).toString())
            }
        }
    }

    // Re-apply theme, typography, margins, and pagination whenever settings or loaded chapter change
    LaunchedEffect(settings, marginPx, pageLoadedTick) {
        val wv = webViewRef ?: return@LaunchedEffect
        if (pageLoadedTick == 0) return@LaunchedEffect
        wv.setBackgroundColor(settings.theme.background.toArgb())
        val startPage = if (jumpToEndOnLoad) -1 else pageInChapter
        jumpToEndOnLoad = false
        injectReaderCssAndPagination(
            webView = wv,
            settings = settings,
            marginPx = marginPx.toInt(),
            targetPage = startPage
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(settings.theme.background)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
        ) {
            // Subtle top chapter running header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = parsedBook.title,
                    fontSize = 11.sp,
                    color = settings.theme.muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    text = currentChapter?.title.orEmpty(),
                    fontSize = 11.sp,
                    color = settings.theme.muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            // Full HTML/CSS/Image EPUB Reader Viewport
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
            ) {
                if (extractedDir == null) {
                    CircularProgressIndicator(
                        color = settings.theme.ink,
                        modifier = Modifier.align(Alignment.Center)
                    )
                } else {
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { ctx ->
                            WebView(ctx).apply {
                                setBackgroundColor(initialBgArgb)
                                val ws = this.settings
                                ws.javaScriptEnabled = true
                                ws.allowFileAccess = true
                                ws.allowFileAccessFromFileURLs = true
                                ws.allowUniversalAccessFromFileURLs = false
                                ws.domStorageEnabled = true
                                ws.builtInZoomControls = false
                                ws.displayZoomControls = false
                                isVerticalScrollBarEnabled = false
                                isHorizontalScrollBarEnabled = false

                                addJavascriptInterface(
                                    object {
                                        @JavascriptInterface
                                        fun onPageChanged(page: Int, total: Int) {
                                            mainHandler.post {
                                                pageInChapter = page.coerceAtLeast(0)
                                                totalPagesInChapter = total.coerceAtLeast(1)
                                                latestOnPositionChanged(currentChapterIndex, pageInChapter)
                                            }
                                        }

                                        @JavascriptInterface
                                        fun onNextChapter() {
                                            mainHandler.post {
                                                if (currentChapterIndex < parsedBook.chapters.lastIndex) {
                                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    jumpToEndOnLoad = false
                                                    pageInChapter = 0
                                                    currentChapterIndex += 1
                                                    latestOnPositionChanged(currentChapterIndex, 0)
                                                }
                                            }
                                        }

                                        @JavascriptInterface
                                        fun onPrevChapter() {
                                            mainHandler.post {
                                                if (currentChapterIndex > 0) {
                                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    jumpToEndOnLoad = true
                                                    currentChapterIndex -= 1
                                                }
                                            }
                                        }

                                        @JavascriptInterface
                                        fun onToggleHud() {
                                            mainHandler.post { showHud = !showHud }
                                        }
                                    },
                                    "BooksBridge"
                                )

                                webViewClient = object : WebViewClient() {
                                    override fun onPageFinished(view: WebView?, url: String?) {
                                        super.onPageFinished(view, url)
                                        pageLoadedTick += 1
                                    }
                                }
                                webViewRef = this
                            }
                        }
                    )
                }
            }

            // Subtle bottom progress footer
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Ch ${currentChapterIndex + 1}/$chapterCount · Page ${pageInChapter + 1} of $totalPagesInChapter",
                    fontSize = 11.sp,
                    color = settings.theme.muted
                )
                Text(
                    text = "$percent%",
                    fontSize = 11.sp,
                    color = settings.theme.muted
                )
            }
        }

        // Floating Liquid Glass Top HUD Pill
        AnimatedVisibility(
            visible = showHud,
            enter = fadeIn() + slideInVertically(spring(dampingRatio = Spring.DampingRatioNoBouncy)) { -it / 2 },
            exit = fadeOut() + slideOutVertically { -it / 2 },
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(top = 12.dp)
        ) {
            Row(
                modifier = Modifier
                    .liquidGlass(shape = CircleShape, cornerRadiusDp = 28.dp, isDark = settings.theme.isDark)
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.Rounded.ArrowBackIosNew,
                        contentDescription = "Back",
                        tint = settings.theme.ink,
                        modifier = Modifier.size(18.dp)
                    )
                }
                IconButton(onClick = { showTocSheet = true }) {
                    Icon(
                        imageVector = Icons.Rounded.FormatListBulleted,
                        contentDescription = "Table of Contents",
                        tint = settings.theme.ink
                    )
                }
                IconButton(onClick = {
                    currentChapter?.let { ch ->
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        val snippet = ch.content.text.replace('\n', ' ').take(90)
                        onToggleBookmark(currentChapterIndex, pageInChapter, ch.title, snippet)
                    }
                }) {
                    Icon(
                        imageVector = if (isBookmarked) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                        contentDescription = "Toggle Bookmark",
                        tint = if (isBookmarked) Color(0xFFE11D48) else settings.theme.ink
                    )
                }
            }
        }

        // Floating Liquid Glass Bottom HUD Pill (Page Scrubber + Aa)
        AnimatedVisibility(
            visible = showHud,
            enter = fadeIn() + slideInVertically(spring(dampingRatio = Spring.DampingRatioNoBouncy)) { it / 2 },
            exit = fadeOut() + slideOutVertically { it / 2 },
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 18.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .liquidGlass(shape = CircleShape, cornerRadiusDp = 30.dp, isDark = settings.theme.isDark)
                    .padding(horizontal = 18.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Slider(
                    value = pageInChapter.toFloat(),
                    onValueChange = { next ->
                        val target = next.toInt().coerceIn(0, (totalPagesInChapter - 1).coerceAtLeast(0))
                        if (target != pageInChapter) {
                            pageInChapter = target
                            webViewRef?.evaluateJavascript("window.__booksGoToPage && window.__booksGoToPage($target);", null)
                        }
                    },
                    valueRange = 0f..(totalPagesInChapter - 1).coerceAtLeast(1).toFloat(),
                    colors = SliderDefaults.colors(
                        thumbColor = settings.theme.ink,
                        activeTrackColor = settings.theme.ink,
                        inactiveTrackColor = settings.theme.muted.copy(alpha = 0.25f)
                    ),
                    modifier = Modifier.weight(1f)
                )
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .clickable { showAppearanceSheet = true },
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Aa",
                        fontFamily = FontFamily.Serif,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = settings.theme.ink
                    )
                }
            }
        }
    }

    // Aa Appearance Bottom Sheet (Themes, Font, Size, Line Spacing, Margins)
    if (showAppearanceSheet) {
        ModalBottomSheet(
            onDismissRequest = { showAppearanceSheet = false },
            containerColor = settings.theme.surface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp, vertical = 12.dp)
                    .navigationBarsPadding(),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Text(
                    text = "Themes & Settings",
                    fontSize = 20.sp,
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = FontFamily.Serif,
                    color = settings.theme.ink
                )

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    ReaderThemeMode.entries.forEach { mode ->
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(16.dp))
                                .background(mode.background)
                                .clickable { onUpdateSettings(settings.copy(theme = mode)) }
                                .padding(vertical = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text("Aa", fontFamily = FontFamily.Serif, fontWeight = FontWeight.SemiBold, color = mode.ink)
                                Text(mode.displayName, fontSize = 11.sp, color = mode.muted)
                            }
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    ReaderFontFamily.entries.forEach { family ->
                        val active = settings.fontFamily == family
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (active) settings.theme.ink else settings.theme.background)
                                .clickable { onUpdateSettings(settings.copy(fontFamily = family)) }
                                .padding(vertical = 10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = family.displayName,
                                fontSize = 13.sp,
                                color = if (active) settings.theme.background else settings.theme.ink
                            )
                        }
                    }
                }

                Column {
                    Text("Font Size · ${settings.fontSizeSp.toInt()}sp", fontSize = 12.sp, color = settings.theme.muted)
                    Slider(
                        value = settings.fontSizeSp,
                        onValueChange = { onUpdateSettings(settings.copy(fontSizeSp = it)) },
                        valueRange = 14f..28f
                    )
                }

                Column {
                    Text(
                        text = String.format(Locale.US, "Line Spacing · %.2f", settings.lineSpacingMultiplier),
                        fontSize = 12.sp,
                        color = settings.theme.muted
                    )
                    Slider(
                        value = settings.lineSpacingMultiplier,
                        onValueChange = { onUpdateSettings(settings.copy(lineSpacingMultiplier = it)) },
                        valueRange = 1.25f..2.1f
                    )
                }

                Column {
                    Text("Page Margins · ${marginPx.toInt()}px", fontSize = 12.sp, color = settings.theme.muted)
                    Slider(
                        value = marginPx,
                        onValueChange = {
                            marginPx = it
                            prefs.edit().putFloat("page_margin_px", it).apply()
                        },
                        valueRange = 12f..48f
                    )
                }

                Spacer(modifier = Modifier.height(10.dp))
            }
        }
    }

    // Table of Contents Bottom Sheet
    if (showTocSheet) {
        ModalBottomSheet(
            onDismissRequest = { showTocSheet = false },
            containerColor = settings.theme.surface
        ) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp)
                    .navigationBarsPadding()
            ) {
                item {
                    Text(
                        text = "Table of Contents",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.SemiBold,
                        fontFamily = FontFamily.Serif,
                        color = settings.theme.ink,
                        modifier = Modifier.padding(bottom = 12.dp)
                    )
                }
                items(parsedBook.toc) { item ->
                    Text(
                        text = item.title,
                        fontSize = 15.sp,
                        color = settings.theme.ink,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                jumpToEndOnLoad = false
                                pageInChapter = 0
                                currentChapterIndex = item.chapterIndex.coerceIn(0, (parsedBook.chapters.size - 1).coerceAtLeast(0))
                                latestOnPositionChanged(currentChapterIndex, 0)
                                showTocSheet = false
                            }
                            .padding(vertical = 14.dp)
                    )
                }
            }
        }
    }
}

private fun toCssHex(argb: Long): String = String.format(Locale.US, "#%06X", (argb and 0xFFFFFFL))

private fun injectReaderCssAndPagination(
    webView: WebView,
    settings: ReaderSettings,
    marginPx: Int,
    targetPage: Int
) {
    val bgHex = toCssHex(settings.theme.backgroundHex)
    val inkHex = toCssHex(settings.theme.inkHex)
    val linkHex = if (settings.theme.isDark) "#8AB4F8" else "#1D4ED8"
    val cssFont = when (settings.fontFamily) {
        ReaderFontFamily.CLASSIC_SERIF -> "Georgia, serif"
        ReaderFontFamily.BOOK_SERIF -> "\"Times New Roman\", Georgia, serif"
        ReaderFontFamily.CLEAN_SANS -> "sans-serif"
    }
    val fontSize = settings.fontSizeSp.toInt()
    val lineSpacing = String.format(Locale.US, "%.2f", settings.lineSpacingMultiplier)

    val js = """
        (function() {
            var vw = Math.max(window.innerWidth || document.documentElement.clientWidth || 360, 200);
            var vh = Math.max(window.innerHeight || document.documentElement.clientHeight || 600, 200);
            var m = $marginPx;
            var colW = Math.max(vw - m * 2, 120);

            var css = '' +
                'html { height: ' + vh + 'px !important; width: ' + vw + 'px !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; background: $bgHex !important; }' +
                'body { box-sizing: border-box !important; width: ' + vw + 'px !important; height: ' + vh + 'px !important; margin: 0 !important; padding: 12px ' + m + 'px 12px ' + m + 'px !important; background: $bgHex !important; color: $inkHex !important; font-family: $cssFont !important; font-size: ${fontSize}px !important; line-height: $lineSpacing !important; column-width: ' + colW + 'px !important; column-gap: ' + (m * 2) + 'px !important; column-fill: auto !important; will-change: transform; -webkit-text-size-adjust: 100% !important; overflow-wrap: break-word; }' +
                'p, div, span, li, td, th, blockquote, h1, h2, h3, h4, h5, h6, section, article { color: $inkHex !important; background-color: transparent !important; }' +
                'a { color: $linkHex !important; }' +
                'img { max-width: 100% !important; max-height: ' + (vh - 36) + 'px !important; width: auto !important; height: auto !important; object-fit: contain !important; display: block !important; margin: 10px auto !important; break-inside: avoid !important; }' +
                'svg { max-width: 100% !important; max-height: ' + (vh - 36) + 'px !important; display: block !important; margin: 10px auto !important; break-inside: avoid !important; }' +
                'figure { margin: 10px auto !important; break-inside: avoid !important; text-align: center; }' +
                'table { max-width: 100% !important; border-collapse: collapse; }';

            var style = document.getElementById('books-reader-style');
            if (!style) {
                style = document.createElement('style');
                style.id = 'books-reader-style';
                (document.head || document.documentElement).appendChild(style);
            }
            style.textContent = css;

            function computeTotal() {
                var w = Math.max(window.innerWidth || document.documentElement.clientWidth || 1, 1);
                return Math.max(1, Math.ceil((document.body.scrollWidth - 4) / w));
            }

            window.__booksGoToPage = function(p) {
                var w = Math.max(window.innerWidth || document.documentElement.clientWidth || 1, 1);
                window.__booksTotal = computeTotal();
                if (p < 0) {
                    if (window.BooksBridge) window.BooksBridge.onPrevChapter();
                    return;
                }
                if (p >= window.__booksTotal) {
                    if (window.BooksBridge) window.BooksBridge.onNextChapter();
                    return;
                }
                window.__booksPage = p;
                document.body.style.transform = 'translateX(' + (-p * w) + 'px)';
                if (window.BooksBridge) window.BooksBridge.onPageChanged(p, window.__booksTotal);
            };

            function syncLayout(reqPage, animate) {
                window.__booksTotal = computeTotal();
                var p = (reqPage < 0) ? (window.__booksTotal - 1) : Math.min(Math.max(0, reqPage), window.__booksTotal - 1);
                if (!animate) document.body.style.transition = 'none';
                window.__booksGoToPage(p);
                if (!animate) {
                    requestAnimationFrame(function() {
                        document.body.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
                    });
                }
            }

            syncLayout($targetPage, false);
            setTimeout(function() { syncLayout(window.__booksPage || 0, false); }, 180);

            if (!window.__booksLoadBound) {
                window.__booksLoadBound = true;
                window.addEventListener('load', function() {
                    syncLayout(window.__booksPage || 0, false);
                });
            }

            if (!window.__booksTouchBound) {
                window.__booksTouchBound = true;
                var sx = 0, sy = 0;
                document.addEventListener('touchstart', function(e) {
                    if (e.touches.length === 1) {
                        sx = e.touches[0].clientX;
                        sy = e.touches[0].clientY;
                    }
                }, { passive: true });

                document.addEventListener('touchend', function(e) {
                    if (e.changedTouches.length !== 1) return;
                    var ex = e.changedTouches[0].clientX;
                    var ey = e.changedTouches[0].clientY;
                    var dx = ex - sx;
                    var dy = ey - sy;
                    var w = Math.max(window.innerWidth || 1, 1);
                    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
                        window.__booksGoToPage((window.__booksPage || 0) + (dx < 0 ? 1 : -1));
                    } else if (Math.abs(dx) < 15 && Math.abs(dy) < 15) {
                        var rel = ex / w;
                        if (rel < 0.25) window.__booksGoToPage((window.__booksPage || 0) - 1);
                        else if (rel > 0.75) window.__booksGoToPage((window.__booksPage || 0) + 1);
                        else if (window.BooksBridge) window.BooksBridge.onToggleHud();
                    }
                }, { passive: true });
            }
        })();
    """.trimIndent()

    webView.evaluateJavascript(js, null)
}
