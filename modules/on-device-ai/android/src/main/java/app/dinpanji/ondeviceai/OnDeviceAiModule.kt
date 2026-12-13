package app.dinpanji.ondeviceai

import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The phone's own language model (Gemini Nano through ML Kit's Prompt API),
 * for the experimental AI switch. Everything runs on the device; the model is
 * managed by the system's AICore and is only on recent phones. Each call
 * catches its own errors and answers a plain value, so the app can always fall
 * back to its own sentence.
 */
class OnDeviceAiModule : Module() {
  private val model by lazy { Generation.getClient() }

  override fun definition() = ModuleDefinition {
    Name("DinpanjiOnDeviceAi")

    AsyncFunction("status") Coroutine { ->
      try {
        when (model.checkStatus()) {
          FeatureStatus.AVAILABLE -> "available"
          FeatureStatus.DOWNLOADABLE -> "downloadable"
          FeatureStatus.DOWNLOADING -> "downloading"
          else -> "unavailable"
        }
      } catch (e: Exception) {
        "unavailable"
      }
    }

    AsyncFunction("download") Coroutine { ->
      var done = false
      try {
        model.download().collect { status ->
          if (status is DownloadStatus.DownloadCompleted) done = true
        }
      } catch (e: Exception) {
        done = false
      }
      done
    }

    AsyncFunction("generate") Coroutine { prompt: String ->
      try {
        model.generateContent(prompt).candidates.firstOrNull()?.text
      } catch (e: Exception) {
        null
      }
    }
  }
}
