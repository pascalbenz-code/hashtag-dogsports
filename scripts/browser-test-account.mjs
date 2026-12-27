export const testUserId = "11111111-1111-4111-8111-111111111111";

const email = "local@example.invalid";
const password = "test-password";

// Called only by the intercepted password-token route in the browser fixtures.
export function testPasswordResponse(route) {
  const credentials = route.request().postDataJSON();
  const correct = credentials.email === email && credentials.password === password;
  return route.fulfill({
    status: correct ? 200 : 400,
    json: correct ? {
      access_token: "local-test-token",
      refresh_token: "local-test-refresh",
      expires_in: 3600,
      token_type: "bearer",
      user: {
        id: testUserId, email, aud: "authenticated", role: "authenticated",
        app_metadata: {}, user_metadata: {},
      },
    } : { message: "Invalid login credentials" },
  });
}

export async function signInTestAccount(page) {
  await page.getByLabel("E-Mail-Adresse", { exact: true }).fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await page.getByRole("heading", { name: "Vereinsfeed", exact: true }).waitFor();
}
