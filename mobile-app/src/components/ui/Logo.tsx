import { Image, StyleSheet, type ImageStyle, type StyleProp } from "react-native";

import { useTheme } from "../../theme/ThemeContext";

interface LogoProps {
  size?: number;
  style?: StyleProp<ImageStyle>;
}

export function Logo({ size = 80, style }: LogoProps) {
  const { mode } = useTheme();
  return (
    <Image
      source={require("../../assets/logo.png")}
      resizeMode="contain"
      style={[{ height: size, width: size }, mode === "dark" ? styles.tintDark : null, style]}
    />
  );
}

const styles = StyleSheet.create({
  tintDark: {
    tintColor: "#ffffff",
  },
});
