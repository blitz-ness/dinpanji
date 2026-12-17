package app.dinpanji.appcover

import android.os.Build
import android.os.SystemClock
import android.view.WindowManager
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Keeps the app's content out of Android's app switcher while the app lock is on. From Android 13
 * only that picture is turned off. Before it, the one way is a secure window, which blocks
 * screenshots as well.
 */
class AppCoverModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SirelAppCover")

    AsyncFunction("cover") { on: Boolean ->
      val activity = appContext.currentActivity
      if (activity != null) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          activity.setRecentsScreenshotEnabled(!on)
        } else if (on) {
          activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
          activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
      }
    }.runOnQueue(Queues.MAIN)

    // Milliseconds since the phone started, asleep or not. Unlike the clock, nobody can set it back.
    Function("uptime") { SystemClock.elapsedRealtime().toDouble() }
  }
}
