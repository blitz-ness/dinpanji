package app.dinpanji.phoneuse

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Screen time and unlocks from Android's usage stats, read only after the
 * person turns on usage access for the app in the phone's settings. It reads
 * when the screen was on and when the phone was unlocked, and the app works
 * the numbers out per day itself.
 *
 * For the work-life balance part it can also say when each of a given list
 * of apps was in front (the apps the person marked as work), and list the
 * apps they used lately so they can mark them. The same times let it say when
 * an app has had the minutes the person chose for a day (see AppWatch). It
 * never reads what happens inside an app.
 */
class PhoneUseModule : Module() {
  private val context: Context?
    get() = appContext.reactContext?.applicationContext

  private fun granted(): Boolean = context?.let(::usageGranted) ?: false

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

    // When each of the given apps was in front, as three lists of the same length: package, start, end.
    AsyncFunction("readApps") { from: Double, to: Double, packages: List<String> ->
      val ctx = context
      val stats = ctx?.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
      val apps = ArrayList<String>()
      val starts = ArrayList<Double>()
      val ends = ArrayList<Double>()
      if (ctx == null || stats == null || !granted() || packages.isEmpty()) {
        return@AsyncFunction mapOf("apps" to apps, "starts" to starts, "ends" to ends)
      }
      try {
        for (span in appSpans(stats, from.toLong(), to.toLong(), packages.toHashSet())) {
          apps.add(span.pkg)
          starts.add(span.start.toDouble())
          ends.add(span.end.toDouble())
        }
      } catch (e: Exception) {
        apps.clear()
        starts.clear()
        ends.clear()
      }
      mapOf("apps" to apps, "starts" to starts, "ends" to ends)
    }

    // Daily limits as JSON: [{ id, minutes, title, body }]. An empty list ends the watch. See AppWatch.
    AsyncFunction("watchApps") { rules: String, channelName: String ->
      context?.let { AppWatch.save(it, rules, channelName) }
      Unit
    }

    // Apps opened from the home screen in the period, with their names and minutes in front, most used first.
    AsyncFunction("recentApps") { from: Double, to: Double ->
      val ctx = context
      val stats = ctx?.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
      if (ctx == null || stats == null || !granted()) return@AsyncFunction emptyList<Map<String, Any>>()
      val pm = ctx.packageManager
      try {
        stats.queryAndAggregateUsageStats(from.toLong(), to.toLong())
          .values
          .filter { it.packageName != ctx.packageName && it.totalTimeInForeground >= 60_000L }
          .filter { pm.getLaunchIntentForPackage(it.packageName) != null }
          .sortedByDescending { it.totalTimeInForeground }
          .take(60)
          .map {
            val label = try {
              pm.getApplicationLabel(pm.getApplicationInfo(it.packageName, 0)).toString()
            } catch (e: Exception) {
              it.packageName
            }
            mapOf("id" to it.packageName, "label" to label, "minutes" to (it.totalTimeInForeground / 60_000L).toDouble())
          }
      } catch (e: Exception) {
        emptyList<Map<String, Any>>()
      }
    }
  }
}
