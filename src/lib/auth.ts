import { lovable } from "@/integrations/lovable";

export async function signInGoogle() {
  sessionStorage.setItem("taplink-login-destination", "/dashboard");
  const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
  if (result.error) {
    sessionStorage.removeItem("taplink-login-destination");
    throw new Error("Google sign-in failed. Please try again.");
  }
}