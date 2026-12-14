package site.aroy.sumdash.notifications

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import androidx.core.graphics.PathParser
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import kotlin.math.min

object PosterRenderer {
    const val POSTER_WIDTH = 1032
    const val POSTER_HEIGHT = 516
    const val TILE_SIZE = 144
    private const val SCALE = 3f
    private const val GRID_DP = 18f
    private const val MAX_CACHE_AGE_MS = 3L * 24L * 60L * 60L * 1000L

    private var kalamFont: Typeface? = null
    private var groteskFont: Typeface? = null

    private fun getKalam(context: Context): Typeface {
        return kalamFont ?: Typeface.createFromAsset(context.assets, "fonts/kalam-700.ttf").also {
            kalamFont = it
        }
    }

    private fun getGrotesk(context: Context): Typeface {
        return groteskFont ?: Typeface.createFromAsset(context.assets, "fonts/schibsted-grotesk.ttf").also {
            groteskFont = it
        }
    }

    private data class Palette(
        val bg: Int,
        val fg: Int,
        val soft: Int,
        val acc: Int,
        val hi: Int,
        val rule: Int,
        val soft2: Int,
    )

    private fun paletteFor(colorway: String, dark: Boolean): Palette {
        return when (colorway) {
            "ink" -> Palette(
                bg = Color.parseColor("#1d2c87"),
                fg = Color.parseColor("#ffffff"),
                soft = Color.parseColor("#b4c0f7"),
                acc = Color.parseColor("#ffe359"),
                hi = Color.parseColor("#ffe359"),
                rule = Color.argb(26, 255, 255, 255),
                soft2 = Color.argb(36, 255, 255, 255),
            )
            "marker" -> Palette(
                bg = Color.parseColor("#ffe359"),
                fg = Color.parseColor("#1d2c87"),
                soft = Color.parseColor("#6a5d10"),
                acc = Color.parseColor("#d63426"),
                hi = Color.parseColor("#ffffff"),
                rule = Color.argb(31, 29, 44, 135),
                soft2 = Color.argb(26, 29, 44, 135),
            )
            else -> if (dark) {
                Palette(
                    bg = Color.parseColor("#10162b"),
                    fg = Color.parseColor("#e3e9ff"),
                    soft = Color.parseColor("#a3aed6"),
                    acc = Color.parseColor("#ff7f72"),
                    hi = Color.parseColor("#ffe359"),
                    rule = Color.parseColor("#1d2848"),
                    soft2 = Color.parseColor("#1b2542"),
                )
            } else {
                Palette(
                    bg = Color.parseColor("#fbfcff"),
                    fg = Color.parseColor("#1d2c87"),
                    soft = Color.parseColor("#55608c"),
                    acc = Color.parseColor("#d63426"),
                    hi = Color.parseColor("#ffe359"),
                    rule = Color.parseColor("#dde7f7"),
                    soft2 = Color.parseColor("#e6ecff"),
                )
            }
        }
    }

