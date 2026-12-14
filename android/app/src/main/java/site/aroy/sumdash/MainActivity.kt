package site.aroy.sumdash

import android.os.Bundle
import com.getcapacitor.BridgeActivity
import site.aroy.sumdash.notifications.SumdashNotificationsPlugin

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(NotificationSettingsPlugin::class.java)
        registerPlugin(SumdashNotificationsPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
