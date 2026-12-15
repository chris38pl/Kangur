/**
 * Web uses the same choice as the phones (stored in localStorage through AsyncStorage).
 * A static render sees the default (light), the client then applies the stored choice.
 */
export { useAppColorScheme as useColorScheme } from "@/features/theme/use-app-color-scheme";
