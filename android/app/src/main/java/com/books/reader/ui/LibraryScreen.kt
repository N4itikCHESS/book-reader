package com.books.reader.ui

import android.graphics.BitmapFactory
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoStories
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.books.reader.data.BookRecord
import com.books.reader.ui.theme.liquidGlass
import java.io.File

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun LibraryScreen(
    books: List<BookRecord>,
    coverProvider: (BookRecord) -> File?,
    onOpenBook: (BookRecord) -> Unit,
    onImportClick: () -> Unit,
    onDeleteBook: (String) -> Unit
) {
    val haptics = LocalHapticFeedback.current
    val gridState = rememberLazyGridState()
    var selectedTab by remember { mutableIntStateOf(0) } // 0 = Reading Now, 1 = Library
    var infoBook by remember { mutableStateOf<BookRecord?>(null) }

    val isScrolled by remember {
        derivedStateOf { gridState.firstVisibleItemIndex > 0 || gridState.firstVisibleItemScrollOffset > 48 }
    }
    val capsuleScale by animateFloatAsState(
        targetValue = if (isScrolled) 0.90f else 1f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioLowBouncy, stiffness = Spring.StiffnessMediumLow),
        label = "navScale"
    )
    val capsuleAlpha by animateFloatAsState(
        targetValue = if (isScrolled) 0.88f else 1f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioNoBouncy),
        label = "navAlpha"
    )

    val heroBook = books.firstOrNull()
    val ambientColor = Color(heroBook?.ambientColorArgb ?: 0xFFA4B0BC)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF6F5F2))
    ) {
        // Subtle ambient cover-sampled background wash
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(420.dp)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            ambientColor.copy(alpha = 0.24f),
                            ambientColor.copy(alpha = 0.06f),
                            Color.Transparent
                        )
                    )
                )
        )

        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            state = gridState,
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 112.dp),
            horizontalArrangement = Arrangement.spacedBy(18.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp),
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
        ) {
            item(span = { GridItemSpan(maxLineSpan) }) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Books",
                        fontSize = 34.sp,
                        fontWeight = FontWeight.SemiBold,
                        fontFamily = FontFamily.Serif,
                        color = Color(0xFF161618)
                    )
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .liquidGlass(shape = CircleShape, cornerRadiusDp = 23.dp)
                            .clickable {
                                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onImportClick()
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Add,
                            contentDescription = "Import EPUB",
                            tint = Color(0xFF18181B),
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }
            }

            if (books.isEmpty()) {
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 80.dp)
                            .liquidGlass(shape = RoundedCornerShape(28.dp), cornerRadiusDp = 28.dp)
                            .padding(32.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = "Your shelf is empty",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = FontFamily.Serif,
                            color = Color(0xFF18181B)
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "Tap + to import any local .epub book into your library.",
                            fontSize = 14.sp,
                            color = Color(0xFF66666D)
                        )
                    }
                }
            } else {
                if (selectedTab == 0 && heroBook != null) {
                    item(span = { GridItemSpan(maxLineSpan) }) {
                        ContinueReadingHeroCard(
                            book = heroBook,
                            coverFile = coverProvider(heroBook),
                            onOpen = { onOpenBook(heroBook) }
                        )
                    }
                }

                val shelf = if (selectedTab == 0) books.drop(1) else books
                items(shelf, key = { it.id }) { book ->
                    var menuExpanded by remember { mutableStateOf(false) }
                    Box {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .combinedClickable(
                                    onClick = { onOpenBook(book) },
                                    onLongClick = {
                                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                                        menuExpanded = true
                                    }
                                )
                        ) {
                            BookCoverView(
                                book = book,
                                coverFile = coverProvider(book),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(0.75f)
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = book.title,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.SemiBold,
                                fontFamily = FontFamily.Serif,
                                color = Color(0xFF18181B),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = book.author,
                                fontSize = 12.sp,
                                color = Color(0xFF6D6D73),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }

                        DropdownMenu(expanded = menuExpanded, onDismissRequest = { menuExpanded = false }) {
                            DropdownMenuItem(
                                text = { Text("Book Info") },
                                leadingIcon = { Icon(Icons.Rounded.Info, contentDescription = null) },
                                onClick = {
                                    menuExpanded = false
                                    infoBook = book
                                }
                            )
                            DropdownMenuItem(
                                text = { Text("Delete", color = Color(0xFFB91C1C)) },
                                leadingIcon = {
                                    Icon(Icons.Rounded.DeleteOutline, contentDescription = null, tint = Color(0xFFB91C1C))
                                },
                                onClick = {
                                    menuExpanded = false
                                    onDeleteBook(book.id)
                                }
                            )
                        }
                    }
                }
            }
        }

        // Floating Bottom Liquid Glass Capsule Navigation Bar
        AnimatedVisibility(
            visible = true,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(bottom = 18.dp)
        ) {
            Row(
                modifier = Modifier
                    .graphicsLayer {
                        scaleX = capsuleScale
                        scaleY = capsuleScale
                        alpha = capsuleAlpha
                    }
                    .liquidGlass(shape = CircleShape, cornerRadiusDp = 32.dp)
                    .padding(6.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                CapsuleNavItem(
                    label = "Reading Now",
                    icon = Icons.Rounded.AutoStories,
                    selected = selectedTab == 0,
                    onClick = {
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        selectedTab = 0
                    }
                )
                CapsuleNavItem(
                    label = "Library",
                    icon = Icons.Rounded.LibraryBooks,
                    selected = selectedTab == 1,
                    onClick = {
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        selectedTab = 1
                    }
                )
            }
        }
    }

    infoBook?.let { book ->
        AlertDialog(
            onDismissRequest = { infoBook = null },
            title = { Text(book.title, fontFamily = FontFamily.Serif) },
            text = {
                Text("${book.author}\n\n${book.description.ifBlank { "Imported EPUB volume with ${book.chapterCount} chapters." }}")
            },
            confirmButton = {
                TextButton(onClick = { infoBook = null }) { Text("Close") }
            }
        )
    }
}

