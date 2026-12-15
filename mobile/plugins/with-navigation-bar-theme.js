const { withMainActivity } = require("expo/config-plugins");

/**
 * Android's strip with the back, home and recents buttons follows the theme picked in the app.
 *
 * React Native colours it once, when the activity is created, from the phone's light or dark
 * setting. The choice made in Profil comes a moment later, so the dark app on a light phone
 * kept an almost white strip under the screen, and the light app on a dark phone a dark one.
 * `Appearance.setColorScheme` reaches the activity as a configuration change, and this is
 * where MainActivity now colours the strip again. Phones with gestures have no strip.
 *
 * Colours and Android versions as in enableEdgeToEdge() and setStatusBarStyle() of React
 * Native 0.86 (WindowUtil.kt). Drop this plugin when React Native does it on its own.
 */

const IMPORTS = [
  "android.content.res.Configuration",
  "android.graphics.Color",
  "android.os.Build",
  "android.view.View",
  "android.view.WindowInsetsController",
];

const METHOD = `
  /**
   * The strip with the system buttons follows the theme picked in the app.
   * Added by plugins/with-navigation-bar-theme.js.
   */
  @Suppress("DEPRECATION")
  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)

    // Not newConfig: when the phone switches and the app keeps its own theme, newConfig
    // holds the phone's one. After super the resources hold the one the app shows.
    val nightMode = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    val isLight =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            nightMode != Configuration.UI_MODE_NIGHT_YES

    if (Build.VERSION.SDK_INT > Build.VERSION_CODES.R) {
      // The call that StatusBar uses. WindowInsetsControllerCompat is no help here: up to
      // Android 14 it sets the old flag below, which the system ignores after this call.
      window.insetsController?.setSystemBarsAppearance(
          if (isLight) WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS else 0,
          WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
      )
    } else {
      val flags = window.decorView.systemUiVisibility
      window.decorView.systemUiVisibility =
          if (isLight) flags or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
          else flags and View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv()
    }

    // Before Android 10 the strip has a fixed colour, later the system picks it by the above.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      window.navigationBarColor =
          if (isLight) Color.argb(0xe6, 0xff, 0xff, 0xff) else Color.argb(0x80, 0x1b, 0x1b, 0x1b)
    }
  }
`;

/** Takes the Kotlin source of MainActivity, returns it with the method above. */
function addNavigationBarTheme(source) {
  // A second prebuild over an existing android folder.
  if (source.includes(METHOD)) return source;

  const classEnd = source.lastIndexOf("}");
  if (!/^package .+$/m.test(source) || !/class MainActivity\b/.test(source) || classEnd < 0) {
    throw new Error("with-navigation-bar-theme: this is not the Kotlin MainActivity from Expo");
  }
  if (source.includes("fun onConfigurationChanged(")) {
    throw new Error("with-navigation-bar-theme: MainActivity already has onConfigurationChanged");
  }

  const missing = IMPORTS.filter((name) => !source.includes(`import ${name}\n`));
  const withMethod = source.slice(0, classEnd) + METHOD + source.slice(classEnd);
  return withMethod.replace(
    /^package .+$/m,
    (line) => `${line}\n\n${missing.map((name) => `import ${name}`).join("\n")}`,
  );
}

module.exports = function withNavigationBarTheme(config) {
  return withMainActivity(config, (mod) => {
    mod.modResults.contents = addNavigationBarTheme(mod.modResults.contents);
    return mod;
  });
};

module.exports.addNavigationBarTheme = addNavigationBarTheme;
