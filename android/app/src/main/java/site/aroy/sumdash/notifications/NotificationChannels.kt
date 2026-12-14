package site.aroy.sumdash.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build

object NotificationChannels {
    private data class ChannelSpec(
        val id: String,
        val name: String,
        val importance: Int,
        val silent: Boolean,
    )

    private val CHANNELS = listOf(
        ChannelSpec("sumdash_reminder", "Daily reminder", NotificationManager.IMPORTANCE_HIGH, false),
        ChannelSpec("sumdash_streak", "Streak at risk", NotificationManager.IMPORTANCE_HIGH, false),
        ChannelSpec("sumdash_question", "Question of the day", NotificationManager.IMPORTANCE_HIGH, false),
        ChannelSpec("sumdash_goal", "Goal progress", NotificationManager.IMPORTANCE_DEFAULT, true),
        ChannelSpec("sumdash_done", "Goal reached", NotificationManager.IMPORTANCE_DEFAULT, true),
        ChannelSpec("sumdash_milestone", "Milestones", NotificationManager.IMPORTANCE_DEFAULT, true),
        ChannelSpec("sumdash_best", "Personal best", NotificationManager.IMPORTANCE_DEFAULT, true),
        ChannelSpec("sumdash_week", "Weekly summary", NotificationManager.IMPORTANCE_DEFAULT, true),
        ChannelSpec("sumdash_back", "Come back", NotificationManager.IMPORTANCE_DEFAULT, true),
        ChannelSpec("sumdash_level", "Level suggestions", NotificationManager.IMPORTANCE_DEFAULT, true),
        ChannelSpec("sumdash_trick", "Trick of the day", NotificationManager.IMPORTANCE_DEFAULT, true),
        ChannelSpec("sumdash_master", "Mastery reached", NotificationManager.IMPORTANCE_DEFAULT, true),
    )

    fun channelIdFor(typeId: String): String {
        return "sumdash_$typeId"
    }

    fun ensureAll(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        for (spec in CHANNELS) {
            if (manager.getNotificationChannel(spec.id) != null) continue
            val channel = NotificationChannel(spec.id, spec.name, spec.importance)
            if (spec.silent) {
                channel.setSound(null, null)
                channel.enableVibration(false)
            }
            manager.createNotificationChannel(channel)
        }
    }
}
