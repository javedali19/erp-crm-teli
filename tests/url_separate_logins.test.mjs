import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const REPO_ROOT = process.cwd();
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "nexus-url-logins-"));
const PORT = 3301;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const SHARED_ENV = {
  ...process.env,
  PORT: String(PORT),
  NEXUS_DATA_DIR: DATA_DIR,
  NEXUS_CORE_URL: BASE_URL,
  NEXUS_UNIFIED_URL: BASE_URL,
  NEXUS_ERP_URL: BASE_URL,
  NEXUS_CRM_URL: BASE_URL,
  NEXUS_TELI_URL: BASE_URL,
  NEXT_PUBLIC_CORE_URL: BASE_URL,
  NEXT_PUBLIC_ERP_URL: BASE_URL,
  NEXT_PUBLIC_CRM_URL: BASE_URL,
  NEXT_PUBLIC_TELI_URL: BASE_URL,
  NEXUS_AUTH_SECRET: "test-url-logins-hmac-secret-32chars!",
  NEXUS_SERVICE_SECRET: "test-url-service-hmac-secret-32ch!",
  NEXUS_DEFAULT_PASSWORD: "NexusPass#2026",
  NEXUS_PORTAL_PASSWORD: "7788",
};

let serverProcess = null;

function nextBinPath() {
  return path.join(REPO_ROOT, "node_modules", "next", "dist", "bin", "next");
}

async function waitForHealth(timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${BASE_URL}/api/health`);
}

async function startServer() {
  serverProcess = spawn(
    process.execPath,
    [nextBinPath(), "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: path.join(REPO_ROOT, "core/frontend"),
      env: SHARED_ENV,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  await waitForHealth();
}

async function stopServer() {
  if (!serverProcess || serverProcess.killed) return;
  if (process.platform === "win32") {
    try {
      execSync(
        `powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.ParentProcessId -eq ${serverProcess.pid} -or $_.ProcessId -eq ${serverProcess.pid} } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"`,
        { stdio: "ignore" }
      );
    } catch {}
    try {
      serverProcess.kill("SIGKILL");
    } catch {}
  } else {
    serverProcess.kill("SIGTERM");
  }
  serverProcess = null;
}

function extractCookieValue(setCookieHeader, cookieName) {
  if (!setCookieHeader) return null;
  const regex = new RegExp(`${cookieName}=([^;]+)`);
  const m = setCookieHeader.match(regex);
  return m ? m[1] : null;
}

async function httpJson(urlPath, options = {}) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return {
    status: res.status,
    ok: res.ok,
    json,
    text,
    setCookie: res.headers.get("set-cookie") || "",
  };
}

let passed = 0;
async function runTest(label, fn) {
  process.stdout.write(`> ${label} ... `);
  await fn();
  passed++;
  console.log("PASS");
}

