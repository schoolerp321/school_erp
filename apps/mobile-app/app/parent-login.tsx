
import { useState } from "react";
import { View, StyleSheet, TextInput, Alert } from "react-native";
import { router } from "expo-router";

import { AppScreen } from "../src/components/common/AppScreen";
import { AppText } from "../src/components/ui/AppText";
import { AppButton } from "../src/components/ui/AppButton";

import { colors } from "../src/theme/colors";
import { spacing } from "../src/theme/spacing";

export default function ParentLogin() {
  const [mobile, setMobile] = useState("");

  const handleContinue = () => {
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      Alert.alert(
        "Invalid mobile number",
        "Please enter a valid 10-digit Indian mobile number."
      );
      return;
    }

    Alert.alert(
      "UI prototype",
      "OTP integration will be implemented in the authentication phase."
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
          Parent Login
        </AppText>

        <AppText style={styles.description}>
          Enter your registered mobile number to access
          your children's school information.
        </AppText>

        <AppText variant="subtitle">
          Mobile Number
        </AppText>

        <View style={styles.phoneInput}>
          <AppText variant="subtitle">+91</AppText>

          <TextInput
            value={mobile}
            onChangeText={(value) =>
              setMobile(value.replace(/\D/g, "").slice(0, 10))
            }
            placeholder="Enter mobile number"
            keyboardType="number-pad"
            maxLength={10}
            style={styles.input}
          />
        </View>

        <AppButton
          title="Continue"
          onPress={handleContinue}
        />

        <AppText variant="caption">
          An OTP will be sent to your registered number.
        </AppText>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    marginTop: 70,
    gap: spacing.lg,
  },

  description: {
    color: colors.textSecondary,
    lineHeight: 22,
  },

  phoneInput: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
  },

  input: {
    flex: 1,
    height: 54,
    fontSize: 16,
    color: colors.textPrimary,
  },
});
