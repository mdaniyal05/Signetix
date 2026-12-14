export type ThemeMode = "light" | "dark";

export interface ThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
  ring: string;
  brandInk: string;
  brandDeep: string;
  brand: string;
  brandMid: string;
  brandSky: string;
  brandPale: string;
  brandFrost: string;
}

const brandRamp = {
  brandInk: "#0a1f2b",
  brandDeep: "#1b4965",
  brand: "#2d7587",
  brandMid: "#5fa8d3",
  brandSky: "#62b6cb",
  brandPale: "#cae9ff",
  brandFrost: "#bee9e8",
};

export const lightColors: ThemeColors = {
  background: "#f6fafc",
  foreground: "#0c2430",
  card: "#ffffff",
  cardForeground: "#0c2430",
  popover: "#ffffff",
  popoverForeground: "#0c2430",
  primary: "#1b4965",
  primaryForeground: "#f2fbff",
  secondary: "#e3f1f6",
  secondaryForeground: "#153a51",
  muted: "#eef5f9",
  mutedForeground: "#577484",
  accent: "#d8eefb",
  accentForeground: "#15455f",
  destructive: "#dc2626",
  destructiveForeground: "#ffffff",
  border: "#d3e4ec",
  input: "#d3e4ec",
  ring: "#5fa8d3",
  ...brandRamp,
};

export const darkColors: ThemeColors = {
  background: "#081820",
  foreground: "#e4f1f7",
  card: "#0f2a38",
  cardForeground: "#e4f1f7",
  popover: "#0f2a38",
  popoverForeground: "#e4f1f7",
  primary: "#5fa8d3",
  primaryForeground: "#05131b",
  secondary: "#143a4f",
  secondaryForeground: "#e4f1f7",
  muted: "#13303f",
  mutedForeground: "#8fbdd3",
  accent: "#1b4965",
  accentForeground: "#e4f1f7",
  destructive: "#ef4444",
  destructiveForeground: "#ffffff",
  border: "rgba(255, 255, 255, 0.1)",
  input: "rgba(255, 255, 255, 0.15)",
  ring: "#62b6cb",
  ...brandRamp,
};

export const themes: Record<ThemeMode, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};
