package com.books.reader.data

import android.util.Xml
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.ParagraphStyle
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextIndent
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import org.xmlpull.v1.XmlPullParser
import java.io.File
import java.io.StringReader
import java.net.URLDecoder
import java.util.zip.ZipEntry
import java.util.zip.ZipFile

/**
 * Pure-Kotlin EPUB 2 & EPUB 3 parser backed by [ZipFile] and [XmlPullParser].
 * Parses META-INF/container.xml, OPF metadata/cover/manifest/spine,
 * EPUB 3 nav.xhtml & EPUB 2 toc.ncx, and XHTML chapters into Compose [AnnotatedString].
 */
class EpubParser {

    private data class ManifestItem(
        val id: String,
        val href: String,
        val mediaType: String,
        val properties: String
    )

    fun parse(epubFile: File): ParsedBook {
        ZipFile(epubFile).use { zip ->
            val containerEntry = zip.getEntry("META-INF/container.xml")
                ?: error("Invalid EPUB: missing META-INF/container.xml")
            val containerXml = zip.getInputStream(containerEntry).bufferedReader().use { it.readText() }
            val opfPath = parseContainerOpfPath(containerXml)
                ?: error("Invalid EPUB: missing rootfile full-path")

            val opfEntry = zip.getEntry(opfPath)
                ?: error("Invalid EPUB: OPF file not found at $opfPath")
            val opfXml = zip.getInputStream(opfEntry).bufferedReader().use { it.readText() }
            val opfData = parseOpf(opfXml, opfPath)

            val coverBytes = opfData.coverId
                ?.let { opfData.manifest[it] }
                ?.let { resolveZipPath(opfPath, it.href) }
                ?.let { findZipEntry(zip, it) }
                ?.let { zip.getInputStream(it).use { stream -> stream.readBytes() } }

            val chapters = mutableListOf<ParsedChapter>()
            val hrefToIndex = mutableMapOf<String, Int>()

            opfData.spineIds.forEach { idRef ->
                val item = opfData.manifest[idRef] ?: return@forEach
                val resolved = resolveZipPath(opfPath, item.href)
                val entry = findZipEntry(zip, resolved) ?: return@forEach
                val xhtml = zip.getInputStream(entry).bufferedReader().use { it.readText() }
                val (detectedTitle, annotated) = parseChapterXhtml(xhtml, "Chapter ${chapters.size + 1}")
                val hasVisualMedia = xhtml.contains("<img", ignoreCase = true) ||
                    xhtml.contains("<svg", ignoreCase = true) ||
                    xhtml.contains("<image", ignoreCase = true)
                if (annotated.text.isNotBlank() || hasVisualMedia) {
                    val idx = chapters.size
                    hrefToIndex[resolved] = idx
                    hrefToIndex[entry.name] = idx
                    chapters += ParsedChapter(
                        index = idx,
                        id = idRef,
                        title = detectedTitle,
                        href = entry.name,
                        content = annotated
                    )
                }
            }

            if (chapters.isEmpty()) {
                error("EPUB contains no readable chapters.")
            }

            val toc = when {
                opfData.navPath != null && zip.getEntry(opfData.navPath) != null -> {
                    val navXml = zip.getInputStream(zip.getEntry(opfData.navPath)).bufferedReader().use { it.readText() }
                    parseEpub3Nav(navXml, opfData.navPath, hrefToIndex)
                }
                opfData.ncxPath != null && zip.getEntry(opfData.ncxPath) != null -> {
                    val ncxXml = zip.getInputStream(zip.getEntry(opfData.ncxPath)).bufferedReader().use { it.readText() }
                    parseEpub2Ncx(ncxXml, opfData.ncxPath, hrefToIndex)
                }
                else -> emptyList()
            }.ifEmpty {
                chapters.map { TocEntry(it.title, it.index, it.href) }
            }

            return ParsedBook(
                title = opfData.title.ifBlank { epubFile.nameWithoutExtension },
                author = opfData.author.ifBlank { "Unknown Author" },
                description = opfData.description,
                language = opfData.language.ifBlank { "en" },
                publisher = opfData.publisher,
                year = opfData.year,
                coverBytes = coverBytes,
                chapters = chapters,
                toc = toc
            )
        }
    }

