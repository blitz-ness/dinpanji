package app.dinpanji.phoneuse

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Screen time and unlocks from Android's usage stats, read only after the
 * person turns on usage access for the app in the phone's settings. It reads
 * when the screen was on and when the phone was unlocked, never which apps
 * were used, and the app works the numbers out per day itself.
 */
class PhoneUseModule : Module() {
  private val context: Context?
    get() = appContext.reactContext?.applicationContext

  private fun granted(): Boolean {
    val ctx = context ?: return false
    val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
    } else {
      @Suppress("DEPRECATION")
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  override fun definition() = ModuleDefinition {
    Name("DinpanjiPhoneUse")

    Function("granted") { granted() }

    Function("openSettings") {
      val ctx = context ?: return@Function false
      try {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ctx.startActivity(intent)
        true
      } catch (e: Exception) {
        false
      }
    }

    // Times the screen was on as [start, end, start, end, ...] in milliseconds, and the unlock times.
    AsyncFunction("read") { from: Double, to: Double ->
      val ctx = context
      val stats = ctx?.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
      if (ctx == null || stats == null || !granted() || Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
        return@AsyncFunction mapOf("screen" to emptyList<Double>(), "unlocks" to emptyList<Double>())
      }
      val screen = ArrayList<Double>()
      val unlocks = ArrayList<Double>()
      var onSince = -1L
      try {
        val events = stats.queryEvents(from.toLong(), to.toLong())
        val event = UsageEvents.Event()
        while (events.hasNextEvent()) {
          events.getNextEvent(event)
          when (event.eventType) {
            UsageEvents.Event.SCREEN_INTERACTIVE -> if (onSince < 0) onSince = event.timeStamp
            UsageEvents.Event.SCREEN_NON_INTERACTIVE -> if (onSince >= 0) {
              screen.add(onSince.toDouble())
              screen.add(event.timeStamp.toDouble())
              onSince = -1L
            }
            UsageEvents.Event.KEYGUARD_HIDDEN -> unlocks.add(event.timeStamp.toDouble())
          }
        }
        if (onSince >= 0) {
          screen.add(onSince.toDouble())
          screen.add(minOf(to, System.currentTimeMillis().toDouble()))
        }
      } catch (e: Exception) {
        screen.clear()
        unlocks.clear()
      }
      mapOf("screen" to screen, "unlocks" to unlocks)
    }
  }
}
