package org.kolybri.batterystatus

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import android.os.PowerManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BatteryStatusModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KolybriBatteryStatus")

    AsyncFunction("getBatteryRestrictionStatusAsync") {
      val context = appContext.reactContext ?: return@AsyncFunction null
      val powerManager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      val activityManager = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager

      val isPowerSaveMode = powerManager?.isPowerSaveMode ?: false
      val isIgnoringBatteryOptimizations =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && powerManager != null) {
          powerManager.isIgnoringBatteryOptimizations(context.packageName)
        } else {
          true
        }
      val isBackgroundRestricted =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && activityManager != null) {
          activityManager.isBackgroundRestricted
        } else {
          false
        }

      mapOf(
        "isPowerSaveMode" to isPowerSaveMode,
        "isIgnoringBatteryOptimizations" to isIgnoringBatteryOptimizations,
        "isBackgroundRestricted" to isBackgroundRestricted,
        "isBlocked" to (isBackgroundRestricted || (isPowerSaveMode && !isIgnoringBatteryOptimizations))
      )
    }
  }
}
