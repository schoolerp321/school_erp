
import { Text, TextProps, StyleSheet } from "react-native";
import { colors } from "../../theme/colors";

type AppTextProps = TextProps & {
  variant?: "title" | "subtitle" | "body" | "caption";
};

export function AppText({
  variant = "body",
  style,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[styles.base, styles[variant], style]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    color: colors.textPrimary,
  },

  title: {
    fontSize: 26,
    fontWeight: "700",
  },

  subtitle: {
    fontSize: 18,
    fontWeight: "600",
  },

  body: {
    fontSize: 15,
    fontWeight: "400",
  },

  caption: {
    fontSize: 12,
    color: colors.textSecondary,
  },
});
