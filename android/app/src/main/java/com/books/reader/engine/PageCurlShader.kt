package com.books.reader.engine

import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.launch
import kotlin.math.abs

/**
 * Full 3D cylindrical/conical page-curl AGSL RuntimeShader (API 33+).
 *
 * Optics implemented:
 * - True cylinder roll mapping around fold axis `(foldPos, tiltAngle)`
 * - Softly mirrored, low-contrast ink bleed-through on the curled paper backside
 * - Dynamic drop shadow cast onto the underlying next page responding to curl radius/height
 * - Specular highlight ridge tracing the curved paper spine
 */
const val PAGE_CURL_AGSL = """
uniform shader currentPage;
uniform float2 resolution;
uniform float progress;       // 0.0 = flat current page, 1.0 = fully turned to next page
uniform float cylinderRadius; // Normalized to page width (~0.06..0.14)
uniform float tiltAngle;      // Conical diagonal drag angle in radians
uniform float4 backsideColor; // Warm/dark paper tint for reverse side of curling page
uniform float isDark;

const float PI = 3.14159265359;

half4 main(float2 fragCoord) {
    float w = max(resolution.x, 1.0);
    float h = max(resolution.y, 1.0);
    float2 uv = fragCoord / float2(w, h);

    if (progress <= 0.001) {
        return currentPage.eval(fragCoord);
    }
    if (progress >= 0.999) {
        return half4(0.0, 0.0, 0.0, 0.0);
    }

    float arch = sin(progress * PI);
    float r = max(cylinderRadius, 0.03) * (0.65 + 0.65 * arch);

    // Conical fold axis slightly tilted by vertical drag position
    float foldOffset = (uv.y - 0.5) * sin(tiltAngle) * 0.24 * arch;
    float foldX = (1.0 - progress) + foldOffset;

    // Signed horizontal distance from the fold axis
    float d = uv.x - foldX;
    float halfCircumference = PI * r;

    // Region 1: Flat underlying next page right of the curl cylinder + cast shadow
    if (d > r) {
        float shadowDist = (d - r) / (0.045 + 0.14 * arch);
        float shadowAlpha = exp(-shadowDist * 2.4) * (0.08 + 0.34 * arch);
        float shadowScale = isDark > 0.5 ? 1.5 : 1.0;
        half aOut = half(clamp(shadowAlpha * shadowScale, 0.0, 0.72));
        return half4(0.0, 0.0, 0.0, aOut);
    }

    // Region 2: Curved cylinder surface (front roll + folded backside flap)
    if (d >= -r) {
        float theta = asin(clamp(d / r, -1.0, 1.0));
        float arcLenFront = theta * r;
        float arcLenBack = (PI - theta) * r;

        float2 frontUv = float2(foldX + arcLenFront, uv.y);
        float2 backUv = float2(foldX + arcLenBack, uv.y);

        // Specular ridge along the outer curve of the folded paper
        float ridge = pow(max(0.0, cos(theta)), 3.2) * (0.28 + 0.42 * arch);

        // If the curled backside wraps inside the page bounds, render mirrored ink bleed-through
        if (backUv.x >= 0.0 && backUv.x <= 1.0 && d > -r * 0.15) {
            float2 sampleBack = float2(clamp(backUv.x, 0.0, 1.0) * w, clamp(backUv.y, 0.0, 1.0) * h);
            half4 bleed = currentPage.eval(sampleBack);
            half3 paperShade = backsideColor.rgb * (0.90 + 0.16 * sin(theta));
            // Soft low-contrast mirrored ink bleed-through
            half3 withBleed = mix(paperShade, bleed.rgb, 0.14);
            half3 lit = mix(withBleed, half3(1.0), isDark > 0.5 ? ridge * 0.16 : ridge * 0.48);
            return half4(clamp(lit, half3(0.0), half3(1.0)), 1.0);
        }

        float2 sampleFront = float2(clamp(frontUv.x, 0.0, 1.0) * w, clamp(frontUv.y, 0.0, 1.0) * h);
        half4 frontTex = currentPage.eval(sampleFront);
        float creaseDarken = (1.0 - cos(theta)) * (isDark > 0.5 ? 0.36 : 0.14);
        half3 shaded = frontTex.rgb * (1.0 - creaseDarken) + half3(isDark > 0.5 ? ridge * 0.12 : ridge * 0.30);
        return half4(clamp(shaded, half3(0.0), half3(1.0)), 1.0);
    }

    // Region 3: Flat uncurled left half of the current page
    half4 flatCurrent = currentPage.eval(fragCoord);
    float approachShadow = exp(-abs(d + r) * 26.0) * (isDark > 0.5 ? 0.25 : 0.09) * arch;
    return half4(flatCurrent.rgb * (1.0 - approachShadow), 1.0);
}
"""

/**
 * Interactive 3D Page-Curl Host with 1:1 finger tracking, velocity flick spring release,
 * tap left/right 25% curved arc page turns, center 50% HUD toggle, and optional Slide mode.
 */
