package site.aroy.sumdash.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Base64
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject

class DebugNotificationReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.getBooleanExtra("clear", false)) {
            NotificationManagerCompat.from(context).cancelAll()
        }
        val raw = intent.getStringExtra("payload_b64")?.let {
            String(Base64.decode(it, Base64.DEFAULT), Charsets.UTF_8)
        } ?: intent.getStringExtra("payload") ?: return
        val obj = JSONObject(raw)
        if (intent.getBooleanExtra("schedule", false)) {
            SumdashAlarmScheduler.schedule(context, obj)
            return
        }
        NotificationBuilder.show(context, obj)
    }
}
