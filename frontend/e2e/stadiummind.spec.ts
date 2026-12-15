import { test, expect } from "@playwright/test";

test.describe("StadiumMind E2E Operations Suite", () => {
  test("login screen displays sample Viewer credentials without prefilled inputs", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: /Sign in to Console/i })).toBeVisible();
    await expect(page.getByText("viewer@stadiummind.demo")).toBeVisible();
    await expect(page.getByText("StadiumView2026!")).toBeVisible();

    const emailInput = page.getByLabel("Email or Username");
    const passwordInput = page.getByLabel("Password", { exact: true });
    await expect(emailInput).toHaveValue("");
    await expect(passwordInput).toHaveValue("");
  });

  test("complete Viewer journey: Continue as Viewer, explore modules, verify RBAC restrictions, and sign out", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /Continue as Viewer/i }).click();

    // Command Center is displayed with DEMO telemetry and Viewer role indicator
    await expect(page.getByRole("heading", { name: "Operations Command Center" })).toBeVisible();
    await expect(page.getByText(/DEMO MODE/i)).toBeVisible();
    await expect(page.getByText("Stadium Occupancy")).toBeVisible();

    // Digital Twin
    await page.getByRole("link", { name: "Digital Twin" }).click();
    await expect(page.getByRole("heading", { name: "Interactive Stadium Digital Twin" })).toBeVisible();

    // Fan Copilot (Viewer can query)
    await page.getByRole("link", { name: "Fan Copilot" }).click();
    await expect(page.getByRole("heading", { name: "StadiumMind Fan Copilot" })).toBeVisible();
    await page.getByRole("button", { name: "Execute Search" }).click();
    await expect(page.getByText("Suggested Path Nodes")).toBeVisible();

    // Reports & Analytics (Viewer can view)
    await page.getByRole("link", { name: "Reports & Analytics" }).click();
    await expect(page.getByText(/Aggregated from/i)).toBeVisible();

    // Emergency Management (Viewer is restricted from triggering/dispatching)
    await page.getByRole("link", { name: "Emergency" }).click();
    await expect(page.getByText(/Read-Only Viewer Mode/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Medical Emergency/i })).toBeDisabled();

    // Simulator (Viewer is restricted from running simulations)
    await page.getByRole("link", { name: "Simulator" }).click();
    await expect(page.getByText(/Operator Role Required/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Run Simulation" })).toBeDisabled();

    // Settings (Viewer sees read-only notice)
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByText(/Viewer Read-Only Mode/i)).toBeVisible();

    // Log out cleanly
    await page.getByRole("button", { name: /Sign Out/i }).click();
    await expect(page.getByRole("heading", { name: /Sign in to Console/i })).toBeVisible();
  });

  test("mobile viewport navigation drawer opens and closes cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /Continue as Viewer/i }).click();
    await expect(page.getByRole("heading", { name: "Operations Command Center" })).toBeVisible();

    await page.getByRole("button", { name: "Toggle Navigation Menu" }).click();
    await page.getByRole("link", { name: "Digital Twin" }).click();
    await expect(page.getByRole("heading", { name: "Interactive Stadium Digital Twin" })).toBeVisible();
  });
});
