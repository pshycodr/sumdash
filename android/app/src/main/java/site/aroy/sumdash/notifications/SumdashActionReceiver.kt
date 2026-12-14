package site.aroy.sumdash.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.RemoteInput
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

class SumdashActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val notifId = intent.getIntExtra(NotificationBuilder.EXTRA_NOTIF_ID, -1)
        val typeId = intent.getStringExtra(NotificationBuilder.EXTRA_TYPE_ID) ?: ""
        val actionId = intent.getStringExtra(NotificationBuilder.EXTRA_ACTION_ID) ?: ""

        when (actionId) {
            "answer" -> handleQuestionAnswer(context, intent, notifId)
            "later", "remind_later" -> handleSnoozeLater(context, intent, notifId)
            "not_now" -> handlePauseSevenDays(context, notifId, typeId)
            "share" -> handleShareMilestone(context, intent, notifId)
            "dismiss" -> {
                if (typeId == "reminder") {
                    NotificationStore.incrementIgnoredReminder(context)
                }
            }
        }
    }

    private fun handleQuestionAnswer(context: Context, intent: Intent, notifId: Int) {
        val results = RemoteInput.getResultsFromIntent(intent)
        val rawInput = results?.getCharSequence(NotificationBuilder.REMOTE_INPUT_KEY)?.toString()?.trim() ?: ""
        val rawPayload = intent.getStringExtra(NotificationBuilder.EXTRA_PAYLOAD) ?: return
        val payload = try {
            JSONObject(rawPayload)
        } catch (_: Exception) {
            return
        }

        val data = payload.optJSONObject("data") ?: JSONObject()
        val prompt = data.optString("prompt", "17 × 8")
        val expected = data.optString("answer", "")
        val expectedDisplay = data.optString("expectedDisplay", expected)
        val isCorrect = rawInput.isNotEmpty() && rawInput.equals(expected, ignoreCase = true)

        data.put("replyCorrect", isCorrect)
        data.put("replyDisplay", "= $expectedDisplay")
        payload.put("data", data)
        payload.put("title", if (isCorrect) "Correct: $prompt = $expectedDisplay" else "Not quite: $prompt = $expectedDisplay")
        payload.put(
            "body",
            if (isCorrect) "Counted toward today's goal." else "You answered $rawInput. It will come back tomorrow.",
        )
        payload.put(
            "actions",
            JSONArray().put(
                JSONObject().apply {
                    put("id", "open")
                    put("title", "Open app")
                    put("route", "/")
                    put("background", false)
                },
            ),
        )
        NotificationBuilder.show(context, payload)

        val entry = JSONObject().apply {
            put("problemId", data.optString("problemId", ""))
            put("category", data.optString("category", "tables"))
            put("level", data.optInt("level", 1))
            put("prompt", prompt)
            put("expectedDisplay", expectedDisplay)
            put("userInput", rawInput)
            put("isCorrect", isCorrect)
            put("answeredAt", System.currentTimeMillis())
        }
        NotificationStore.addPendingQuestionAnswer(context, entry)
        SumdashNotificationsPlugin.emitQuestionAnswered(entry)
    }

    private fun handleSnoozeLater(context: Context, intent: Intent, notifId: Int) {
        if (notifId >= 0) {
            NotificationManagerCompat.from(context).cancel(notifId)
        }
        val rawPayload = intent.getStringExtra(NotificationBuilder.EXTRA_PAYLOAD) ?: return
        val payload = try {
            JSONObject(rawPayload)
        } catch (_: Exception) {
            return
        }
        val snoozedMs = adjustQuietHours(System.currentTimeMillis() + 90L * 60L * 1000L)
        payload.put("triggerAtMs", snoozedMs)
        SumdashAlarmScheduler.schedule(context, payload)
    }

    private fun handlePauseSevenDays(context: Context, notifId: Int, typeId: String) {
        if (notifId >= 0) {
            NotificationManagerCompat.from(context).cancel(notifId)
        }
        if (typeId.isNotEmpty()) {
            val until = System.currentTimeMillis() + 7L * 24L * 60L * 60L * 1000L
            NotificationStore.pauseTypeUntil(context, typeId, until)
        }
    }

    private fun handleShareMilestone(context: Context, intent: Intent, notifId: Int) {
        if (notifId >= 0) {
            NotificationManagerCompat.from(context).cancel(notifId)
        }
        val rawPayload = intent.getStringExtra(NotificationBuilder.EXTRA_PAYLOAD) ?: "{}"
        val payload = try {
            JSONObject(rawPayload)
        } catch (_: Exception) {
            JSONObject()
        }
        val title = payload.optString("title", "Sumdash milestone")
        val body = payload.optString("body", "")
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, "$title — $body")
        }
        val chooser = Intent.createChooser(shareIntent, "Share milestone").apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(chooser)
    }

    private fun adjustQuietHours(timeMs: Long): Long {
        val cal = Calendar.getInstance().apply { timeInMillis = timeMs }
        val mins = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        if (mins >= 21 * 60 + 30) {
            cal.add(Calendar.DAY_OF_YEAR, 1)
            cal.set(Calendar.HOUR_OF_DAY, 7)
            cal.set(Calendar.MINUTE, 0)
            cal.set(Calendar.SECOND, 0)
            cal.set(Calendar.MILLISECOND, 0)
            return cal.timeInMillis
        }
        if (mins < 7 * 60) {
            cal.set(Calendar.HOUR_OF_DAY, 7)
            cal.set(Calendar.MINUTE, 0)
            cal.set(Calendar.SECOND, 0)
            cal.set(Calendar.MILLISECOND, 0)
            return cal.timeInMillis
        }
        return timeMs
    }
}