@Composable
private fun ContinueReadingHeroCard(
    book: BookRecord,
    coverFile: File?,
    onOpen: () -> Unit
) {
    val progress = remember(book) {
        val total = book.totalCharacters.coerceAtLeast(1L).toFloat()
        (book.position.characterOffset.toFloat() / total).coerceIn(0f, 1f)
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .liquidGlass(shape = RoundedCornerShape(26.dp), cornerRadiusDp = 26.dp)
            .clickable(onClick = onOpen)
            .padding(18.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        BookCoverView(
            book = book,
            coverFile = coverFile,
            modifier = Modifier
                .width(102.dp)
                .aspectRatio(0.75f)
        )
        Spacer(modifier = Modifier.width(18.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = "Continue Reading",
                fontSize = 12.sp,
                color = Color(0xFF6D6D73),
                fontWeight = FontWeight.Medium
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = book.title,
                fontSize = 21.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = FontFamily.Serif,
                color = Color(0xFF141416),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = book.author,
                fontSize = 13.sp,
                color = Color(0xFF52525B),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(14.dp))
            LinearProgressIndicator(
                progress = { progress.coerceAtLeast(0.03f) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(4.dp)
                    .clip(CircleShape),
                color = Color(0xFF18181B),
                trackColor = Color.Black.copy(alpha = 0.08f)
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "${(progress * 100).toInt()}% completed",
                fontSize = 12.sp,
                color = Color(0xFF6D6D73)
            )
        }
    }
}

@Composable
private fun BookCoverView(
    book: BookRecord,
    coverFile: File?,
    modifier: Modifier = Modifier
) {
    val bitmap = remember(coverFile?.path) {
        coverFile?.let { BitmapFactory.decodeFile(it.absolutePath)?.asImageBitmap() }
    }
    Box(
        modifier = modifier
            .shadow(elevation = 14.dp, shape = RoundedCornerShape(12.dp), ambientColor = Color.Black.copy(alpha = 0.22f))
            .clip(RoundedCornerShape(12.dp))
            .background(Color(book.ambientColorArgb))
    ) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap,
                contentDescription = book.title,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(14.dp),
                verticalArrangement = Arrangement.Bottom
            ) {
                Text(
                    text = book.title,
                    fontSize = 14.sp,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.SemiBold,
                    color = Color.White,
                    maxLines = 3
                )
                Text(
                    text = book.author,
                    fontSize = 11.sp,
                    color = Color.White.copy(alpha = 0.8f),
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
private fun CapsuleNavItem(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    selected: Boolean,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .clip(CircleShape)
            .background(if (selected) Color(0xFF18181B) else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 18.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (selected) Color.White else Color(0xFF3F3F46),
            modifier = Modifier.size(18.dp)
        )
        Text(
            text = label,
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            color = if (selected) Color.White else Color(0xFF3F3F46)
        )
    }
}
