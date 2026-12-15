import { colors, type ColorSchemeName } from "./tokens";

export function getTheme(scheme: ColorSchemeName = "light") {
  return colors[scheme];
}

/**
 * Dim layer under a sheet or dialog. Light keeps each sheet's own shade (default the
 * common one); dark uses one black scrim, since a blue-grey one would lighten the screen.
 */
export function sheetScrim(scheme: ColorSchemeName, light: string = colors.light.scrim): string {
  return scheme === "dark" ? colors.dark.scrim : light;
}
