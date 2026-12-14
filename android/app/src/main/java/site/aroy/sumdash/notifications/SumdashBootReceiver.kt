package site.aroy.sumdash.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class SumdashBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (
            action != Intent.ACTION_BOOT_COMPLETED &&
            action != "android.intent.action.QUICKBOOT_POWERON" &&
            action != "com.htc.intent.action.QUICKBOOT_POWERON"
        ) {
            return
        }

        val items = NotificationStore.getAllScheduledItems(context)
        val now = System.currentTimeMillis()
        for (item in items) {
            val triggerAtMs = item.optLong("triggerAtMs", 0L)
            if (triggerAtMs <= 0L) continue
            if (triggerAtMs < now) {
                item.put("triggerAtMs", now + 15_000L)
            }
            SumdashAlarmScheduler.schedule(context, item)
        }
    }
}
