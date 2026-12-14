import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useAuth } from "../../auth/AuthContext";
import { Button } from "../../components/ui/Button";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Logo } from "../../components/ui/Logo";
import { TextField } from "../../components/ui/TextField";
import { useTheme } from "../../theme/ThemeContext";
import type { AuthStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<AuthStackParamList, "Signup">;

export function SignupScreen({ navigation }: Props) {
  const { signup } = useAuth();
  const { colors } = useTheme();
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit =
    name.trim().length > 0 &&
    phoneNumber.trim().length > 0 &&
    /.+@.+\..+/.test(email.trim()) &&
    password.length >= 6;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await signup(name.trim(), phoneNumber.trim(), email.trim(), password);
    } catch (error) {
      Alert.alert(
        "Sign up failed",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.card}>
            <View style={styles.header}>
              <Logo style={styles.logo} />
              <CardTitle>Create your account</CardTitle>
              <CardDescription>
                Join Signetix. Video calls with PSL recognition
              </CardDescription>
            </View>

            <View style={styles.form}>
              <TextField
                label="Full name"
                autoCapitalize="words"
                value={name}
                onChangeText={setName}
              />
              <TextField
                label="Phone number"
                keyboardType="phone-pad"
                placeholder="+1234567890"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
              />
              <TextField
                label="Email"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder="you@example.com"
                value={email}
                onChangeText={setEmail}
              />
              <TextField
                label="Password"
                secureTextEntry
                placeholder="At least 6 characters"
                value={password}
                onChangeText={setPassword}
              />
              <Button
                label="Create account"
                onPress={handleSubmit}
                disabled={!canSubmit}
                loading={submitting}
              />
            </View>

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
                Already have an account?{" "}
              </Text>
              <Text
                style={[styles.footerLink, { color: colors.foreground }]}
                onPress={() => navigation.navigate("Login")}
              >
                Sign in
              </Text>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 448,
    alignSelf: "center",
  },
  header: {
    alignItems: "center",
  },
  logo: {
    marginBottom: 8,
  },
  form: {
    marginTop: 24,
    gap: 16,
  },
  footer: {
    marginTop: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: "500",
    textDecorationLine: "underline",
  },
});
