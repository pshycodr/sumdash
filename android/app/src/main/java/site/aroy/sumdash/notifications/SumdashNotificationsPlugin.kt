package site.aroy.sumdash.notifications

import android.content.Intent
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject
import java.lang.ref.WeakReference

@CapacitorPlugin(name = "SumdashNotifications")
class SumdashNotificationsPlugin : Plugin() {
    override fun load() {
        instanceRef = WeakReference(this)
        NotificationChannels.ensureAll(context)
        activity?.intent?.let { extractAction(it) }?.let { pendingLaunchAction = it }
    }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        val action = extractAction(intent) ?: return
        val notifId = action.optInt("id", -1)
        val typeId = action.optString("typeId", "")
        if (typeId == "reminder") {
            NotificationStore.resetIgnoredReminder(context)
        }
        if (notifId >= 0) {
            NotificationManagerCompat.from(context).cancel(notifId)
        }
        notifyListeners("notificationAction", action)
    }

    private fun extractAction(intent: Intent): JSObject? {
        val route = intent.getStringExtra(NotificationBuilder.EXTRA_ROUTE) ?: return null
        val obj = JSObject()
        obj.put("id", intent.getIntExtra(NotificationBuilder.EXTRA_NOTIF_ID, -1))
        obj.put("typeId", intent.getStringExtra(NotificationBuilder.EXTRA_TYPE_ID) ?: "")
        obj.put("actionId", intent.getStringExtra(NotificationBuilder.EXTRA_ACTION_ID) ?: "open")
        obj.put("route", route)
        obj.put("category", intent.getStringExtra(NotificationBuilder.EXTRA_CATEGORY) ?: "")
        return obj
    }

    @PluginMethod
    fun scheduleBatch(call: PluginCall) {
        val items = call.getArray("items")
        if (items == null) {
            call.resolve()
            return
        }
        for (i in 0 until items.length()) {
            val item = items.optJSONObject(i) ?: continue
            SumdashAlarmScheduler.schedule(context, item)
        }
        call.resolve()
    }

    @PluginMethod
    fun showNow(call: PluginCall) {
        val item = call.getObject("item")
        if (item == null) {
            call.resolve()
            return
        }
        NotificationBuilder.show(context, JSONObject(item.toString()))
        call.resolve()
    }

    @PluginMethod
    fun cancelIds(call: PluginCall) {
        val ids = call.getArray("ids")
        if (ids != null) {
            val mgr = NotificationManagerCompat.from(context)
            for (i in 0 until ids.length()) {
                val id = ids.optInt(i, -1)
                if (id >= 0) {
                    SumdashAlarmScheduler.cancel(context, id)
                    mgr.cancel(id)
                }
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun cancelAllScheduled(call: PluginCall) {
        SumdashAlarmScheduler.cancelAll(context)
        call.resolve()
    }

    @PluginMethod
    fun consumePendingQuestionAnswers(call: PluginCall) {
        val arr = NotificationStore.consumePendingQuestionAnswers(context)
        val out = JSArray()
        for (i in 0 until arr.length()) {
            arr.optJSONObject(i)?.let { out.put(JSObject.fromJSONObject(it)) }
        }
        val res = JSObject()
        res.put("answers", out)
        call.resolve(res)
    }

    @PluginMethod
    fun consumeLaunchAction(call: PluginCall) {
        val res = JSObject()
        res.put("action", pendingLaunchAction)
        pendingLaunchAction = null
        call.resolve(res)
    }

    @PluginMethod
    fun getNotificationMeta(call: PluginCall) {
        val res = JSObject()
        res.put("pausedTypes", JSObject.fromJSONObject(NotificationStore.getPausedTypes(context)))
        res.put("everyOtherDay", NotificationStore.isEveryOtherDayActive(context))
        res.put("ignoredNoticePending", NotificationStore.isIgnoredNoticePending(context))
        call.resolve(res)
    }

    @PluginMethod
    fun clearIgnoredNotice(call: PluginCall) {
        NotificationStore.clearIgnoredNoticePending(context)
        call.resolve()
    }

    companion object {
        private var instanceRef: WeakReference<SumdashNotificationsPlugin>? = null
        private var pendingLaunchAction: JSObject? = null

        fun emitQuestionAnswered(entry: JSONObject) {
            val plugin = instanceRef?.get() ?: return
            val js = JSObject.fromJSONObject(entry)
            plugin.notifyListeners("questionAnswered", js)
        }
    }
}
