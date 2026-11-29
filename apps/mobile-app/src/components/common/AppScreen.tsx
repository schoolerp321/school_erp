import {
  View,
  StyleSheet,
  ViewProps,
  SafeAreaView,
} from "react-native";

import { colors } from "../../theme/colors";

type AppScreenProps = ViewProps & {
  children: React.ReactNode;
};

export function AppScreen({
  children,
  style,
  ...props
}: AppScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View {...props} style={[styles.container, style]}>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flex: 1,
    padding: 24,
  },
});