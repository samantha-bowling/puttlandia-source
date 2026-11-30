import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("where every auth screen sends the player afterwards", () => {
  const screens = ["Login", "Register", "ForgotPassword", "ResetPassword"].map((name) => `src/components/auth/${name}Page.jsx`);

  it("takes the way back from the sanitized returnTo, never from the raw URL", () => {
    for (const file of screens) {
      const source = read(file);
      expect(source, file).toContain("safeReturnTo");
      expect(source, file).not.toMatch(/searchParams\.get\(["']returnTo["']\)/);
    }
    expect(read("src/components/auth/MfaPage.jsx")).toMatch(/safeReturnTo|sanitizeReturnTo/);
  });

  it("never lets an auth page, another origin or a one-time credential be the destination", async () => {
    globalThis.window = { location: { origin: "https://puttlandia.base44.app", pathname: "/login", search: "" } };
    const { sanitizeReturnTo, safeReturnTo } = await import("@/lib/authReturnTo");
    for (const page of ["/login", "/register", "/forgot-password", "/reset-password?token=abc", "/mfa?mfa_code=x", "/login/"]) {
      expect(sanitizeReturnTo(page), page).toBe("/");
    }
    expect(sanitizeReturnTo("https://evil.example/")).toBe("/");
    expect(safeReturnTo("?returnTo=%2Ftown")).toBe("/town");
    expect(safeReturnTo("?returnTo=%2Fmfa%3Fmfa_code%3Dx")).toBe("/");
    expect(safeReturnTo("")).toBe("/");
  });
});

describe("the emailed code screens", () => {
  it("offer the code for autofill, a busy resend, an error line and a way to change the email", () => {
    for (const file of ["Login", "Register"].map((name) => read(`src/components/auth/${name}Page.jsx`))) {
      expect(file).toContain('autoComplete="one-time-code"');
      expect(file).toContain("setResending(true)");
      expect(file).toContain("setResending(false)");
      expect(file).toContain("authResendFailed");
      expect(file).toContain("authChangeEmail");
      expect(file).toContain("disabled={resending}");
    }
  });
});

describe("password reset privacy", () => {
  it("answers the same way whether or not the address has an account, and shows no token", () => {
    const source = read("src/components/auth/ForgotPasswordPage.jsx");
    expect(source).toMatch(/catch \{\s*\/\/ Same outcome either way\./);
    expect(source).toContain("setSent(true)");
    expect(source).not.toMatch(/err\.message|error\.message|setError/);
    expect(source).not.toMatch(/token/i);
  });

  it("clears both password fields once the password is reset", () => {
    const source = read("src/components/auth/ResetPasswordPage.jsx");
    const reset = source.indexOf("base44.auth.resetPassword");
    expect(source.indexOf('setPassword("")', reset)).toBeGreaterThan(reset);
    expect(source.indexOf('setConfirm("")', reset)).toBeGreaterThan(reset);
  });
});

describe("the two-step sign-in challenge", () => {
  async function session(status, detail, retryAfter) {
    vi.doMock("@/lib/app-params", () => ({ getAppParams: () => ({ appId: "6aed0b1977188ec780ca2f0a" }) }));
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status,
      headers: { get: () => retryAfter ?? null },
      json: async () => ({ detail }),
    });
    const { mfaSession } = await import("@/lib/authMfaFlow");
    return mfaSession({ mfa_session_token: "t" });
  }

  it("sends the player back to sign in when the challenge has expired", async () => {
    const mfa = await session(401, "Challenge expired");
    await expect(mfa.verify("123456", "totp", false)).rejects.toMatchObject({ status: 401, mustSignInAgain: true });
  });

  it("does not treat a conflict as an expiry", async () => {
    const mfa = await session(409, "Last method");
    await expect(mfa.verify("123456", "sms", false)).rejects.toMatchObject({ status: 409, mustSignInAgain: false });
  });

  it("passes a text-message cooldown through so the screen can wait", async () => {
    const mfa = await session(429, "Too many", "45");
    await expect(mfa.sendSignInCode()).rejects.toMatchObject({ status: 429, retryAfter: 45 });
  });

  it("starts on the authenticator app when it is set up, and on text messages when it is not", () => {
    const source = read("src/components/auth/MfaFlow.jsx");
    expect(source).toContain('methods.includes("totp") ? "totp" : "sms"');
    expect(source).toContain("SMS_RESEND_SECONDS");
  });
});

describe("the new sign-in wording", () => {
  it("exists", () => {
    const keys = [
      "resultKeepPassport",
      "resultKeepPassportLater",
      "papersGuestImportFailed",
      "authCodeSent",
      "authCodeSentSub",
      "authNoCode",
      "authResend",
      "authResending",
      "authResendFailed",
      "authCodeHint",
      "authChangeEmail",
      "authResetSent",
      "authResetHelp",
      "authResetAgain",
    ];
    for (const key of keys) {
      expect(TRANSLATIONS.en[key], key).toBeTruthy();
    }
  });
});

describe("auth returnTo and login helpers", () => {
  it("sanitizes returnTo paths against open redirects, auth loops, and one-time bootstrap params", async () => {
    globalThis.window = {
      location: { origin: "https://puttlandia.base44.app", pathname: "/passport", search: "?from_url=%2Ftown" },
    };
    const { sanitizeReturnTo, safeReturnTo, currentPath } = await import("@/lib/authReturnTo");

    expect(sanitizeReturnTo("/town?hole=1")).toBe("/town?hole=1");
    expect(sanitizeReturnTo("https://evil.example/phish")).toBe("/");
    expect(sanitizeReturnTo("//evil.example/phish")).toBe("/");
    expect(sanitizeReturnTo("/\\evil.example")).toBe("/");
    expect(sanitizeReturnTo("/login")).toBe("/");
    expect(sanitizeReturnTo("/register")).toBe("/");
    expect(sanitizeReturnTo("/forgot-password")).toBe("/");
    expect(sanitizeReturnTo("/reset-password?token=secret")).toBe("/");
    expect(sanitizeReturnTo("/mfa?mfa_code=one-time")).toBe("/");
    expect(sanitizeReturnTo("/passport?access_token=tok&mfa_code=code&clear_access_token=true&keep=1")).toBe("/passport?keep=1");
    expect(safeReturnTo("?from_url=%2Fworld")).toBe("/world");
    expect(currentPath()).toBe("/passport");
  });

  it("propagates HTTP status and retryAfter on loginWithMfa errors so unverified accounts can verify", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 400,
      headers: { get: () => null },
      json: async () => ({ detail: "Please verify your email before logging in." }),
    });
    vi.doMock("@/lib/app-params", () => ({
      getAppParams: () => ({ appId: "6aed0b1977188ec780ca2f0a" }),
    }));
    const { loginWithMfa } = await import("@/lib/authMfa");
    await expect(loginWithMfa("user@example.com", "pw")).rejects.toMatchObject({
      message: "Please verify your email before logging in.",
      status: 400,
    });
    globalThis.fetch = origFetch;
  });
});

