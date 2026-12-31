package com.books.reader.ui.theme

import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.graphics.Shader
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * AGSL shader simulating subtle Liquid Glass chromatic edge refraction and
 * top-edge specular rim reflection on Android 13+ (API 33+).
 */
private const val LIQUID_GLASS_AGSL = """
uniform shader content;
uniform float2 resolution;
uniform float cornerRadius;
uniform float refractionStrength;
uniform float isDark;

float roundedBoxSdf(float2 p, float2 halfSize, float radius) {
    float2 q = abs(p) - halfSize + radius;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - radius;
}

half4 main(float2 fragCoord) {
    float2 center = resolution * 0.5;
    float2 local = fragCoord - center;
    float dist = roundedBoxSdf(local, center, cornerRadius);

    // Subtle rim band near the rounded boundary (0 at edge, 1 deep inside)
    float edgeMask = 1.0 - smoothstep(0.0, 26.0, -dist);
    float2 dir = length(local) > 0.001 ? normalize(local) : float2(0.0, 0.0);

    // Chromatic dispersion shift strongest at the curved outer bevel
    float shift = edgeMask * refractionStrength;
    half r = content.eval(clamp(fragCoord - dir * shift * 1.15, float2(0.0), resolution)).r;
    half g = content.eval(clamp(fragCoord - dir * shift * 0.45, float2(0.0), resolution)).g;
    half b = content.eval(clamp(fragCoord + dir * shift * 0.85, float2(0.0), resolution)).b;
    half a = content.eval(fragCoord).a;

    // Delicate top-edge specular highlight catching overhead ambient light
    float topLight = clamp(1.0 - fragCoord.y / max(resolution.y * 0.48, 1.0), 0.0, 1.0);
    float rimStroke = smoothstep(-2.4, -0.4, dist) * (1.0 - smoothstep(-0.4, 0.6, dist));
    float specular = rimStroke * (0.28 + 0.52 * topLight);

    half3 tint = isDark > 0.5 ? half3(0.09, 0.09, 0.11) : half3(0.985, 0.985, 0.98);
    half tintMix = isDark > 0.5 ? 0.56 : 0.64;
    half3 baseColor = mix(half3(r, g, b), tint, tintMix);
    half3 finalRgb = clamp(baseColor + half3(specular * 0.88), half3(0.0), half3(1.0));

    return half4(finalRgb, max(a, 0.86));
}
"""

/**
 * Reusable Liquid Glass chrome modifier combining:
 * 1. Hardware [RenderEffect.createBlurEffect] frosted backdrop blur (API 33+)
 * 2. Chained AGSL [RuntimeShader] with chromatic edge dispersion & specular rim highlight
 * 3. Crisp translucent hairline bevel for crisp separation over photography & book text
 */
fun Modifier.liquidGlass(
    shape: Shape = RoundedCornerShape(28.dp),
    blurRadiusDp: Dp = 22.dp,
    cornerRadiusDp: Dp = 28.dp,
    refractionPx: Float = 3.2f,
    isDark: Boolean = false
): Modifier = composed {
    val shader = rememberLiquidGlassShader()
    this
        .clip(shape)
        .graphicsLayer {
            val blurPx = blurRadiusDp.toPx().coerceAtLeast(1f)
            val cornerPx = cornerRadiusDp.toPx()
            val w = size.width.coerceAtLeast(1f)
            val h = size.height.coerceAtLeast(1f)

            val blurEffect = RenderEffect.createBlurEffect(
                blurPx,
                blurPx,
                Shader.TileMode.CLAMP
            )

            shader.setFloatUniform("resolution", w, h)
            shader.setFloatUniform("cornerRadius", cornerPx)
            shader.setFloatUniform("refractionStrength", refractionPx)
            shader.setFloatUniform("isDark", if (isDark) 1f else 0f)

            val shaderEffect = RenderEffect.createRuntimeShaderEffect(shader, "content")
            renderEffect = RenderEffect
                .createChainEffect(shaderEffect, blurEffect)
                .asComposeRenderEffect()
        }
        .drawWithCache {
            val strokePx = 1.dp.toPx()
            val radiusPx = cornerRadiusDp.toPx()
            val borderBrush = if (isDark) {
                Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.24f),
                        Color(0xFFAECBFF).copy(alpha = 0.12f),
                        Color.White.copy(alpha = 0.08f)
                    ),
                    start = Offset.Zero,
                    end = Offset(size.width, size.height)
                )
            } else {
                Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.92f),
                        Color(0xFFCDE2FF).copy(alpha = 0.42f),
                        Color(0xFFFFD8C8).copy(alpha = 0.26f),
                        Color.White.copy(alpha = 0.65f)
                    ),
                    start = Offset.Zero,
                    end = Offset(size.width, size.height)
                )
            }
            val fillTint = if (isDark) {
                Color(0xFF1A1A1E).copy(alpha = 0.54f)
            } else {
                Color(0xFFFCFCFA).copy(alpha = 0.66f)
            }

            onDrawWithContent {
                drawRoundRect(
                    color = fillTint,
                    size = Size(size.width, size.height),
                    cornerRadius = CornerRadius(radiusPx, radiusPx)
                )
                drawContent()
                drawRoundRect(
                    brush = borderBrush,
                    topLeft = Offset(strokePx / 2f, strokePx / 2f),
                    size = Size(size.width - strokePx, size.height - strokePx),
                    cornerRadius = CornerRadius(radiusPx, radiusPx),
                    style = Stroke(width = strokePx)
                )
            }
        }
}

private fun rememberLiquidGlassShader(): RuntimeShader = RuntimeShader(LIQUID_GLASS_AGSL)
