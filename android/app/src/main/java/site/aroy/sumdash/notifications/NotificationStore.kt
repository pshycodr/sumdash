package site.aroy.sumdash.notifications

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object NotificationStore {
    private const val PREFS_NAME = "sumdash_notifications_store"
    private const val KEY_SCHEDULED = "scheduled_items"
    private const val KEY_PENDING_ANSWERS = "pending_question_answers"
    private const val KEY_PAUSED_TYPES = "paused_types"
    private const val KEY_IGNORED_STREAK = "ignored_reminder_streak"
    private const val KEY_EVERY_OTHER_DAY = "every_other_day_active"
    private const val KEY_IGNORED_NOTICE_PENDING = "ignored_notice_pending"

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun saveScheduledItem(context: Context, item: JSONObject) {
        val id = item.optInt("id", -1)
        if (id < 0) return
        val map = loadScheduledMap(context)
        map.put(id.toString(), item)
        prefs(context).edit().putString(KEY_SCHEDULED, map.toString()).apply()
    }

    fun getScheduledItem(context: Context, id: Int): JSONObject? {
        val map = loadScheduledMap(context)
        return map.optJSONObject(id.toString())
    }

    fun removeScheduledItem(context: Context, id: Int) {
        val map = loadScheduledMap(context)
        map.remove(id.toString())
        prefs(context).edit().putString(KEY_SCHEDULED, map.toString()).apply()
    }

    fun getAllScheduledItems(context: Context): List<JSONObject> {
        val map = loadScheduledMap(context)
        val out = ArrayList<JSONObject>()
        val keys = map.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            map.optJSONObject(k)?.let { out.add(it) }
        }
        return out
    }

    fun clearAllScheduled(context: Context) {
        prefs(context).edit().remove(KEY_SCHEDULED).apply()
    }

    private fun loadScheduledMap(context: Context): JSONObject {
        val raw = prefs(context).getString(KEY_SCHEDULED, null) ?: return JSONObject()
        return try {
            JSONObject(raw)
        } catch (_: Exception) {
            JSONObject()
        }
    }

    fun addPendingQuestionAnswer(context: Context, entry: JSONObject) {
        val arr = loadPendingQuestionAnswers(context)
        arr.put(entry)
        prefs(context).edit().putString(KEY_PENDING_ANSWERS, arr.toString()).apply()
    }

    fun consumePendingQuestionAnswers(context: Context): JSONArray {
        val arr = loadPendingQuestionAnswers(context)
        prefs(context).edit().remove(KEY_PENDING_ANSWERS).apply()
        return arr
    }

    private fun loadPendingQuestionAnswers(context: Context): JSONArray {
        val raw = prefs(context).getString(KEY_PENDING_ANSWERS, null) ?: return JSONArray()
        return try {
            JSONArray(raw)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    fun pauseTypeUntil(context: Context, typeId: String, untilMs: Long) {
        val map = loadPausedTypes(context)
        map.put(typeId, untilMs)
        prefs(context).edit().putString(KEY_PAUSED_TYPES, map.toString()).apply()
    }

    fun getPausedTypes(context: Context): JSONObject {
        return loadPausedTypes(context)
    }

    private fun loadPausedTypes(context: Context): JSONObject {
        val raw = prefs(context).getString(KEY_PAUSED_TYPES, null) ?: return JSONObject()
        return try {
            JSONObject(raw)
        } catch (_: Exception) {
            JSONObject()
        }
    }

    fun incrementIgnoredReminder(context: Context): Int {
        val p = prefs(context)
        val next = p.getInt(KEY_IGNORED_STREAK, 0) + 1
        val editor = p.edit().putInt(KEY_IGNORED_STREAK, next)
        if (next >= 5 && !p.getBoolean(KEY_EVERY_OTHER_DAY, false)) {
            editor.putBoolean(KEY_EVERY_OTHER_DAY, true)
            editor.putBoolean(KEY_IGNORED_NOTICE_PENDING, true)
        }
        editor.apply()
        return next
    }

    fun resetIgnoredReminder(context: Context) {
        prefs(context).edit()
            .putInt(KEY_IGNORED_STREAK, 0)
            .putBoolean(KEY_EVERY_OTHER_DAY, false)
            .apply()
    }

    fun isEveryOtherDayActive(context: Context): Boolean {
        return prefs(context).getBoolean(KEY_EVERY_OTHER_DAY, false)
    }

    fun isIgnoredNoticePending(context: Context): Boolean {
        return prefs(context).getBoolean(KEY_IGNORED_NOTICE_PENDING, false)
    }

    fun clearIgnoredNoticePending(context: Context) {
        prefs(context).edit().putBoolean(KEY_IGNORED_NOTICE_PENDING, false).apply()
    }
}
