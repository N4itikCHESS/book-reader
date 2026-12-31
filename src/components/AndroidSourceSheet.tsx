import { useState } from 'react';
import { Check, Copy, FileCode2, X } from 'lucide-react';

import settingsGradle from '../../android/settings.gradle.kts?raw';
import rootBuildGradle from '../../android/build.gradle.kts?raw';
import appBuildGradle from '../../android/app/build.gradle.kts?raw';
import manifestXml from '../../android/app/src/main/AndroidManifest.xml?raw';
import modelsKt from '../../android/app/src/main/java/com/books/reader/data/Models.kt?raw';
import epubParserKt from '../../android/app/src/main/java/com/books/reader/data/EpubParser.kt?raw';
import libraryRepoKt from '../../android/app/src/main/java/com/books/reader/data/LibraryRepository.kt?raw';
import paginatorKt from '../../android/app/src/main/java/com/books/reader/engine/Paginator.kt?raw';
import pageCurlShaderKt from '../../android/app/src/main/java/com/books/reader/engine/PageCurlShader.kt?raw';
import liquidGlassKt from '../../android/app/src/main/java/com/books/reader/ui/theme/LiquidGlassModifier.kt?raw';
import viewModelKt from '../../android/app/src/main/java/com/books/reader/ui/ReaderViewModel.kt?raw';
import libraryScreenKt from '../../android/app/src/main/java/com/books/reader/ui/LibraryScreen.kt?raw';
import readerScreenKt from '../../android/app/src/main/java/com/books/reader/ui/ReaderScreen.kt?raw';
import mainActivityKt from '../../android/app/src/main/java/com/books/reader/MainActivity.kt?raw';

interface SourceFile {
  path: string;
  label: string;
  group: string;
  content: string;
}

const ANDROID_FILES: SourceFile[] = [
  { path: 'android/app/build.gradle.kts', label: 'app/build.gradle.kts', group: 'Gradle & Manifest', content: appBuildGradle },
  { path: 'android/build.gradle.kts', label: 'build.gradle.kts', group: 'Gradle & Manifest', content: rootBuildGradle },
  { path: 'android/settings.gradle.kts', label: 'settings.gradle.kts', group: 'Gradle & Manifest', content: settingsGradle },
  { path: 'android/app/src/main/AndroidManifest.xml', label: 'AndroidManifest.xml', group: 'Gradle & Manifest', content: manifestXml },
  { path: 'android/app/src/main/java/com/books/reader/data/EpubParser.kt', label: 'EpubParser.kt', group: 'Data & EPUB Engine', content: epubParserKt },
  { path: 'android/app/src/main/java/com/books/reader/data/LibraryRepository.kt', label: 'LibraryRepository.kt', group: 'Data & EPUB Engine', content: libraryRepoKt },
  { path: 'android/app/src/main/java/com/books/reader/data/Models.kt', label: 'Models.kt', group: 'Data & EPUB Engine', content: modelsKt },
  { path: 'android/app/src/main/java/com/books/reader/engine/PageCurlShader.kt', label: 'PageCurlShader.kt', group: 'Shaders & Pagination', content: pageCurlShaderKt },
  { path: 'android/app/src/main/java/com/books/reader/engine/Paginator.kt', label: 'Paginator.kt', group: 'Shaders & Pagination', content: paginatorKt },
  { path: 'android/app/src/main/java/com/books/reader/ui/theme/LiquidGlassModifier.kt', label: 'LiquidGlassModifier.kt', group: 'UI & AGSL Glass', content: liquidGlassKt },
  { path: 'android/app/src/main/java/com/books/reader/ui/LibraryScreen.kt', label: 'LibraryScreen.kt', group: 'UI & AGSL Glass', content: libraryScreenKt },
  { path: 'android/app/src/main/java/com/books/reader/ui/ReaderScreen.kt', label: 'ReaderScreen.kt', group: 'UI & AGSL Glass', content: readerScreenKt },
  { path: 'android/app/src/main/java/com/books/reader/ui/ReaderViewModel.kt', label: 'ReaderViewModel.kt', group: 'UI & AGSL Glass', content: viewModelKt },
  { path: 'android/app/src/main/java/com/books/reader/MainActivity.kt', label: 'MainActivity.kt', group: 'UI & AGSL Glass', content: mainActivityKt },
];

interface AndroidSourceSheetProps {
  onClose: () => void;
}

export function AndroidSourceSheet({ onClose }: AndroidSourceSheetProps) {
  const [selectedPath, setSelectedPath] = useState(ANDROID_FILES[7].path); // Default to PageCurlShader.kt
  const [copied, setCopied] = useState(false);

  const selected = ANDROID_FILES.find((f) => f.path === selectedPath) ?? ANDROID_FILES[0];
  const groups = Array.from(new Set(ANDROID_FILES.map((f) => f.group)));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selected.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="android-source-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[min(88vh,780px)] w-full max-w-6xl flex-col overflow-hidden rounded-[26px] border border-white/15 bg-[#121316] text-[#ECECF0] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
          <div className="min-w-0">
            <h2 id="android-source-title" className="font-display text-lg font-semibold text-white">
              Android Project · com.books.reader
            </h2>
            <p className="truncate text-xs text-white/55">
              Kotlin, Jetpack Compose (API 33–35), RenderEffect blur &amp; AGSL RuntimeShaders · {ANDROID_FILES.length} files
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-medium text-white transition-colors hover:bg-white/18"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy file'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Android source viewer"
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* File Tree Sidebar */}
          <aside className="max-h-48 overflow-y-auto border-b border-white/10 bg-[#0D0E10] p-3 md:max-h-none md:w-64 md:border-r md:border-b-0 shrink-0">
            {groups.map((group) => (
              <div key={group} className="mb-4 last:mb-0">
                <p className="px-2.5 pb-1.5 text-[11px] font-medium text-white/45">{group}</p>
                <div className="flex flex-col gap-0.5">
                  {ANDROID_FILES.filter((f) => f.group === group).map((file) => {
                    const active = file.path === selected.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => {
                          setSelectedPath(file.path);
                          setCopied(false);
                        }}
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors ${
                          active
                            ? 'bg-white/14 font-medium text-white'
                            : 'text-white/65 hover:bg-white/7 hover:text-white'
                        }`}
                      >
                        <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        <span className="truncate">{file.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </aside>

          {/* Code Pane */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#141519]">
            <div className="border-b border-white/8 px-5 py-2 font-mono text-[11.5px] text-white/50">
              {selected.path}
            </div>
            <pre className="flex-1 overflow-auto p-5 font-mono text-[12.5px] leading-[1.6] text-[#E4E4EA]">
              <code>{selected.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