describe("what a sign-in screen says when something goes wrong", () => {
  it("never shows the server's own words", async () => {
    const { authErrorText } = await import("@/lib/authErrors");
    const secret = "user row 42 not found in table users";
    for (const status of [undefined, 400, 401, 403, 404, 409, 429, 500, 503]) {
      expect(authErrorText({ status, message: secret }, "authErrCredentials", "en")).not.toContain("row 42");
    }
    expect(authErrorText({ status: 401 }, "authErrCredentials", "en")).toBe(TRANSLATIONS.en.authErrCredentials);
    expect(authErrorText({ status: 429 }, "authErrCredentials", "en")).toBe(TRANSLATIONS.en.authErrBusy);
    expect(authErrorText(new Error("Network Error"), "authErrCredentials", "en")).toBe(TRANSLATIONS.en.authErrNetwork);
  });

  it("is not done any other way on the screens", () => {
    for (const name of ["Login", "Register", "ForgotPassword", "ResetPassword"]) {
      expect(read(`src/components/auth/${name}Page.jsx`), name).not.toMatch(/err\.message \|\|/);
    }
    expect(read("src/components/auth/parts.jsx")).not.toMatch(/err\.message/);
  });

  it("offers a way back to the game from every screen", () => {
    const layout = read("src/components/auth/AuthLayout.jsx");
    expect(layout).toContain("authGuest");
    expect(layout).toContain("authBack");
    for (const name of ["Login", "Register", "ForgotPassword", "ResetPassword"]) {
      for (const match of read(`src/components/auth/${name}Page.jsx`).matchAll(/<AuthLayout[^>]*>/g)) expect(match[0], name).toContain("returnTo={returnTo}");
    }
  });
});

