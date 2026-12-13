package app.dinpanji.widgettaps

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Reads back the props that expo-widgets stored for a home-screen widget, so
 * the app can pick up check-ins tapped in the widget while the app was closed.
 * expo-widgets offers no way to read them on Android. The storage name and key
 * below follow expo-widgets 58 (WidgetsStorage.kt and WidgetObject.kt); if a
 * later version moves them, this returns null and the app simply finds no taps.
 */
class WidgetTapsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DinpanjiWidgetTaps")

    Function("readProps") { widgetName: String ->
      appContext.reactContext?.applicationContext
        ?.getSharedPreferences("expo.modules.widgets", Context.MODE_PRIVATE)
        ?.getString("__expo_widgets_${widgetName}_props", null)
    }
  }
}
