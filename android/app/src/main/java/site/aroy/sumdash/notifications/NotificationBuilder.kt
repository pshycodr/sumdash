package site.aroy.sumdash.notifications

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.RemoteInput
import org.json.JSONArray
import org.json.JSONObject
import site.aroy.sumdash.MainActivity
import site.aroy.sumdash.R

object NotificationBuilder {
    const val EXTRA_NOTIF_ID = "sumdash_notif_id"
    const val EXTRA_TYPE_ID = "sumdash_type_id"
    const val EXTRA_ACTION_ID = "sumdash_action_id"
    const val EXTRA_ROUTE = "sumdash_route"
    const val EXTRA_CATEGORY = "sumdash_category"
    const val EXTRA_PAYLOAD = "sumdash_payload"
    const val REMOTE_INPUT_KEY = "sumdash_question_reply"

    fun isDarkTheme(context: Context, payload: JSONObject): Boolean {
        return when (payload.optString("theme", "system")) {
            "dark" -> true
            "light" -> false
            else -> {
                val nightMode = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
                nightMode == Configuration.UI_MODE_NIGHT_YES
            }
        }
    }

    fun show(context: Context, payload: JSONObject) {
        NotificationChannels.ensureAll(context)
        val manager = NotificationManagerCompat.from(context)
        if (!manager.areNotificationsEnabled()) return

        val id = payload.optInt("id", 1001)
        val typeId = payload.optString("typeId", "reminder")
        val title = payload.optString("title", "Sumdash")
        val body = payload.optString("body", "")
        val channelId = NotificationChannels.channelIdFor(typeId)
        val dark = isDarkTheme(context, payload)
        val accent = Color.parseColor(if (dark) "#b8c4ff" else "#1d2c87")

        val data = payload.optJSONObject("data") ?: JSONObject()
        val tileStyle = payload.optString("tileStyle", "")
        val tileText = payload.optString("tileText", "+")
        val tileBmp = PosterRenderer.renderTile(context, tileStyle, tileText)
        val posterBmp = PosterRenderer.renderPoster(context, typeId, data, dark)
        PosterRenderer.savePosterPng(context, id, typeId, posterBmp)

        val route = payload.optString("route", "/")
        val category = payload.optString("category", "")
        val openIntent = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_MAIN
            addCategory(Intent.CATEGORY_LAUNCHER)
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_NOTIF_ID, id)
            putExtra(EXTRA_TYPE_ID, typeId)
            putExtra(EXTRA_ACTION_ID, "open")
            putExtra(EXTRA_ROUTE, route)
            putExtra(EXTRA_CATEGORY, category)
        }
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
        val contentPi = PendingIntent.getActivity(context, id, openIntent, piFlags)

        val ongoing = payload.optBoolean("ongoing", false)
        val builder = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_stat_sumdash)
            .setColor(accent)
            .setLargeIcon(tileBmp)
            .setContentTitle(title)
            .setContentText(body)
            .setContentIntent(contentPi)
            .setAutoCancel(!ongoing)
            .setOngoing(ongoing)
            .setOnlyAlertOnce(typeId == "goal" || payload.optBoolean("onlyAlertOnce", false))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setStyle(
                NotificationCompat.BigPictureStyle()
                    .bigPicture(posterBmp)
                    .bigLargeIcon(null as android.graphics.Bitmap?)
                    .setSummaryText(body),
            )

        if (typeId == "streak" && payload.has("chronometerWhen")) {
            val targetMs = payload.optLong("chronometerWhen", 0L)
            if (targetMs > System.currentTimeMillis()) {
                builder.setWhen(targetMs)
                builder.setShowWhen(true)
                builder.setUsesChronometer(true)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    builder.setChronometerCountDown(true)
                }
            }
        }

        val actions = payload.optJSONArray("actions") ?: JSONArray()
        for (i in 0 until actions.length()) {
            val act = actions.optJSONObject(i) ?: continue
            val actId = act.optString("id", "")
            val actTitle = act.optString("title", "")
            val actRoute = act.optString("route", route)
            val isInput = act.optBoolean("input", false)
            val isBg = act.optBoolean("background", false) || isInput

            val actPi = if (isBg) {
                val bgIntent = Intent(context, SumdashActionReceiver::class.java).apply {
                    action = "site.aroy.sumdash.NOTIF_ACTION_$actId"
                    putExtra(EXTRA_NOTIF_ID, id)
                    putExtra(EXTRA_TYPE_ID, typeId)
                    putExtra(EXTRA_ACTION_ID, actId)
                    putExtra(EXTRA_ROUTE, actRoute)
                    putExtra(EXTRA_CATEGORY, category)
                    putExtra(EXTRA_PAYLOAD, payload.toString())
                }
                PendingIntent.getBroadcast(context, id * 10 + i + 1, bgIntent, piFlags)
            } else {
                val fgIntent = Intent(context, MainActivity::class.java).apply {
                    action = Intent.ACTION_MAIN
                    addCategory(Intent.CATEGORY_LAUNCHER)
                    flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                    putExtra(EXTRA_NOTIF_ID, id)
                    putExtra(EXTRA_TYPE_ID, typeId)
                    putExtra(EXTRA_ACTION_ID, actId)
                    putExtra(EXTRA_ROUTE, actRoute)
                    putExtra(EXTRA_CATEGORY, category)
                }
                PendingIntent.getActivity(context, id * 10 + i + 1, fgIntent, piFlags)
            }

            val actionBuilder = NotificationCompat.Action.Builder(0, actTitle, actPi)
            if (isInput) {
                val remoteInput = RemoteInput.Builder(REMOTE_INPUT_KEY)
                    .setLabel("Type your answer")
                    .build()
                actionBuilder.addRemoteInput(remoteInput)
            }
            builder.addAction(actionBuilder.build())
        }

        if (!ongoing) {
            val dismissIntent = Intent(context, SumdashActionReceiver::class.java).apply {
                action = "site.aroy.sumdash.NOTIF_DISMISS"
                putExtra(EXTRA_NOTIF_ID, id)
                putExtra(EXTRA_TYPE_ID, typeId)
                putExtra(EXTRA_ACTION_ID, "dismiss")
            }
            val delFlags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            val deletePi = PendingIntent.getBroadcast(context, id * 10 + 9, dismissIntent, delFlags)
            builder.setDeleteIntent(deletePi)
        }

        try {
            manager.notify(id, builder.build())
        } catch (_: SecurityException) {
        }
    }
}
