package app.dinpanji.phoneuse

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Build
import android.os.Process

/** A stretch of time one app was in front. `open` when it still is. */
internal class AppSpan(val pkg: String, val start: Long, val end: Long, val open: Boolean)

/** True once the person has turned on usage access for this app in the phone's settings. */
internal fun usageGranted(ctx: Context): Boolean {
  val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
  val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
    ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
  } else {
    @Suppress("DEPRECATION")
    ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
  }
  return mode == AppOpsManager.MODE_ALLOWED
}

/** When each of `wanted` was in front between two times. Throws what the system throws. */
internal fun appSpans(stats: UsageStatsManager, from: Long, to: Long, wanted: Set<String>): List<AppSpan> {
  val out = ArrayList<AppSpan>()
  val open = HashMap<String, Long>()
  /** The screen each open app showed last. */
  val screen = HashMap<String, String?>()
  fun close(pkg: String, at: Long, still: Boolean = false) {
    val since = open.remove(pkg) ?: return
    if (at > since) out.add(AppSpan(pkg, since, at, still))
  }
  val events = stats.queryEvents(from, to)
  val event = UsageEvents.Event()
  while (events.hasNextEvent()) {
    events.getNextEvent(event)
    val pkg = event.packageName ?: continue
    when (event.eventType) {
      // ACTIVITY_RESUMED (MOVE_TO_FOREGROUND before Android 10)
      1 -> if (pkg in wanted) {
        screen[pkg] = event.className
        if (!open.containsKey(pkg)) open[pkg] = event.timeStamp
      }
      // ACTIVITY_PAUSED (MOVE_TO_BACKGROUND)
      2 -> close(pkg, event.timeStamp)
      // ACTIVITY_STOPPED: an app's old screen stops only after its next one is in front, and that one goes on.
      23 -> if (screen[pkg] == event.className) close(pkg, event.timeStamp)
      // DEVICE_SHUTDOWN and DEVICE_STARTUP: a phone that goes off with an app open never says that it closed.
      UsageEvents.Event.SCREEN_NON_INTERACTIVE, 26, 27 -> for (p in open.keys.toList()) close(p, event.timeStamp)
    }
  }
  val end = minOf(to, System.currentTimeMillis())
  for (p in open.keys.toList()) close(p, end, true)
  return out
}
