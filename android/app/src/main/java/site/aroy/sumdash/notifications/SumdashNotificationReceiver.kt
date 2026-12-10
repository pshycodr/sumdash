package site.aroy.sumdash.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class SumdashNotificationReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra(NotificationBuilder.EXTRA_NOTIF_ID, -1)
        if (id < 0) return
        val payload = NotificationStore.getScheduledItem(context, id) ?: return
        NotificationStore.removeScheduledItem(context, id)
        NotificationBuilder.show(context, payload)
    }
}
