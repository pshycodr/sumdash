package site.aroy.sumdash.notifications

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

object SumdashAlarmScheduler {
    fun schedule(context: Context, payload: JSONObject) {
        val id = payload.optInt("id", -1)
        val triggerAtMs = payload.optLong("triggerAtMs", 0L)
        if (id < 0 || triggerAtMs <= 0L) return

        NotificationStore.saveScheduledItem(context, payload)

        val intent = Intent(context, SumdashNotificationReceiver::class.java).apply {
            action = "site.aroy.sumdash.FIRE_NOTIFICATION_$id"
            putExtra(NotificationBuilder.EXTRA_NOTIF_ID, id)
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
        val pi = PendingIntent.getBroadcast(context, id, intent, flags)

        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
        } else {
            alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
        }
    }

    fun cancel(context: Context, id: Int) {
        NotificationStore.removeScheduledItem(context, id)
        val intent = Intent(context, SumdashNotificationReceiver::class.java).apply {
            action = "site.aroy.sumdash.FIRE_NOTIFICATION_$id"
        }
        val flags = PendingIntent.FLAG_NO_CREATE or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
        val pi = PendingIntent.getBroadcast(context, id, intent, flags)
        if (pi != null) {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            alarmManager.cancel(pi)
            pi.cancel()
        }
    }

    fun cancelAll(context: Context) {
        val items = NotificationStore.getAllScheduledItems(context)
        for (item in items) {
            val id = item.optInt("id", -1)
            if (id >= 0) {
                cancel(context, id)
            }
        }
        NotificationStore.clearAllScheduled(context)
    }
}