async function main() {
  try {
    console.log(`Booting single-port Next.js portal on ${BASE_URL}...`);
    await startServer();

    let erpToken = "";
    let erpCookie = "";
    let crmToken = "";
    let crmCookie = "";
    let teliToken = "";
    let teliCookie = "";

    // TEST 1: /login/erp displays ERP login page
    await runTest("TEST 1: /login/erp renders ERP-specific login page", async () => {
      const res = await fetch(`${BASE_URL}/login/erp`);
      assert.equal(res.status, 200);
      const html = (await res.text()).replace(/<!--[\s\S]*?-->/g, "");
      assert.ok(html.includes("NEXUS ERP Portal"));
      assert.ok(html.includes("ERP ONLY"));
      assert.ok(html.includes("erp11"));
      assert.ok(html.includes("Remember me on this platform"));
      assert.ok(html.includes("Recover ERP password"));
      assert.ok(html.includes('data-platform-login="erp"'));
    });

    // TEST 2: /login/crm displays CRM login page
    await runTest("TEST 2: /login/crm renders CRM-specific login page", async () => {
      const res = await fetch(`${BASE_URL}/login/crm`);
      assert.equal(res.status, 200);
      const html = (await res.text()).replace(/<!--[\s\S]*?-->/g, "");
      assert.ok(html.includes("NEXUS CRM Portal"));
      assert.ok(html.includes("CRM ONLY"));
      assert.ok(html.includes("crm11"));
      assert.ok(html.includes('data-platform-login="crm"'));
    });

    // TEST 3: /login/teli displays TELI login page + root /login links all three
    await runTest("TEST 3: /login/teli renders TELI login page & /login shows 3 links", async () => {
      const res = await fetch(`${BASE_URL}/login/teli`);
      assert.equal(res.status, 200);
      const html = (await res.text()).replace(/<!--[\s\S]*?-->/g, "");
      assert.ok(html.includes("NEXUS TELI Portal"));
      assert.ok(html.includes("TELI ONLY"));
      assert.ok(html.includes("teli11"));
      assert.ok(html.includes('data-platform-login="teli"'));

      const rootHtml = await (await fetch(`${BASE_URL}/login`)).text();
      assert.ok(rootHtml.includes("/login/erp"));
      assert.ok(rootHtml.includes("/login/crm"));
      assert.ok(rootHtml.includes("/login/teli"));
    });

    // TEST 4: Login ERP -> verify /erp/dashboard and ERP API data
    await runTest("TEST 4: Login ERP (erp11/7788) & open /erp/dashboard", async () => {
      const login = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: "erp11",
          password: "7788",
          platform: "erp",
          rememberMe: true,
        }),
      });
      assert.equal(login.status, 200);
      assert.equal(login.json.issuedForPlatform, "erp");
      erpToken = login.json.accessToken;
      erpCookie = extractCookieValue(login.setCookie, "nexus_erp_session");
      assert.ok(erpCookie, "nexus_erp_session cookie must be set");

      const dash = await fetch(`${BASE_URL}/erp/dashboard`, {
        headers: { Cookie: `nexus_erp_session=${erpCookie}` },
        redirect: "manual",
      });
      assert.equal(dash.status, 200);

      const reports = await httpJson("/api/erp/reports", {
        headers: { Authorization: `Bearer ${erpToken}` },
      });
      assert.equal(reports.status, 200);
      assert.equal(reports.json.pillar, "erp");
      assert.ok(reports.json.settings);
      assert.ok(Array.isArray(reports.json.notifications));
    });

    // TEST 5: Login CRM -> verify /crm/dashboard and CRM API data
    await runTest("TEST 5: Login CRM (crm11/7788) & open /crm/dashboard", async () => {
      const login = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: "crm11",
          password: "7788",
          platform: "crm",
          rememberMe: true,
        }),
      });
      assert.equal(login.status, 200);
      assert.equal(login.json.issuedForPlatform, "crm");
      crmToken = login.json.accessToken;
      crmCookie = extractCookieValue(login.setCookie, "nexus_crm_session");
      assert.ok(crmCookie, "nexus_crm_session cookie must be set");

      const dash = await fetch(`${BASE_URL}/crm/dashboard`, {
        headers: { Cookie: `nexus_crm_session=${crmCookie}` },
        redirect: "manual",
      });
      assert.equal(dash.status, 200);

      const reports = await httpJson("/api/crm/reports", {
        headers: { Authorization: `Bearer ${crmToken}` },
      });
      assert.equal(reports.status, 200);
      assert.equal(reports.json.pillar, "crm");
      assert.ok(reports.json.settings);
      assert.ok(Array.isArray(reports.json.notifications));
    });

    // TEST 6: Login TELI -> verify /teli/dashboard and TELI API data
    await runTest("TEST 6: Login TELI (teli11/7788) & open /teli/dashboard", async () => {
      const login = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: "teli11",
          password: "7788",
          platform: "teli",
          rememberMe: true,
        }),
      });
      assert.equal(login.status, 200);
      assert.equal(login.json.issuedForPlatform, "teli");
      teliToken = login.json.accessToken;
      teliCookie = extractCookieValue(login.setCookie, "nexus_teli_session");
      assert.ok(teliCookie, "nexus_teli_session cookie must be set");

      const dash = await fetch(`${BASE_URL}/teli/dashboard`, {
        headers: { Cookie: `nexus_teli_session=${teliCookie}` },
        redirect: "manual",
      });
      assert.equal(dash.status, 200);

      const reports = await httpJson("/api/teli/reports", {
        headers: { Authorization: `Bearer ${teliToken}` },
      });
      assert.equal(reports.status, 200);
      assert.equal(reports.json.pillar, "teli");
      assert.ok(reports.json.settings);
      assert.ok(Array.isArray(reports.json.notifications));
    });

    // TEST 7: Verify each platform exposes only its own module routes and rejects cross-module navigation
    await runTest("TEST 7: Platform routes & modules are strictly isolated", async () => {
      for (const p of ["/erp/invoices", "/erp/payments", "/erp/accounting", "/erp/inventory", "/erp/users", "/erp/settings"]) {
        const res = await fetch(`${BASE_URL}${p}`, {
          headers: { Cookie: `nexus_erp_session=${erpCookie}` },
          redirect: "manual",
        });
        assert.equal(res.status, 200, `ERP route ${p} should return 200`);
      }

      for (const p of ["/crm/customers", "/crm/leads", "/crm/deals", "/crm/quotes", "/crm/users", "/crm/settings"]) {
        const res = await fetch(`${BASE_URL}${p}`, {
          headers: { Cookie: `nexus_crm_session=${crmCookie}` },
          redirect: "manual",
        });
        assert.equal(res.status, 200, `CRM route ${p} should return 200`);
      }

      for (const p of ["/teli/call-center", "/teli/voice-calls", "/teli/voice-agent", "/teli/whatsapp", "/teli/users", "/teli/settings"]) {
        const res = await fetch(`${BASE_URL}${p}`, {
          headers: { Cookie: `nexus_teli_session=${teliCookie}` },
          redirect: "manual",
        });
        assert.equal(res.status, 200, `TELI route ${p} should return 200`);
      }

      // Cross-platform route probes rejected by Edge middleware
      const erpToCrm = await fetch(`${BASE_URL}/crm/deals`, {
        headers: { Cookie: `nexus_erp_session=${erpCookie}` },
        redirect: "manual",
      });
      assert.equal(erpToCrm.status, 307);
      assert.ok((erpToCrm.headers.get("location") || "").includes("/unauthorized?required=crm"));

      const teliToErp = await fetch(`${BASE_URL}/erp/invoices`, {
        headers: { Cookie: `nexus_teli_session=${teliCookie}` },
        redirect: "manual",
      });
      assert.equal(teliToErp.status, 307);
      assert.ok((teliToErp.headers.get("location") || "").includes("/unauthorized?required=erp"));
    });

    // TEST 8: Attempt cross-platform access with unauthorized credentials
    await runTest("TEST 8: Cross-platform login & manual URL access rejected", async () => {
      const crmOnErpLogin = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "crm11", password: "7788", platform: "erp" }),
      });
      assert.equal(crmOnErpLogin.status, 403);

      const teliOnCrmLogin = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "teli11", password: "7788", platform: "crm" }),
      });
      assert.equal(teliOnCrmLogin.status, 403);

      // CRM-only cookie attempting manual /erp/dashboard navigation
      const crmToErpRoute = await fetch(`${BASE_URL}/erp/dashboard`, {
        headers: { Cookie: `nexus_crm_session=${crmCookie}` },
        redirect: "manual",
      });
      assert.equal(crmToErpRoute.status, 307);
      assert.ok(
        (crmToErpRoute.headers.get("location") || "").includes("/unauthorized?required=erp")
      );

      // Copying CRM token into nexus_erp_session cookie must STILL fail verification
      const forgedErpCookie = await fetch(`${BASE_URL}/erp/dashboard`, {
        headers: { Cookie: `nexus_erp_session=${crmCookie}` },
        redirect: "manual",
      });
      assert.equal(forgedErpCookie.status, 307);
      assert.ok(
        (forgedErpCookie.headers.get("location") || "").includes("/unauthorized?required=erp")
      );
    });

    // TEST 9: Direct URL access without authentication redirects to platform login
    await runTest("TEST 9: Unauthenticated URLs redirect to matching /login/<platform>", async () => {
      const erpUnauth = await fetch(`${BASE_URL}/erp/dashboard`, { redirect: "manual" });
      assert.equal(erpUnauth.status, 307);
      assert.ok((erpUnauth.headers.get("location") || "").includes("/login/erp"));

      const crmUnauth = await fetch(`${BASE_URL}/crm/dashboard`, { redirect: "manual" });
      assert.equal(crmUnauth.status, 307);
      assert.ok((crmUnauth.headers.get("location") || "").includes("/login/crm"));

      const teliUnauth = await fetch(`${BASE_URL}/teli/dashboard`, { redirect: "manual" });
      assert.equal(teliUnauth.status, 307);
      assert.ok((teliUnauth.headers.get("location") || "").includes("/login/teli"));
    });

    // TEST 10: Platform-specific logout revokes only target session unless ssoLogout=true
    await runTest("TEST 10: Platform-specific logout isolates revocation & clears target cookie", async () => {
      const outRes = await httpJson("/api/auth/me?platform=erp", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${erpToken}` },
      });
      assert.equal(outRes.status, 200);
      assert.equal(outRes.json.platform, "erp");
      assert.equal(outRes.json.ssoLogout, false);

      const erpMeAfter = await httpJson("/api/auth/me?platform=erp", {
        headers: { Authorization: `Bearer ${erpToken}` },
      });
      assert.equal(erpMeAfter.status, 401);

      // CRM & TELI sessions still valid
      const crmMeStill = await httpJson("/api/auth/me?platform=crm", {
        headers: { Authorization: `Bearer ${crmToken}` },
      });
      assert.equal(crmMeStill.status, 200);
      const teliMeStill = await httpJson("/api/auth/me?platform=teli", {
        headers: { Authorization: `Bearer ${teliToken}` },
      });
      assert.equal(teliMeStill.status, 200);

      // Re-login ERP for integration tests below
      const relogin = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "erp11", password: "7788", platform: "erp" }),
      });
      erpToken = relogin.json.accessToken;
      erpCookie = extractCookieValue(relogin.setCookie, "nexus_erp_session");
    });

    // TEST 11: Invalid credentials rejected cleanly
    await runTest("TEST 11: Invalid credentials rejected with 401", async () => {
      const badPass = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "erp11", password: "wrong-password", platform: "erp" }),
      });
      assert.equal(badPass.status, 401);

      const unknownUser = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "nobody99", password: "7788", platform: "crm" }),
      });
      assert.equal(unknownUser.status, 401);
    });

    // TEST 12: Suspended accounts blocked at login & immediately revoked when suspended mid-session
    await runTest("TEST 12: Suspended accounts blocked on login and active session revocation", async () => {
      const suspLogin = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "suspended", password: "7788", platform: "erp" }),
      });
      assert.equal(suspLogin.status, 403);
      assert.ok((suspLogin.json.error || "").toLowerCase().includes("suspended"));

      // Create active ERP user, log in, then suspend them via ERP admin API
      const tempUser = await httpJson("/api/erp/users", {
        method: "POST",
        headers: { Authorization: `Bearer ${erpToken}` },
        body: JSON.stringify({
          username: "erptemp",
          email: "erptemp@nexus.internal",
          fullName: "Temporary ERP User",
          password: "TempPass#2026",
          role: "finance_officer",
        }),
      });
      assert.equal(tempUser.status, 201);

      const tempLogin = await httpJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "erptemp", password: "TempPass#2026", platform: "erp" }),
      });
      assert.equal(tempLogin.status, 200);
      const tempToken = tempLogin.json.accessToken;

      const suspendRes = await httpJson("/api/erp/users", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${erpToken}` },
        body: JSON.stringify({ userId: tempUser.json.user.id, isActive: false }),
      });
      assert.equal(suspendRes.status, 200);
      assert.equal(suspendRes.json.user.isActive, false);

      const afterSuspend = await httpJson("/api/erp/reports", {
        headers: { Authorization: `Bearer ${tempToken}` },
      });
      assert.ok([401, 403].includes(afterSuspend.status));
    });

    // TEST 13: Backend API authorization checks
    await runTest("TEST 13: Backend APIs reject missing & cross-platform tokens", async () => {
      assert.equal((await httpJson("/api/erp/invoices")).status, 401);
      assert.equal((await httpJson("/api/crm/customers")).status, 401);
      assert.equal((await httpJson("/api/teli/calls")).status, 401);

      assert.equal(
        (
          await httpJson("/api/erp/invoices", {
            headers: { Authorization: `Bearer ${crmToken}` },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await httpJson("/api/crm/customers", {
            headers: { Authorization: `Bearer ${teliToken}` },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await httpJson("/api/teli/calls", {
            headers: { Authorization: `Bearer ${erpToken}` },
          })
        ).status,
        403
      );
    });

    // TEST 14: Existing cross-platform integrations work on single :3301 app
    await runTest("TEST 14: Cross-platform CRM <-> ERP <-> TELI integrations pass on same host", async () => {
      const cust = await httpJson("/api/crm/customers", {
        method: "POST",
        headers: { Authorization: `Bearer ${crmToken}` },
        body: JSON.stringify({
          name: "Helios Biotech",
          companyName: "Helios Biotech Ltd",
          email: "ap@heliosbio.com",
          phone: "+1-555-0144",
        }),
      });
      assert.equal(cust.status, 201);
      const customerId = cust.json.customer.id;

      const erpCusts = await httpJson("/api/erp/customers", {
        headers: { Authorization: `Bearer ${erpToken}` },
      });
      assert.equal(erpCusts.status, 200);
      assert.ok(erpCusts.json.customerRefs.some((c) => c.customerId === customerId));

      const call = await httpJson("/api/crm/calls/click-to-call", {
        method: "POST",
        headers: { Authorization: `Bearer ${crmToken}` },
        body: JSON.stringify({ customerId, purpose: "Contract renewal" }),
      });
      assert.equal(call.status, 201);

      const teliCalls = await httpJson("/api/teli/calls", {
        headers: { Authorization: `Bearer ${teliToken}` },
      });
      assert.equal(teliCalls.status, 200);
      assert.ok(teliCalls.json.calls.some((c) => c.customerId === customerId));

      const erpExpenses = await httpJson("/api/erp/customers", {
        headers: { Authorization: `Bearer ${erpToken}` },
      });
      assert.ok(erpExpenses.json.expenses.some((e) => e.customerId === customerId));
    });

    console.log(`\nALL ${passed}/14 URL-BASED LOGIN & DASHBOARD ACCEPTANCE TESTS PASSED!`);
  } finally {
    await stopServer();
    try {
      fs.rmSync(DATA_DIR, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error("\nURL-Based Separate Logins Test Failed:", err);
  process.exit(1);
});
