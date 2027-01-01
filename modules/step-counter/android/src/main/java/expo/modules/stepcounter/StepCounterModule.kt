package expo.modules.stepcounter

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The phone's own step counter: all steps since it was started, also while the app was closed. */
class StepCounterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StepCounter")

    AsyncFunction("readTotal") { promise: Promise ->
      val manager =
        appContext.reactContext?.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
      val sensor = manager?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
      if (manager == null || sensor == null) {
        promise.resolve(null)
        return@AsyncFunction
      }

      val handler = Handler(Looper.getMainLooper())
      var answered = false
      lateinit var listener: SensorEventListener
      fun answer(total: Double?) {
        if (answered) return
        answered = true
        manager.unregisterListener(listener)
        promise.resolve(total)
      }
      listener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent) = answer(event.values[0].toDouble())
        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
      }
      // Both run on the main thread, so only one of them answers
      handler.post {
        manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_FASTEST, handler)
        handler.postDelayed({ answer(null) }, 3000)
      }
    }
  }
}
