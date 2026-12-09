import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const frontendRoot = path.resolve(import.meta.dirname, "..", "..");

function loadTsxModule(relPath) {
  const fullPath = path.join(frontendRoot, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.React,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", transpiled.outputText);
  fn(
    mod.exports,
    (id) => {
      if (id === "react") return React;
      if (id === "lucide-react") {
        return new Proxy(
          {},
          {
            get: (_, prop) => (props) =>
              React.createElement("svg", { "data-icon": String(prop), ...props }),
          }
        );
      }
      if (id === "./config") return loadTsxModule("src/lib/config.ts");
      throw new Error(`Unexpected import in component unit test: ${id}`);
    },
    mod
  );
  return mod.exports;
}

test("StatusBadge renders label and variant styles", () => {
  const { StatusBadge } = loadTsxModule("src/components/ui/StatusBadge.tsx");
  const html = renderToStaticMarkup(
    React.createElement(StatusBadge, { label: "CRITICAL", variant: "critical" })
  );
  assert.match(html, /CRITICAL/);
  assert.match(html, /text-neonRed/);
});

test("MetricCard renders title, value, and subtitle", () => {
  const { MetricCard } = loadTsxModule("src/components/ui/MetricCard.tsx");
  const html = renderToStaticMarkup(
    React.createElement(MetricCard, {
      title: "Stadium Health Index",
      value: "94%",
      subtitle: "Composite safety",
    })
  );
  assert.match(html, /Stadium Health Index/);
  assert.match(html, /94%/);
  assert.match(html, /Composite safety/);
});

test("AlertBanner renders accessible alert role and message", () => {
  const { AlertBanner } = loadTsxModule("src/components/ui/AlertBanner.tsx");
  const html = renderToStaticMarkup(
    React.createElement(AlertBanner, {
      severity: "error",
      title: "Connection Lost",
      message: "Unable to reach telemetry backend.",
    })
  );
  assert.match(html, /role="alert"/);
  assert.match(html, /Connection Lost/);
  assert.match(html, /Unable to reach telemetry backend\./);
});

test("ConfirmModal renders dialog only when open=true", () => {
  const { ConfirmModal } = loadTsxModule("src/components/ui/ConfirmModal.tsx");
  const closedHtml = renderToStaticMarkup(
    React.createElement(ConfirmModal, {
      open: false,
      title: "Approve Dispatch",
      description: "Confirm action",
      onConfirm: () => {},
      onCancel: () => {},
    })
  );
  assert.equal(closedHtml, "");

  const openHtml = renderToStaticMarkup(
    React.createElement(ConfirmModal, {
      open: true,
      title: "Approve Dispatch",
      description: "Confirm human authorization",
      onConfirm: () => {},
      onCancel: () => {},
    })
  );
  assert.match(openHtml, /role="dialog"/);
  assert.match(openHtml, /Approve Dispatch/);
  assert.match(openHtml, /Confirm human authorization/);
});

test("Centralized config derives WSS from HTTPS API URL", () => {
  const prevApi = process.env.NEXT_PUBLIC_API_URL;
  const prevWs = process.env.NEXT_PUBLIC_WS_URL;
  try {
    process.env.NEXT_PUBLIC_API_URL = "https://api.stadiummind.example.com/";
    delete process.env.NEXT_PUBLIC_WS_URL;
    const cfg = loadTsxModule("src/lib/config.ts");
    assert.equal(cfg.API_BASE_URL, "https://api.stadiummind.example.com");
    assert.equal(cfg.WS_BASE_URL, "wss://api.stadiummind.example.com");
  } finally {
    if (prevApi === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = prevApi;
    if (prevWs === undefined) delete process.env.NEXT_PUBLIC_WS_URL;
    else process.env.NEXT_PUBLIC_WS_URL = prevWs;
  }
});
