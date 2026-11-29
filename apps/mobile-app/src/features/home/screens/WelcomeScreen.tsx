
import { View, StyleSheet } from "react-native";
import { router } from "expo-router";

import { AppText } from "../../../components/ui/AppText";
import { AppCard } from "../../../components/ui/AppCard";
import { AppButton } from "../../../components/ui/AppButton";
import { AppScreen } from "../../../components/common/AppScreen";

import { colors } from "../../../theme/colors";
import { spacing } from "../../../theme/spacing";

export default function WelcomeScreen() {
  return (
    <AppScreen>
      <View style={styles.header}>
        <AppText variant="caption">
          SCHOOL MANAGEMENT ERP
        </AppText>

        <AppText variant="title">
          Welcome 👋
        </AppText>

        <AppText style={styles.description}>
          Your school's digital workspace.
        </AppText>
      </View>

      <AppCard>
        <AppText variant="subtitle">
          Everything in one place
        </AppText>

        <AppText style={styles.cardDescription}>
          Access attendance, homework, timetable,
          fees and school announcements.
        </AppText>
      </AppCard>

      <AppText variant="subtitle" style={styles.sectionTitle}>
        Continue as
      </AppText>

      <View style={styles.roleContainer}>
        <View style={styles.roleInfo}>
          <AppText variant="subtitle">Parent</AppText>

          <AppText variant="caption">
            View your children's school updates
          </AppText>
        </View>

        <AppButton
          title="Continue"
          onPress={() => router.push("/parent-login")}
        />
      </View>

      <View style={styles.roleContainer}>
        <View style={styles.roleInfo}>
          <AppText variant="subtitle">Teacher</AppText>

          <AppText variant="caption">
            Manage classes and academic activities
          </AppText>
        </View>

        <AppButton
          title="Continue"
          onPress={() => router.push("/teacher-login")}
        />
      </View>

      <View style={styles.footer}>
        <AppText variant="caption">
          School ERP • Version 1.0
        </AppText>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: spacing.xxl,
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },

  description: {
    color: colors.textSecondary,
  },

  cardDescription: {
    color: colors.textSecondary,
    marginTop: spacing.sm,
    lineHeight: 22,
  },

  sectionTitle: {
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },

  roleContainer: {
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    gap: spacing.md,
  },

  roleInfo: {
    gap: spacing.xs,
  },

  footer: {
    alignItems: "center",
    marginTop: "auto",
    paddingTop: spacing.lg,
  },
});
