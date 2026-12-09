import { test, expect } from "@playwright/test";

test.describe("StadiumMind E2E Operations Suite", () => {
  test("unauthenticated dashboard renders AuthGate without hardcoded password", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "StadiumMind" })).toBeVisible();
    const usernameInput = page.getByLabel("Operator Username");
    const passwordInput = page.getByLabel("Password");
    await expect(usernameInput).toHaveValue("");
    await expect(passwordInput).toHaveValue("");
  });

  test("demo operator flow: command center, copilot, emergency approval, simulator, reports", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Demo Operator" }).click();

    // Command Center is first operational view with explicit DEMO labeling
    await expect(page.getByRole("heading", { name: "Operations Command Center" })).toBeVisible();
    await expect(page.getByText(/DEMO MODE ACTIVE/i)).toBeVisible();
    await expect(page.getByText("Stadium Health Index")).toBeVisible();

    // Navigate to Fan Copilot and run backend query
    await page.getByRole("link", { name: "Fan Copilot" }).click();
    await expect(page.getByRole("heading", { name: "StadiumMind Fan Copilot" })).toBeVisible();
    await page.getByRole("button", { name: "Execute Search" }).click();
    await expect(page.getByText("Suggested Path Nodes")).toBeVisible();

    // Navigate to Emergency and test human-in-the-loop lifecycle
    await page.getByRole("link", { name: "Emergency" }).click();
    await page.getByRole("button", { name: /Medical Emergency/i }).click();
    await expect(page.getByRole("button", { name: /Approve Dispatch/i })).toBeVisible();
    await page.getByRole("button", { name: /Approve Dispatch/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: /Authorize & Dispatch/i }).click();
    await expect(page.getByRole("button", { name: /Mark Resolved/i })).toBeVisible();

    // Navigate to Simulator and verify transparent assumptions
    await page.getByRole("link", { name: "Simulator" }).click();
    await page.getByRole("button", { name: "Run Simulation" }).click();
    await expect(page.getByText(/Model Assumptions & Transparency/i)).toBeVisible();

    // Navigate to Reports and verify SQLite snapshot aggregation
    await page.getByRole("link", { name: "Reports" }).click();
    await expect(page.getByText(/Aggregated from/i)).toBeVisible();
  });

  test("mobile viewport navigation drawer opens and closes cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Demo Operator" }).click();
    await expect(page.getByRole("heading", { name: "Operations Command Center" })).toBeVisible();

    await page.getByRole("button", { name: "Toggle Navigation Menu" }).click();
    await page.getByRole("navigation", { name: "Mobile Navigation" }).getByRole("link", { name: "Digital Twin" }).click();
    await expect(page.getByRole("heading", { name: "Interactive Stadium Digital Twin" })).toBeVisible();
  });
});
