
import { useState } from "react";
import {
  View,
  StyleSheet,
  TextInput,
  Alert,
} from "react-native";

import { router } from "expo-router";

import { AppScreen } from "../../src/components/common/AppScreen";
import { AppText } from "../../src/components/ui/AppText";
import { AppButton } from "../../src/components/ui/AppButton";

import { colors } from "../../src/theme/colors";
import { spacing } from "../../src/theme/spacing";

export default function TeacherLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert(
        "Missing information",
        "Please enter your username and password."
      );
      return;
    }

    Alert.alert(
      "UI prototype",
      "Teacher authentication will be implemented in a later phase."
    );
  };

  return (
    <AppScreen>
      <AppText
        variant="caption"
        onPress={() => router.back()}
      >
        ← Back
      </AppText>

      <View style={styles.content}>
        <AppText variant="title">
          Teacher Login
        </AppText>

        <AppText style={styles.description}>
          Sign in to manage your classes, attendance
          and academic activities.
        </AppText>

        <AppText variant="subtitle">
          Username / Email / Mobile
        </AppText>

        <TextInput
          value={username}
          onChangeText={setUsername}
          placeholder="Enter username or email"
          autoCapitalize="none"
          style={styles.input}
        />

        <AppText variant="subtitle">
          Password
        </AppText>

        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Enter password"
          secureTextEntry
          style={styles.input}
        />

        <AppButton
          title="Sign In"
          onPress={handleLogin}
        />

        <AppText variant="caption">
          Forgot password? Contact your school administrator.
        </AppText>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    marginTop: 70,
    gap: spacing.md,
  },

  description: {
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.md,
  },

  input: {
    height: 54,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.textPrimary,
  },
});
