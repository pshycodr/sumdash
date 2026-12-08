package site.aroy.sumdash

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(NotificationSettingsPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