@Composable
fun PageCurlHost(
    pageIndex: Int,
    pageCount: Int,
    isCurlMode: Boolean,
    backsideColor: Color,
    isDark: Boolean,
    onPageChanged: (Int) -> Unit,
    onToggleHud: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable (targetIndex: Int) -> Unit
) {
    val scope = rememberCoroutineScope()
    val haptics = LocalHapticFeedback.current
    val curlProgress = remember { Animatable(0f) }
    val curlShader = remember { RuntimeShader(PAGE_CURL_AGSL) }

    var size by remember { mutableStateOf(IntSize(1080, 1920)) }
    var activeDirection by remember { mutableStateOf(0) } // +1 next, -1 prev, 0 idle
    var tiltAngleRad by remember { mutableFloatStateOf(0f) }

    fun triggerTurn(direction: Int) {
        val target = (pageIndex + direction).coerceIn(0, (pageCount - 1).coerceAtLeast(0))
        if (target == pageIndex || activeDirection != 0) return
        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        activeDirection = direction
        tiltAngleRad = if (direction > 0) 0.14f else -0.10f
        scope.launch {
            curlProgress.snapTo(0f)
            curlProgress.animateTo(
                targetValue = 1f,
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioNoBouncy,
                    stiffness = Spring.StiffnessMediumLow
                )
            )
            onPageChanged(target)
            activeDirection = 0
            curlProgress.snapTo(0f)
        }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .onSizeChanged { size = it }
            .pointerInput(pageIndex, pageCount, isCurlMode) {
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    val velocityTracker = VelocityTracker()
                    velocityTracker.addPosition(down.uptimeMillis, down.position)

                    var dragged = false
                    var dragDir = 0
                    val startX = down.position.x
                    val startY = down.position.y
                    val widthF = size.width.toFloat().coerceAtLeast(1f)
                    val heightF = size.height.toFloat().coerceAtLeast(1f)

                    while (true) {
                        val event = awaitPointerEvent()
                        val change = event.changes.firstOrNull { it.id == down.id } ?: break
                        if (!change.pressed) {
                            val velX = velocityTracker.calculateVelocity().x
                            if (!dragged) {
                                val relX = down.position.x / widthF
                                when {
                                    relX < 0.25f -> triggerTurn(-1)
                                    relX > 0.75f -> triggerTurn(1)
                                    else -> onToggleHud()
                                }
                            } else if (dragDir != 0) {
                                val currentP = curlProgress.value
                                val dirVel = if (dragDir > 0) -velX else velX
                                val shouldCommit = dirVel > 550f || (dirVel > -550f && currentP > 0.36f)
                                val targetIndex = (pageIndex + dragDir).coerceIn(0, (pageCount - 1).coerceAtLeast(0))

                                scope.launch {
                                    if (shouldCommit && targetIndex != pageIndex) {
                                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        curlProgress.animateTo(
                                            1f,
                                            animationSpec = spring(
                                                dampingRatio = Spring.DampingRatioNoBouncy,
                                                stiffness = Spring.StiffnessMedium
                                            )
                                        )
                                        onPageChanged(targetIndex)
                                    } else {
                                        curlProgress.animateTo(
                                            0f,
                                            animationSpec = spring(
                                                dampingRatio = Spring.DampingRatioLowBouncy,
                                                stiffness = Spring.StiffnessMediumLow
                                            )
                                        )
                                    }
                                    activeDirection = 0
                                    curlProgress.snapTo(0f)
                                }
                            }
                            break
                        }

                        velocityTracker.addPosition(change.uptimeMillis, change.position)
                        val dx = change.position.x - startX
                        val dy = change.position.y - startY

                        if (!dragged && (abs(dx) > 16f || abs(dy) > 16f)) {
                            dragged = true
                            dragDir = if (dx < 0f) 1 else -1
                            val target = pageIndex + dragDir
                            if (target in 0 until pageCount) {
                                activeDirection = dragDir
                            } else {
                                dragDir = 0
                            }
                        }

                        if (dragged && dragDir != 0) {
                            change.consume()
                            val p = (abs(dx) / (widthF * 0.85f)).coerceIn(0f, 0.995f)
                            tiltAngleRad = ((dy / heightF) * 0.42f).coerceIn(-0.35f, 0.35f)
                            scope.launch { curlProgress.snapTo(p) }
                        }
                    }
                }
            }
    ) {
        val nextIndex = if (activeDirection != 0) {
            (pageIndex + activeDirection).coerceIn(0, (pageCount - 1).coerceAtLeast(0))
        } else {
            pageIndex
        }

        // Underlying destination page
        Box(modifier = Modifier.fillMaxSize()) {
            content(nextIndex)
        }

        // Active curling or sliding foreground layer
        if (activeDirection != 0 || curlProgress.value > 0f) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        val p = curlProgress.value
                        if (isCurlMode) {
                            val normalizedP = if (activeDirection > 0) p else 1f - p
                            curlShader.setFloatUniform("resolution", size.width.toFloat(), size.height.toFloat())
                            curlShader.setFloatUniform("progress", normalizedP)
                            curlShader.setFloatUniform("cylinderRadius", 0.085f)
                            curlShader.setFloatUniform("tiltAngle", tiltAngleRad)
                            curlShader.setFloatUniform(
                                "backsideColor",
                                backsideColor.red,
                                backsideColor.green,
                                backsideColor.blue,
                                1f
                            )
                            curlShader.setFloatUniform("isDark", if (isDark) 1f else 0f)
                            renderEffect = RenderEffect
                                .createRuntimeShaderEffect(curlShader, "currentPage")
                                .asComposeRenderEffect()
                        } else {
                            val tx = if (activeDirection > 0) -p * size.width else -(1f - p) * size.width
                            translationX = tx
                        }
                    }
            ) {
                content(pageIndex)
            }
        }
    }
}