    private fun parseContainerOpfPath(xml: String): String? {
        val parser = Xml.newPullParser()
        parser.setInput(StringReader(xml))
        var event = parser.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            if (event == XmlPullParser.START_TAG && parser.name.equals("rootfile", ignoreCase = true)) {
                return parser.getAttributeValue(null, "full-path")
            }
            event = parser.next()
        }
        return null
    }

    private data class OpfData(
        val title: String,
        val author: String,
        val description: String,
        val language: String,
        val publisher: String,
        val year: String,
        val manifest: Map<String, ManifestItem>,
        val spineIds: List<String>,
        val coverId: String?,
        val navPath: String?,
        val ncxPath: String?
    )

    private fun parseOpf(xml: String, opfPath: String): OpfData {
        val parser = Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false)
        parser.setInput(StringReader(xml))

        var title = ""
        var author = ""
        var description = ""
        var language = ""
        var publisher = ""
        var year = ""
        var coverId: String? = null
        var navPath: String? = null
        var ncxPath: String? = null
        val manifest = linkedMapOf<String, ManifestItem>()
        val spineIds = mutableListOf<String>()

        var currentTag: String? = null
        var event = parser.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            when (event) {
                XmlPullParser.START_TAG -> {
                    val localName = parser.name.substringAfter(':').lowercase()
                    currentTag = localName
                    when (localName) {
                        "meta" -> {
                            if (parser.getAttributeValue(null, "name") == "cover") {
                                coverId = parser.getAttributeValue(null, "content")
                            }
                        }
                        "item" -> {
                            val id = parser.getAttributeValue(null, "id").orEmpty()
                            val href = parser.getAttributeValue(null, "href").orEmpty()
                            val mediaType = parser.getAttributeValue(null, "media-type").orEmpty()
                            val properties = parser.getAttributeValue(null, "properties").orEmpty()
                            if (id.isNotBlank() && href.isNotBlank()) {
                                manifest[id] = ManifestItem(id, href, mediaType, properties)
                                val props = properties.split(' ').filter { it.isNotBlank() }
                                if ("cover-image" in props) coverId = id
                                if ("nav" in props) navPath = resolveZipPath(opfPath, href)
                                if (mediaType == "application/x-dtbncx+xml") {
                                    ncxPath = resolveZipPath(opfPath, href)
                                }
                            }
                        }
                        "itemref" -> {
                            val idRef = parser.getAttributeValue(null, "idref")
                            if (!idRef.isNullOrBlank()) spineIds += idRef
                        }
                    }
                }
                XmlPullParser.TEXT -> {
                    val text = parser.text.trim()
                    if (text.isNotEmpty()) {
                        when (currentTag) {
                            "title" -> if (title.isBlank()) title = text
                            "creator" -> if (author.isBlank()) author = text
                            "description" -> if (description.isBlank()) description = text
                            "language" -> if (language.isBlank()) language = text
                            "publisher" -> if (publisher.isBlank()) publisher = text
                            "date" -> if (year.isBlank()) year = text.take(4)
                        }
                    }
                }
                XmlPullParser.END_TAG -> currentTag = null
            }
            event = parser.next()
        }

        return OpfData(title, author, description, language, publisher, year, manifest, spineIds, coverId, navPath, ncxPath)
    }

    private fun parseEpub3Nav(
        xml: String,
        navPath: String,
        hrefToIndex: Map<String, Int>
    ): List<TocEntry> {
        val entries = mutableListOf<TocEntry>()
        val parser = Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false)
        parser.setInput(StringReader(xml))

        var insideNav = false
        var insideAnchor = false
        var currentHref = ""
        val labelBuilder = StringBuilder()

        var event = parser.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            when (event) {
                XmlPullParser.START_TAG -> {
                    when (parser.name.substringAfter(':').lowercase()) {
                        "nav" -> insideNav = true
                        "a" -> if (insideNav) {
                            insideAnchor = true
                            currentHref = parser.getAttributeValue(null, "href").orEmpty()
                            labelBuilder.setLength(0)
                        }
                    }
                }
                XmlPullParser.TEXT -> if (insideAnchor) labelBuilder.append(parser.text)
                XmlPullParser.END_TAG -> {
                    when (parser.name.substringAfter(':').lowercase()) {
                        "a" -> if (insideAnchor) {
                            insideAnchor = false
                            val label = labelBuilder.toString().replace(Regex("\\s+"), " ").trim()
                            val target = resolveZipPath(navPath, currentHref)
                            val idx = hrefToIndex[target]
                            if (label.isNotBlank() && idx != null) {
                                entries += TocEntry(label, idx, target)
                            }
                        }
                        "nav" -> insideNav = false
                    }
                }
            }
            event = parser.next()
        }
        return entries
    }

    private fun parseEpub2Ncx(
        xml: String,
        ncxPath: String,
        hrefToIndex: Map<String, Int>
    ): List<TocEntry> {
        val entries = mutableListOf<TocEntry>()
        val parser = Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false)
        parser.setInput(StringReader(xml))

        var inNavLabel = false
        var inText = false
        var currentLabel = ""
        var currentSrc = ""

        var event = parser.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            when (event) {
                XmlPullParser.START_TAG -> when (parser.name.substringAfter(':').lowercase()) {
                    "navlabel" -> inNavLabel = true
                    "text" -> if (inNavLabel) inText = true
                    "content" -> currentSrc = parser.getAttributeValue(null, "src").orEmpty()
                }
                XmlPullParser.TEXT -> if (inText) currentLabel += parser.text
                XmlPullParser.END_TAG -> when (parser.name.substringAfter(':').lowercase()) {
                    "text" -> inText = false
                    "navlabel" -> inNavLabel = false
                    "navpoint" -> {
                        val cleaned = currentLabel.replace(Regex("\\s+"), " ").trim()
                        val target = resolveZipPath(ncxPath, currentSrc)
                        val idx = hrefToIndex[target]
                        if (cleaned.isNotBlank() && idx != null) {
                            entries += TocEntry(cleaned, idx, target)
                        }
                        currentLabel = ""
                        currentSrc = ""
                    }
                }
            }
            event = parser.next()
        }
        return entries
    }

    private fun parseChapterXhtml(xhtml: String, fallbackTitle: String): Pair<String, AnnotatedString> {
        val sanitized = xhtml.replace(Regex("<!DOCTYPE[^>]*>", RegexOption.IGNORE_CASE), "")
        val builder = AnnotatedString.Builder()
        val parser = Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false)
        parser.setInput(StringReader(sanitized))

        var detectedTitle = ""
        var inBody = false
        var boldDepth = 0
        var italicDepth = 0
        var headingDepth = 0
        var quoteDepth = 0
        var suppressDepth = 0
        val headingTextBuffer = StringBuilder()
        var paragraphStart = -1

        var event = parser.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            when (event) {
                XmlPullParser.START_TAG -> {
                    val tag = parser.name.substringAfter(':').lowercase()
                    when (tag) {
                        "body" -> inBody = true
                        "script", "style", "head" -> suppressDepth++
                        "b", "strong" -> boldDepth++
                        "i", "em", "cite" -> italicDepth++
                        "h1", "h2", "h3" -> {
                            headingDepth++
                            headingTextBuffer.setLength(0)
                            paragraphStart = builder.length
                        }
                        "blockquote" -> {
                            quoteDepth++
                            paragraphStart = builder.length
                        }
                        "p", "li" -> if (inBody && suppressDepth == 0) {
                            paragraphStart = builder.length
                        }
                        "hr" -> if (inBody) {
                            if (builder.length > 0) builder.append("\n\n")
                            val start = builder.length
                            builder.append("•   •   •")
                            builder.addStyle(
                                ParagraphStyle(textAlign = TextAlign.Center),
                                start,
                                builder.length
                            )
                            builder.append("\n\n")
                        }
                        "br" -> if (inBody && suppressDepth == 0) builder.append('\n')
                    }
                }
                XmlPullParser.TEXT -> {
                    if (inBody && suppressDepth == 0) {
                        val normalized = parser.text.replace(Regex("\\s+"), " ")
                        if (normalized.isNotEmpty()) {
                            val start = builder.length
                            builder.append(normalized)
                            if (headingDepth > 0) headingTextBuffer.append(normalized)
                            val weight = if (boldDepth > 0 || headingDepth > 0) FontWeight.SemiBold else FontWeight.Normal
                            val style = if (italicDepth > 0 || quoteDepth > 0) FontStyle.Italic else FontStyle.Normal
                            val size = if (headingDepth > 0) 1.38.em else 1.em
                            if (weight != FontWeight.Normal || style != FontStyle.Normal || headingDepth > 0) {
                                builder.addStyle(
                                    SpanStyle(fontWeight = weight, fontStyle = style, fontSize = size),
                                    start,
                                    builder.length
                                )
                            }
                        }
                    }
                }
                XmlPullParser.END_TAG -> {
                    val tag = parser.name.substringAfter(':').lowercase()
                    when (tag) {
                        "body" -> inBody = false
                        "script", "style", "head" -> suppressDepth = (suppressDepth - 1).coerceAtLeast(0)
                        "b", "strong" -> boldDepth = (boldDepth - 1).coerceAtLeast(0)
                        "i", "em", "cite" -> italicDepth = (italicDepth - 1).coerceAtLeast(0)
                        "h1", "h2", "h3" -> {
                            headingDepth = (headingDepth - 1).coerceAtLeast(0)
                            val titleCandidate = headingTextBuffer.toString().trim()
                            if (detectedTitle.isBlank() && titleCandidate.isNotBlank()) {
                                detectedTitle = titleCandidate
                            }
                            if (paragraphStart >= 0 && builder.length > paragraphStart) {
                                builder.append("\n\n")
                                builder.addStyle(
                                    ParagraphStyle(lineHeight = 1.25.em),
                                    paragraphStart,
                                    builder.length
                                )
                            }
                            paragraphStart = -1
                        }
                        "blockquote" -> {
                            quoteDepth = (quoteDepth - 1).coerceAtLeast(0)
                            if (paragraphStart >= 0 && builder.length > paragraphStart) {
                                builder.append("\n\n")
                                builder.addStyle(
                                    ParagraphStyle(textIndent = TextIndent(firstLine = 18.sp, restLine = 18.sp)),
                                    paragraphStart,
                                    builder.length
                                )
                            }
                            paragraphStart = -1
                        }
                        "p", "li" -> {
                            if (paragraphStart >= 0 && builder.length > paragraphStart) {
                                builder.append("\n\n")
                                builder.addStyle(
                                    ParagraphStyle(textIndent = TextIndent(firstLine = 14.sp)),
                                    paragraphStart,
                                    builder.length
                                )
                            }
                            paragraphStart = -1
                        }
                    }
                }
            }
            event = parser.next()
        }

        val finalTitle = detectedTitle.ifBlank { fallbackTitle }
        return finalTitle to builder.toAnnotatedString()
    }

    private fun resolveZipPath(basePath: String, relativePath: String): String {
        val clean = relativePath.substringBefore('#').trim()
        if (clean.startsWith("/")) return clean.trimStart('/')
        val parent = basePath.substringBeforeLast('/', missingDelimiterValue = "")
        val segments = (if (parent.isEmpty()) emptyList() else parent.split('/')) + clean.split('/')
        val resolved = ArrayDeque<String>()
        for (segment in segments) {
            when {
                segment.isEmpty() || segment == "." -> Unit
                segment == ".." -> if (resolved.isNotEmpty()) resolved.removeLast()
                else -> resolved.addLast(segment)
            }
        }
        return resolved.joinToString("/")
    }

    private fun findZipEntry(zip: ZipFile, path: String): ZipEntry? {
        zip.getEntry(path)?.let { return it }
        val decoded = runCatching { URLDecoder.decode(path, "UTF-8") }.getOrNull()
        if (decoded != null && decoded != path) {
            zip.getEntry(decoded)?.let { return it }
        }
        return null
    }
}