    private fun drawGridBackground(canvas: Canvas, pal: Palette) {
        canvas.drawColor(pal.bg)
        val gridPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = pal.rule
            strokeWidth = 1f * SCALE * 0.5f
        }
        val step = GRID_DP * SCALE
        var x = step - 1f * SCALE
        while (x < POSTER_WIDTH) {
            canvas.drawLine(x, 0f, x, POSTER_HEIGHT.toFloat(), gridPaint)
            x += step
        }
        var y = step - 1f * SCALE
        while (y < POSTER_HEIGHT) {
            canvas.drawLine(0f, y, POSTER_WIDTH.toFloat(), y, gridPaint)
            y += step
        }
    }

    private fun scaledSvgPath(
        pathData: String,
        vbW: Float,
        vbH: Float,
        left: Float,
        top: Float,
        width: Float,
        height: Float,
    ): Path {
        val raw = PathParser.createPathFromPathData(pathData)
        val matrix = Matrix()
        matrix.setScale(width / vbW, height / vbH)
        matrix.postTranslate(left, top)
        val out = Path()
        raw.transform(matrix, out)
        return out
    }

    private fun drawMarkCircle(canvas: Canvas, left: Float, top: Float, w: Float, h: Float, color: Int, strokeDp: Float) {
        val path = scaledSvgPath(
            "M16 56 C 6 28, 40 8, 70 8 C 100 8, 118 30, 110 52 C 102 74, 66 80, 40 74 C 16 68, 8 52, 14 36",
            120f,
            84f,
            left,
            top,
            w,
            h,
        )
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            this.color = color
            strokeWidth = strokeDp * SCALE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        canvas.drawPath(path, paint)
    }

    private fun drawMarkTick(canvas: Canvas, left: Float, top: Float, sizeDp: Float, color: Int, strokeDp: Float) {
        val w = sizeDp * SCALE
        val h = sizeDp * 0.88f * SCALE
        val path = scaledSvgPath("M6 30 L24 48 L58 8", 64f, 56f, left, top, w, h)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            this.color = color
            strokeWidth = strokeDp * SCALE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        canvas.drawPath(path, paint)
    }

    private fun drawMarkCross(canvas: Canvas, left: Float, top: Float, sizeDp: Float, color: Int, strokeDp: Float) {
        val s = sizeDp * SCALE
        val path = scaledSvgPath("M8 8 L48 48 M48 8 L8 48", 56f, 56f, left, top, s, s)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            this.color = color
            strokeWidth = strokeDp * SCALE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        canvas.drawPath(path, paint)
    }

    private fun drawMarkWave(canvas: Canvas, left: Float, top: Float, wDp: Float, color: Int, strokeDp: Float) {
        val path = scaledSvgPath(
            "M2 6 C 12 1, 18 9, 28 5 S 46 2, 56 6 S 78 9, 98 3",
            100f,
            10f,
            left,
            top,
            wDp * SCALE,
            10f * SCALE,
        )
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            this.color = color
            strokeWidth = strokeDp * SCALE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        canvas.drawPath(path, paint)
    }

    private fun drawMarkCurl(canvas: Canvas, left: Float, top: Float, wDp: Float, hDp: Float, color: Int) {
        val path = scaledSvgPath(
            "M36 4 C 26 3, 12 8, 6 24 M6 24 L5 13 M6 24 L16 21",
            40f,
            30f,
            left,
            top,
            wDp * SCALE,
            hDp * SCALE,
        )
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            this.color = color
            strokeWidth = 2.8f * SCALE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        canvas.drawPath(path, paint)
    }

    private fun lblPaint(context: Context, color: Int, sizeSp: Float = 13f): Paint {
        return Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = Typeface.create(getGrotesk(context), Typeface.BOLD)
            this.color = color
            textSize = sizeSp * SCALE
        }
    }

    private fun handPaint(context: Context, color: Int, sizeSp: Float): Paint {
        return Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = getKalam(context)
            this.color = color
            textSize = sizeSp * SCALE
        }
    }

    private fun drawBaselineText(canvas: Canvas, text: String, x: Float, topY: Float, paint: Paint) {
        val fm = paint.fontMetrics
        canvas.drawText(text, x, topY - fm.ascent, paint)
    }

    fun renderTile(context: Context, tileStyle: String, tileText: String): Bitmap {
        val bmp = Bitmap.createBitmap(TILE_SIZE, TILE_SIZE, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val s = TILE_SIZE.toFloat()
        val rect = RectF(0f, 0f, s, s)
        val radius = 12f * SCALE

        val bg = when (tileStyle) {
            "y" -> Color.parseColor("#ffe359")
            "b" -> Color.parseColor("#1d2c87")
            else -> Color.parseColor("#fbfcff")
        }
        val fg = when (tileStyle) {
            "b" -> Color.parseColor("#ffffff")
            "r" -> Color.parseColor("#d63426")
            else -> Color.parseColor("#1d2c87")
        }
        val border = if (tileStyle == "r") Color.parseColor("#d63426") else Color.parseColor("#1d2c87")

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = bg }
        canvas.drawRoundRect(rect, radius, radius, fillPaint)

        if (tileStyle != "y" && tileStyle != "b") {
            val gridPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#dde7f7")
                strokeWidth = 1f * SCALE
            }
            val step = 8f * SCALE
            var p = step
            while (p < s) {
                canvas.drawLine(p, 0f, p, s, gridPaint)
                canvas.drawLine(0f, p, s, p, gridPaint)
                p += step
            }
        }

        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = border
            strokeWidth = 2.5f * SCALE
        }
        val inset = 1.5f * SCALE
        canvas.drawRoundRect(RectF(inset, inset, s - inset, s - inset), radius, radius, strokePaint)

        val sizeSp = if (tileText.length > 2) 17f else 26f
        val tp = handPaint(context, fg, sizeSp).apply { textAlign = Paint.Align.CENTER }
        val fm = tp.fontMetrics
        val baseline = s / 2f - (fm.ascent + fm.descent) / 2f
        canvas.drawText(tileText, s / 2f, baseline, tp)
        return bmp
    }

    fun renderPoster(context: Context, typeId: String, data: JSONObject, dark: Boolean): Bitmap {
        return when (typeId) {
            "reminder" -> renderReminderPoster(context, data, dark)
            "streak" -> renderStreakPoster(context, data, dark)
            "question" -> renderQuestionPoster(context, data, dark)
            "goal" -> renderGoalPoster(context, data, dark)
            "done" -> renderDonePoster(context, data, dark)
            "milestone" -> renderMilestonePoster(context, data, dark)
            "best" -> renderBestPoster(context, data, dark)
            "week" -> renderWeekPoster(context, data, dark)
            "back" -> renderBackPoster(context, data, dark)
            "level" -> renderLevelPoster(context, data, dark)
            "trick" -> renderTrickPoster(context, data, dark)
            "master" -> renderMasterPoster(context, data, dark)
            else -> renderReminderPoster(context, data, dark)
        }
    }

    fun renderReminderPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("marker", dark)
        drawGridBackground(canvas, pal)

        val glyph = data.optString("glyph", "×")
        val bigPaint = handPaint(context, pal.fg, 220f).apply {
            alpha = 242
            textAlign = Paint.Align.RIGHT
        }
        drawBaselineText(canvas, glyph, POSTER_WIDTH - 12f * SCALE, -34f * SCALE, bigPaint)

        drawBaselineText(canvas, "Today's sheet", 18f * SCALE, 18f * SCALE, lblPaint(context, pal.soft))

        val title = data.optString("posterTitle", "Tables 11–19")
        val titlePaint = lblPaint(context, pal.fg, 28f)
        drawBaselineText(canvas, title, 18f * SCALE, 92f * SCALE, titlePaint)

        val remaining = data.optInt("remaining", 6)
        val sub = if (remaining > 0) "$remaining answers to go" else "Ready to practise"
        drawBaselineText(canvas, sub, 18f * SCALE, 132f * SCALE, handPaint(context, pal.acc, 20f))
        return bmp
    }

    fun renderStreakPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("ink", dark)
        drawGridBackground(canvas, pal)

        val streak = data.optInt("streak", 13)
        val countdown = data.optString("countdown", "2:41:07")
        val progress = data.optDouble("progress", 0.88).toFloat().coerceIn(0f, 1f)

        drawBaselineText(canvas, "Streak", 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))
        drawBaselineText(canvas, streak.toString(), 12f * SCALE, 24f * SCALE, handPaint(context, pal.hi, 96f))

        val rightLbl = lblPaint(context, pal.soft).apply { textAlign = Paint.Align.RIGHT }
        drawBaselineText(canvas, "time left today", POSTER_WIDTH - 20f * SCALE, 20f * SCALE, rightLbl)

        val cdPaint = handPaint(context, pal.fg, 44f).apply { textAlign = Paint.Align.RIGHT }
        drawBaselineText(canvas, countdown, POSTER_WIDTH - 18f * SCALE, 40f * SCALE, cdPaint)

        canvas.save()
        canvas.rotate(-3f, POSTER_WIDTH - 60f * SCALE, 108f * SCALE)
        val notePaint = handPaint(context, pal.soft, 19f).apply { textAlign = Paint.Align.RIGHT }
        drawBaselineText(canvas, "do not break it", POSTER_WIDTH - 20f * SCALE, 98f * SCALE, notePaint)
        canvas.restore()

        val barTop = POSTER_HEIGHT - 20f * SCALE
        val barLeft = 18f * SCALE
        val barRight = POSTER_WIDTH - 18f * SCALE
        val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(41, 255, 255, 255) }
        canvas.drawRoundRect(RectF(barLeft, barTop, barRight, barTop + 6f * SCALE), 3f * SCALE, 3f * SCALE, trackPaint)
        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.hi }
        canvas.drawRoundRect(
            RectF(barLeft, barTop, barLeft + (barRight - barLeft) * progress, barTop + 6f * SCALE),
            3f * SCALE,
            3f * SCALE,
            fillPaint,
        )
        return bmp
    }

    fun renderQuestionPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("paper", dark)
        drawGridBackground(canvas, pal)

        drawBaselineText(canvas, "Question of the day", 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))

        val prompt = data.optString("prompt", "17 × 8")
        val qPaint = handPaint(context, pal.fg, 68f).apply { textAlign = Paint.Align.CENTER }
        drawBaselineText(canvas, prompt, POSTER_WIDTH / 2f, 34f * SCALE, qPaint)

        val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.fg }
        canvas.drawRoundRect(
            RectF(96f * SCALE, 122f * SCALE, POSTER_WIDTH - 96f * SCALE, 125f * SCALE),
            1.5f * SCALE,
            1.5f * SCALE,
            linePaint,
        )

        val replyText = data.optString("replyDisplay", "= ?")
        val replyColor = if (data.has("replyCorrect")) pal.fg else pal.acc
        val rPaint = handPaint(context, replyColor, 38f).apply { textAlign = Paint.Align.CENTER }
        drawBaselineText(canvas, replyText, POSTER_WIDTH / 2f, 128f * SCALE, rPaint)

        if (data.has("replyCorrect")) {
            if (data.optBoolean("replyCorrect")) {
                drawMarkTick(canvas, POSTER_WIDTH - 82f * SCALE, 26f * SCALE, 56f, pal.acc, 8f)
            } else {
                drawMarkCross(canvas, POSTER_WIDTH - 72f * SCALE, 26f * SCALE, 46f, pal.acc, 7f)
            }
        }
        return bmp
    }

    fun renderGoalPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("paper", dark)
        drawGridBackground(canvas, pal)

        val answered = data.optInt("answered", 14)
        val goal = data.optInt("goal", 20).coerceAtLeast(1)
        val remaining = (goal - answered).coerceAtLeast(0)

        drawBaselineText(canvas, "Today", 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))
        drawBaselineText(canvas, answered.toString(), 14f * SCALE, 26f * SCALE, handPaint(context, pal.fg, 82f))
        drawBaselineText(canvas, "/$goal", 96f * SCALE, 62f * SCALE, handPaint(context, pal.soft, 26f))
        drawBaselineText(canvas, "$remaining to go", 18f * SCALE, 134f * SCALE, handPaint(context, pal.acc, 20f))

        val totalSquares = min(goal, 20)
        val filledSquares = ((answered.toFloat() / goal.toFloat()) * totalSquares).toInt().coerceIn(0, totalSquares)
        val sqPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        for (i in 0 until totalSquares) {
            val left = (156f + (i % 5) * 34f) * SCALE
            val top = (22f + (i / 5) * 34f) * SCALE
            val size = 28f * SCALE
            sqPaint.color = if (i < filledSquares) pal.fg else pal.soft2
            canvas.drawRoundRect(RectF(left, top, left + size, top + size), 9f * SCALE, 9f * SCALE, sqPaint)
        }
        return bmp
    }

    fun renderDonePoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("marker", dark)
        drawGridBackground(canvas, pal)

        val answered = data.optInt("answered", 20)
        val goal = data.optInt("goal", 20)
        val streak = data.optInt("streak", 14)

        canvas.save()
        canvas.rotate(-4f, 117f * SCALE, 86f * SCALE)
        drawMarkCircle(canvas, 22f * SCALE, 30f * SCALE, 190f * SCALE, 112f * SCALE, pal.acc, 4.2f)
        val scorePaint = handPaint(context, pal.acc, 58f).apply { textAlign = Paint.Align.CENTER }
        drawBaselineText(canvas, "$answered/$goal", 117f * SCALE, 48f * SCALE, scorePaint)
        canvas.restore()

        canvas.save()
        canvas.rotate(3f, POSTER_WIDTH - 54f * SCALE, 54f * SCALE)
        val donePaint = handPaint(context, pal.fg, 30f).apply { textAlign = Paint.Align.RIGHT }
        drawBaselineText(canvas, "Done!", POSTER_WIDTH - 22f * SCALE, 38f * SCALE, donePaint)
        canvas.restore()

        drawMarkTick(canvas, POSTER_WIDTH - 86f * SCALE, 84f * SCALE, 64f, pal.fg, 8f)
        drawBaselineText(canvas, "Streak $streak days", 22f * SCALE, 140f * SCALE, lblPaint(context, pal.soft))
        return bmp
    }

    fun renderMilestonePoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("ink", dark)
        drawGridBackground(canvas, pal)

        val days = data.optInt("streak", 30)
        val sub = data.optString("posterSub", "0.9 s faster than day 1")

        drawBaselineText(canvas, days.toString(), 8f * SCALE, 4f * SCALE, handPaint(context, pal.hi, 138f))
        drawBaselineText(canvas, "days", 190f * SCALE, 34f * SCALE, handPaint(context, pal.fg, 26f))
        drawBaselineText(canvas, "in a row", 190f * SCALE, 62f * SCALE, handPaint(context, pal.fg, 26f))
        drawMarkWave(canvas, 192f * SCALE, 100f * SCALE, 120f, pal.hi, 3f)
        drawBaselineText(canvas, sub, 192f * SCALE, 138f * SCALE, lblPaint(context, pal.soft))
        return bmp
    }

    fun renderBestPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("paper", dark)
        drawGridBackground(canvas, pal)

        val category = data.optString("categoryName", "Tables 11–19")
        val secText = data.optString("bestSec", "2.8")

        drawBaselineText(canvas, category, 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))
        drawBaselineText(canvas, secText, 12f * SCALE, 24f * SCALE, handPaint(context, pal.fg, 96f))
        drawBaselineText(canvas, "s", 142f * SCALE, 80f * SCALE, lblPaint(context, pal.soft, 24f))

        val ovalLeft = 14f * SCALE
        val ovalTop = 124f * SCALE
        val ovalW = 128f * SCALE
        val ovalH = 38f * SCALE
        val ovalCx = ovalLeft + ovalW / 2f
        val ovalCy = ovalTop + ovalH / 2f

        canvas.save()
        canvas.rotate(-3f, ovalCx, ovalCy)
        drawMarkCircle(canvas, ovalLeft, ovalTop, ovalW, ovalH, pal.acc, 3f)
        val bestPaint = handPaint(context, pal.acc, 20f).apply { textAlign = Paint.Align.CENTER }
        val fm = bestPaint.fontMetrics
        canvas.drawText("best yet", ovalCx, ovalCy - (fm.ascent + fm.descent) / 2f, bestPaint)
        canvas.restore()

        val axisLeft = 192f * SCALE
        val axisTop = 28f * SCALE
        val axisRight = 328f * SCALE
        val axisBottom = 138f * SCALE
        val axisPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = pal.soft
            strokeWidth = 2f * SCALE
            strokeCap = Paint.Cap.ROUND
        }
        val guidePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = Color.argb(45, Color.red(pal.soft), Color.green(pal.soft), Color.blue(pal.soft))
            strokeWidth = 1f * SCALE
        }
        for (frac in listOf(0.25f, 0.5f, 0.75f)) {
            val gy = axisTop + (axisBottom - axisTop) * frac
            canvas.drawLine(axisLeft, gy, axisRight, gy, guidePaint)
        }
        canvas.drawLine(axisLeft, axisTop, axisLeft, axisBottom, axisPaint)
        canvas.drawLine(axisLeft, axisBottom, axisRight, axisBottom, axisPaint)

        drawBaselineText(canvas, "sec", axisLeft - 2f * SCALE, 12f * SCALE, lblPaint(context, pal.soft, 10f))
        val runsLbl = lblPaint(context, pal.soft, 10f).apply { textAlign = Paint.Align.RIGHT }
        drawBaselineText(canvas, "sheets", axisRight, axisBottom + 5f * SCALE, runsLbl)

        val points = listOf(
            Pair(axisLeft + 14f * SCALE, axisTop + 16f * SCALE),
            Pair(axisLeft + 40f * SCALE, axisTop + 28f * SCALE),
            Pair(axisLeft + 66f * SCALE, axisTop + 40f * SCALE),
            Pair(axisLeft + 92f * SCALE, axisTop + 48f * SCALE),
            Pair(axisLeft + 118f * SCALE, axisTop + 88f * SCALE),
        )
        val linePath = Path().apply {
            moveTo(points[0].first, points[0].second)
            for (i in 1 until points.size) {
                lineTo(points[i].first, points[i].second)
            }
        }
        val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = pal.fg
            strokeWidth = 4f * SCALE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        canvas.drawPath(linePath, linePaint)

        val ptDotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.fg }
        for (i in 0 until points.size - 1) {
            canvas.drawCircle(points[i].first, points[i].second, 3.5f * SCALE, ptDotPaint)
        }

        val cx = points.last().first
        val cy = points.last().second
        val dotFill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.hi }
        val dotStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = pal.fg
            strokeWidth = 3f * SCALE
        }
        canvas.drawCircle(cx, cy, 9f * SCALE, dotFill)
        canvas.drawCircle(cx, cy, 9f * SCALE, dotStroke)
        return bmp
    }

    fun renderWeekPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("paper", dark)
        drawGridBackground(canvas, pal)

        val total = data.optInt("answers", 84)
        val acc = data.optInt("accuracy", 94)
        val delta = data.optInt("delta", 12)
        val bars = data.optJSONArray("bars") ?: JSONArray(listOf(52, 78, 44, 38, 60, 0, 66))
        val bestIdx = data.optInt("bestIdx", 1)
        val dayLabels = listOf("M", "T", "W", "T", "F", "S", "S")

        drawBaselineText(canvas, "This week", 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))
        drawBaselineText(canvas, total.toString(), 14f * SCALE, 28f * SCALE, handPaint(context, pal.fg, 80f))
        drawBaselineText(canvas, "answers, $acc% right", 16f * SCALE, 114f * SCALE, lblPaint(context, pal.soft))

        val sign = if (delta >= 0) "+" else ""
        val chipPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.hi }
        canvas.drawRoundRect(RectF(16f * SCALE, 136f * SCALE, 142f * SCALE, 158f * SCALE), 11f * SCALE, 11f * SCALE, chipPaint)
        drawBaselineText(
            canvas,
            "$sign$delta on last week",
            24f * SCALE,
            140f * SCALE,
            lblPaint(context, Color.parseColor("#1d2c87"), 12f),
        )

        val barPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        val lblP = lblPaint(context, pal.soft, 11f).apply { textAlign = Paint.Align.CENTER }
        for (i in 0 until 7) {
            val hDp = bars.optInt(i, 0).coerceIn(0, 82).toFloat()
            val left = (156f + i * 25f) * SCALE
            val w = 19f * SCALE
            val bottom = POSTER_HEIGHT - 34f * SCALE
            if (hDp > 0f) {
                barPaint.color = pal.fg
                barPaint.alpha = if (i == bestIdx) 255 else 217
                canvas.drawRoundRect(RectF(left, bottom - hDp * SCALE, left + w, bottom), 6f * SCALE, 6f * SCALE, barPaint)
            }
            drawBaselineText(canvas, dayLabels[i], left + w / 2f, POSTER_HEIGHT - 26f * SCALE, lblP)
        }
        return bmp
    }

    fun renderBackPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("ink", dark)
        drawGridBackground(canvas, pal)

        val daysAway = data.optInt("daysAway", 3)
        drawBaselineText(canvas, "Last sheet", 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))
        drawBaselineText(canvas, daysAway.toString(), 12f * SCALE, 24f * SCALE, handPaint(context, pal.fg, 92f))
        drawBaselineText(canvas, "days ago", 76f * SCALE, 66f * SCALE, lblPaint(context, pal.fg, 24f))

        val sqPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        val onCount = daysAway.coerceIn(0, 7)
        for (i in 0 until 7) {
            val left = (20f + i * 44f) * SCALE
            val top = 126f * SCALE
            sqPaint.color = if (i < onCount) pal.fg else pal.soft2
            canvas.drawRoundRect(RectF(left, top, left + 36f * SCALE, top + 28f * SCALE), 8f * SCALE, 8f * SCALE, sqPaint)
        }

        canvas.save()
        canvas.rotate(-4f, 260f * SCALE, 96f * SCALE)
        drawBaselineText(canvas, "start again", 230f * SCALE, 86f * SCALE, handPaint(context, pal.hi, 19f))
        canvas.restore()
        drawMarkCurl(canvas, 300f * SCALE, 112f * SCALE, 26f, 20f, pal.hi)
        return bmp
    }

    fun renderLevelPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("marker", dark)
        drawGridBackground(canvas, pal)

        val glyph = data.optString("glyph", "x²")
        val bigPaint = handPaint(context, pal.fg, 190f).apply { textAlign = Paint.Align.RIGHT }
        drawBaselineText(canvas, glyph, POSTER_WIDTH - 6f * SCALE, -24f * SCALE, bigPaint)

        val scoreText = data.optString("scoreText", "19 of 20 right")
        val nextName = data.optString("nextCategory", "Algebra")
        drawBaselineText(canvas, scoreText, 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))
        drawBaselineText(canvas, "Ready for", 18f * SCALE, 88f * SCALE, lblPaint(context, pal.fg, 28f))
        drawBaselineText(canvas, "$nextName?", 18f * SCALE, 120f * SCALE, lblPaint(context, pal.fg, 28f))
        return bmp
    }

    fun renderTrickPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("paper", dark)
        drawGridBackground(canvas, pal)

        val expr = data.optString("trickExpr", "35²")
        val step1 = data.optString("trickStep1", "1) 3 × (3+1) = 12")
        val step1Val = data.optString("trickStep1Val", "")
        val step2 = data.optString("trickStep2", "2) 5² = 25 → join")
        val answer = data.optString("trickAnswer", "1225")

        drawBaselineText(canvas, "Trick of the day", 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))
        drawBaselineText(canvas, expr, 16f * SCALE, 42f * SCALE, handPaint(context, pal.fg, 60f))
        drawBaselineText(canvas, "→", 136f * SCALE, 56f * SCALE, handPaint(context, pal.soft, 26f))
        drawBaselineText(canvas, step1, 174f * SCALE, 34f * SCALE, handPaint(context, pal.fg, 19f))
        if (step1Val.isNotEmpty() && !step1.contains("=")) {
            drawBaselineText(canvas, step1Val, 278f * SCALE, 30f * SCALE, handPaint(context, pal.fg, 24f))
        }
        drawBaselineText(canvas, step2, 174f * SCALE, 66f * SCALE, handPaint(context, pal.soft, 19f))

        val hiPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.hi }
        canvas.drawRect(174f * SCALE, 128f * SCALE, 308f * SCALE, 152f * SCALE, hiPaint)
        drawBaselineText(canvas, answer, 180f * SCALE, 102f * SCALE, handPaint(context, pal.fg, 46f))
        return bmp
    }

    fun renderMasterPoster(context: Context, data: JSONObject, dark: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(POSTER_WIDTH, POSTER_HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val pal = paletteFor("ink", dark)
        drawGridBackground(canvas, pal)

        val badge = data.optString("masterBadge", "Tables, done!")
        drawBaselineText(canvas, "Mastery", 18f * SCALE, 16f * SCALE, lblPaint(context, pal.soft))
        drawBaselineText(canvas, "100%", 12f * SCALE, 34f * SCALE, handPaint(context, pal.hi, 76f))

        val barPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.hi }
        for (i in 0 until 20) {
            val left = (18f + i * 16.3f) * SCALE
            val top = 130f * SCALE
            canvas.drawRoundRect(RectF(left, top, left + 12f * SCALE, top + 28f * SCALE), 4f * SCALE, 4f * SCALE, barPaint)
        }

        canvas.save()
        canvas.rotate(-5f, POSTER_WIDTH - 64f * SCALE, 50f * SCALE)
        val notePaint = handPaint(context, pal.fg, 21f).apply { textAlign = Paint.Align.RIGHT }
        drawBaselineText(canvas, badge, POSTER_WIDTH - 16f * SCALE, 40f * SCALE, notePaint)
        canvas.restore()
        return bmp
    }

    fun savePosterPng(context: Context, id: Int, typeId: String, bitmap: Bitmap): File {
        val dir = File(context.cacheDir, "sumdash-posters").apply { mkdirs() }
        cleanupOldPosters(dir)
        val file = File(dir, "poster_${typeId}_${id}.png")
        FileOutputStream(file).use { out ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
        }
        return file
    }

    fun cleanupOldPosters(dir: File) {
        val cutoff = System.currentTimeMillis() - MAX_CACHE_AGE_MS
        dir.listFiles()?.forEach { file ->
            if (file.isFile && file.lastModified() < cutoff) {
                file.delete()
            }
        }
    }
}
