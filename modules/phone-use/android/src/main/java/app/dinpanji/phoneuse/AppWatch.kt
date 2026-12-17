package app.dinpanji.phoneuse

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

private const val PREFS = "app_watch"
private const val RULES = "rules"
private const val CHANNEL_NAME = "channel"
private const val TOLD_DAY = "toldDay"
private const val TOLD = "told"
private const val CHANNEL = "app-limits"
private const val MINUTE = 60_000L
/** How soon to look again when no limited app is open: someone may open one right after a look. */
private const val IDLE_WAIT = 5 * MINUTE
/** An app opened before midnight counts from midnight, so the look back starts a little earlier. */
private const val BEFORE_MIDNIGHT = 3 * 60 * MINUTE

private class Rule(val id: String, val limit: Long, val title: String, val body: String) {
  /** A changed limit may speak again the same day. */
  val key get() = "$id@$limit"
}

/**
 * Says once a day when an app has had the time the person chose for it. Android tells ordinary apps nothing as it
 * happens, so this looks at the earliest moment a limit could run out, and again after that. The alarm doesn't wake the
 * phone: while it sleeps nobody is using an app. It only tells; it never closes or blocks anything.
 */
internal object AppWatch {
  fun save(ctx: Context, rules: String, channelName: String) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putString(RULES, rules).putString(CHANNEL_NAME, channelName).apply()
    look(ctx)
  }

  private fun rules(ctx: Context): List<Rule> = try {
    val list = JSONArray(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(RULES, "[]"))
    (0 until list.length()).map { list.getJSONObject(it) }.map { r: JSONObject ->
      Rule(r.getString("id"), r.getLong("minutes") * MINUTE, r.getString("title"), r.getString("body"))
    }.filter { it.limit > 0 }
  } catch (e: Exception) {
    emptyList()
  }

  /** Looks at today's use, says what has run out, and plans the next look. One at a time, so nothing is said twice. */
  @Synchronized
  fun look(ctx: Context) {
    val alarms = ctx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val next = PendingIntent.getBroadcast(
      ctx, 0, Intent(ctx, AppWatchReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    alarms.cancel(next)
    val rules = rules(ctx)
    val stats = ctx.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
    // Opening Sirel starts it again once access is back.
    if (rules.isEmpty() || stats == null || !usageGranted(ctx)) return

    val now = System.currentTimeMillis()
    val midnight = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }
    val today = midnight.timeInMillis
    val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val told = if (prefs.getLong(TOLD_DAY, 0) == today) prefs.getStringSet(TOLD, emptySet())!!.toMutableSet() else mutableSetOf()

    val spans = try {
      appSpans(stats, today - BEFORE_MIDNIGHT, now, rules.map { it.id }.toSet())
    } catch (e: Exception) {
      emptyList()
    }
    var wait = Long.MAX_VALUE
    for (rule in rules) {
      if (rule.key in told) continue
      val mine = spans.filter { it.pkg == rule.id }
      val left = rule.limit - mine.sumOf { maxOf(0L, it.end - maxOf(it.start, today)) }
      if (left <= 0) {
        if (tell(ctx, rule)) told.add(rule.key)
        else wait = minOf(wait, IDLE_WAIT)
      } else {
        // Android may ring an alarm late by three quarters of its wait, so it is set early enough to still be on time.
        val soon = left * 4 / 7
        wait = minOf(wait, if (mine.any { it.open }) soon else maxOf(soon, IDLE_WAIT))
      }
    }
    prefs.edit().putLong(TOLD_DAY, today).putStringSet(TOLD, told).apply()

    midnight.add(Calendar.DAY_OF_YEAR, 1)
    val at = if (wait == Long.MAX_VALUE) midnight.timeInMillis else minOf(now + maxOf(wait, MINUTE), midnight.timeInMillis)
    alarms.set(AlarmManager.RTC, at, next)
  }

  private fun tell(ctx: Context, rule: Rule): Boolean {
    val manager = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return false
    if (!manager.areNotificationsEnabled()) return false
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("dinpanji:///attention")).setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val name = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(CHANNEL_NAME, null) ?: "Sirel"
      manager.createNotificationChannel(NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_DEFAULT))
      android.app.Notification.Builder(ctx, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      android.app.Notification.Builder(ctx)
    }
    return try {
      manager.notify(
        "app-limit-${rule.id}", 0,
        builder.setSmallIcon(ctx.applicationInfo.icon).setContentTitle(rule.title).setContentText(rule.body)
          .setStyle(android.app.Notification.BigTextStyle().bigText(rule.body)).setAutoCancel(true)
          .setContentIntent(PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
          .build(),
      )
      true
    } catch (e: Exception) {
      false
    }
  }
}

/** The next look, and the first one after a restart or an update, which both clear alarms. */
class AppWatchReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val done = goAsync()
    Thread {
      try {
        AppWatch.look(context.applicationContext)
      } finally {
        done.finish()
      }
    }.start()
  }
}
