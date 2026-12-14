import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const REPO_ROOT = process.cwd();
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "nexus-logins-e2e-"));

const PORTS = {
  unified: 3200,
  erp: 3201,
  crm: 3202,
  teli: 3203,
};

const URLS = {
  unified: `http://127.0.0.1:${PORTS.unified}`,
  erp: `http://127.0.0.1:${PORTS.erp}`,
  crm: `http://127.0.0.1:${PORTS.crm}`,
  teli: `http://127.0.0.1:${PORTS.teli}`,
};

const SHARED_ENV = {
  ...process.env,
  NEXUS_DATA_DIR: DATA_DIR,
  NEXUS_CORE_URL: URLS.unified,
  NEXUS_UNIFIED_URL: URLS.unified,
  NEXUS_ERP_URL: URLS.erp,
  NEXUS_CRM_URL: URLS.crm,
  NEXUS_TELI_URL: URLS.teli,
  NEXT_PUBLIC_CORE_URL: URLS.unified,
  NEXT_PUBLIC_ERP_URL: URLS.erp,
  NEXT_PUBLIC_CRM_URL: URLS.crm,
  NEXT_PUBLIC_TELI_URL: URLS.teli,
  NEXUS_AUTH_SECRET: "test-separate-logins-secret-32chars!!",
  NEXUS_SERVICE_SECRET: "test-separate-service-secret-32ch!!",
  NEXUS_DEFAULT_PASSWORD: "NexusPass#2026",
};

const DEFAULT_PASS = "NexusPass#2026";
const processes = {};

function nextBinPath() {
  return path.join(REPO_ROOT, "node_modules", "next", "dist", "bin", "next");
}

async function waitForHealth(url, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}/api/health`);
}

async function startService(name, appDir, extraEnv = {}) {
  const port = PORTS[name];
  const cwd = path.join(REPO_ROOT, appDir);
  const child = spawn(
    process.execPath,
    [nextBinPath(), "start", "-p", String(port), "-H", "127.0.0.1"],
    {
      cwd,
      env: { ...SHARED_ENV, PORT: String(port), ...extraEnv },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  processes[name] = child;
  await waitForHealth(URLS[name]);
  return child;
}

async function waitUntilDown(url, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(`${url}/api/health`);
    } catch {
      return true;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Service at ${url} did not shut down in time`);
}

async function stopService(name) {
  const child = processes[name];
  if (!child || child.killed) return;
  if (process.platform === "win32") {
    try {
      execSync(
        `powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.ParentProcessId -eq ${child.pid} -or $_.ProcessId -eq ${child.pid} } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"`,
        { stdio: "ignore" }
      );
    } catch {}
    try {
      child.kill("SIGKILL");
    } catch {}
  } else {
    child.kill("SIGTERM");
  }
  delete processes[name];
  await waitUntilDown(URLS[name]);
}

async function stopAll() {
  for (const name of Object.keys(processes)) {
    await stopService(name);
  }
}

async function httpJson(url, options = {}) {
  const res = await fetch(url, {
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

let passedCount = 0;
async function runTest(name, fn) {
  process.stdout.write(`> Running ${name} ... `);
  await fn();
  passedCount++;
  console.log("PASS");
}

async function main() {
  try {
    console.log("Booting Unified Core, ERP, CRM, TELI on isolated ports 3200-3203...");
    await startService("unified", "core/frontend");
    await startService("erp", "erp/frontend");
    await startService("crm", "crm/frontend");
    await startService("teli", "teli/frontend");

    // TEST 1: Opening ERP URL displays the ERP login page
    await runTest("TEST 1: ERP URL displays dedicated ERP login page", async () => {
      const rootRes = await fetch(`${URLS.erp}/`, { redirect: "manual" });
      assert.ok([302, 307, 308].includes(rootRes.status));
      assert.ok((rootRes.headers.get("location") || "").includes("/login"));

      const loginHtml = (await (await fetch(`${URLS.erp}/login`)).text()).replace(/<!--[\s\S]*?-->/g, "");
      assert.ok(loginHtml.includes("NEXUS ERP Portal"));
      assert.ok(loginHtml.includes("ERP ONLY"));
      assert.ok(loginHtml.includes("erp11"));
      assert.ok(loginHtml.includes('data-platform-login="erp"'));
      assert.ok(!loginHtml.includes("Select Module"));
    });

    // TEST 2: Opening CRM URL displays the CRM login page
    await runTest("TEST 2: CRM URL displays dedicated CRM login page", async () => {
      const rootRes = await fetch(`${URLS.crm}/`, { redirect: "manual" });
      assert.ok([302, 307, 308].includes(rootRes.status));
      assert.ok((rootRes.headers.get("location") || "").includes("/login"));

      const loginHtml = (await (await fetch(`${URLS.crm}/login`)).text()).replace(/<!--[\s\S]*?-->/g, "");
      assert.ok(loginHtml.includes("NEXUS CRM Portal"));
      assert.ok(loginHtml.includes("CRM ONLY"));
      assert.ok(loginHtml.includes("crm11"));
      assert.ok(loginHtml.includes('data-platform-login="crm"'));
      assert.ok(!loginHtml.includes("Select Module"));
    });

    // TEST 3: Opening TELI URL displays the TELI login page
    await runTest("TEST 3: TELI URL displays dedicated TELI login page", async () => {
      const rootRes = await fetch(`${URLS.teli}/`, { redirect: "manual" });
      assert.ok([302, 307, 308].includes(rootRes.status));
      assert.ok((rootRes.headers.get("location") || "").includes("/login"));

      const loginHtml = (await (await fetch(`${URLS.teli}/login`)).text()).replace(/<!--[\s\S]*?-->/g, "");
      assert.ok(loginHtml.includes("NEXUS TELI Portal"));
      assert.ok(loginHtml.includes("TELI ONLY"));
      assert.ok(loginHtml.includes("teli11"));
      assert.ok(loginHtml.includes('data-platform-login="teli"'));
      assert.ok(!loginHtml.includes("Select Module"));
    });

    // TEST 4: ERP credentials, permissions, recovery, user mgmt, isolation
    await runTest("TEST 4: ERP auth, RBAC, password recovery & cross-platform block", async () => {
      const denied = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "crm.agent@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(denied.status, 403);

      const officerLogin = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "erp.admin@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(officerLogin.status, 200);
      assert.equal(officerLogin.json.issuedForPlatform, "erp");
      assert.ok(officerLogin.setCookie.includes("nexus_erp_session="));

      // Non-admin finance_officer cannot manage ERP users
      const forbiddenUsers = await httpJson(`${URLS.erp}/api/erp/users`, {
        headers: { Authorization: `Bearer ${officerLogin.json.accessToken}` },
      });
      assert.equal(forbiddenUsers.status, 403);

      // ERP token cannot open CRM or TELI
      const onCrm = await httpJson(`${URLS.crm}/api/auth/me`, {
        headers: { Authorization: `Bearer ${officerLogin.json.accessToken}` },
      });
      assert.equal(onCrm.status, 403);
      const onTeli = await httpJson(`${URLS.teli}/api/auth/me`, {
        headers: { Authorization: `Bearer ${officerLogin.json.accessToken}` },
      });
      assert.equal(onTeli.status, 403);

      // ERP Controller creates ERP-only user + resets password
      const adminLogin = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "erp.controller@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(adminLogin.status, 200);
      const created = await httpJson(`${URLS.erp}/api/erp/users`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminLogin.json.accessToken}` },
        body: JSON.stringify({
          email: "erp.clerk@nexus.internal",
          fullName: "ERP Ledger Clerk",
          password: "InitialPassword#1",
          role: "finance_officer",
        }),
      });
      assert.equal(created.status, 201);
      assert.deepEqual(created.json.user.allowedPlatforms, ["erp"]);

      const resetReq = await httpJson(`${URLS.erp}/api/auth/reset-password`, {
        method: "POST",
        body: JSON.stringify({ email: "erp.clerk@nexus.internal" }),
      });
      assert.equal(resetReq.status, 200);
      assert.ok(resetReq.json.resetToken);

      const resetDone = await httpJson(`${URLS.erp}/api/auth/reset-password`, {
        method: "PATCH",
        body: JSON.stringify({
          email: "erp.clerk@nexus.internal",
          resetToken: resetReq.json.resetToken,
          newPassword: "RotatedErpPass#2026",
        }),
      });
      assert.equal(resetDone.status, 200);

      const relogin = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "erp.clerk@nexus.internal", password: "RotatedErpPass#2026" }),
      });
      assert.equal(relogin.status, 200);

      // Dedicated user requested portal credential: erp11 / 7788
      const erp11Login = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ username: "erp11", password: "7788" }),
      });
      assert.equal(erp11Login.status, 200);
      assert.equal(erp11Login.json.issuedForPlatform, "erp");
      assert.equal(erp11Login.json.user.username, "erp11");
      assert.equal(
        (
          await httpJson(`${URLS.crm}/api/auth/login`, {
            method: "POST",
            body: JSON.stringify({ username: "erp11", password: "7788" }),
          })
        ).status,
        403
      );
    });

    // TEST 5: CRM credentials, permissions, recovery, user mgmt, isolation
    await runTest("TEST 5: CRM auth, RBAC, password recovery & cross-platform block", async () => {
      const denied = await httpJson(`${URLS.crm}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "erp.admin@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(denied.status, 403);

      const agentLogin = await httpJson(`${URLS.crm}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "crm.agent@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(agentLogin.status, 200);
      assert.equal(agentLogin.json.issuedForPlatform, "crm");
      assert.ok(agentLogin.setCookie.includes("nexus_crm_session="));

      const forbiddenUsers = await httpJson(`${URLS.crm}/api/crm/users`, {
        headers: { Authorization: `Bearer ${agentLogin.json.accessToken}` },
      });
      assert.equal(forbiddenUsers.status, 403);

      const onErp = await httpJson(`${URLS.erp}/api/auth/me`, {
        headers: { Authorization: `Bearer ${agentLogin.json.accessToken}` },
      });
      assert.equal(onErp.status, 403);

      const crmAdmin = await httpJson(`${URLS.crm}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "crm.manager@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(crmAdmin.status, 200);

      const created = await httpJson(`${URLS.crm}/api/crm/users`, {
        method: "POST",
        headers: { Authorization: `Bearer ${crmAdmin.json.accessToken}` },
        body: JSON.stringify({
          email: "crm.rep2@nexus.internal",
          fullName: "CRM Account Exec",
          password: "InitialPassword#1",
          role: "sales_agent",
        }),
      });
      assert.equal(created.status, 201);
      assert.deepEqual(created.json.user.allowedPlatforms, ["crm"]);

      const resetReq = await httpJson(`${URLS.crm}/api/auth/reset-password`, {
        method: "POST",
        body: JSON.stringify({ email: "crm.rep2@nexus.internal" }),
      });
      assert.equal(resetReq.status, 200);
      const resetDone = await httpJson(`${URLS.crm}/api/auth/reset-password`, {
        method: "PATCH",
        body: JSON.stringify({
          email: "crm.rep2@nexus.internal",
          resetToken: resetReq.json.resetToken,
          newPassword: "RotatedCrmPass#2026",
        }),
      });
      assert.equal(resetDone.status, 200);
      const relogin = await httpJson(`${URLS.crm}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "crm.rep2@nexus.internal", password: "RotatedCrmPass#2026" }),
      });
      assert.equal(relogin.status, 200);

      // Dedicated user requested portal credential: crm11 / 7788
      const crm11Login = await httpJson(`${URLS.crm}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ username: "crm11", password: "7788" }),
      });
      assert.equal(crm11Login.status, 200);
      assert.equal(crm11Login.json.issuedForPlatform, "crm");
      assert.equal(crm11Login.json.user.username, "crm11");
      assert.equal(
        (
          await httpJson(`${URLS.teli}/api/auth/login`, {
            method: "POST",
            body: JSON.stringify({ username: "crm11", password: "7788" }),
          })
        ).status,
        403
      );
    });

    // TEST 6: TELI credentials, permissions, recovery, user mgmt, isolation
    await runTest("TEST 6: TELI auth, RBAC, password recovery & cross-platform block", async () => {
      const denied = await httpJson(`${URLS.teli}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "crm.agent@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(denied.status, 403);

      const opsLogin = await httpJson(`${URLS.teli}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "teli.ops@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(opsLogin.status, 200);
      assert.equal(opsLogin.json.issuedForPlatform, "teli");
      assert.ok(opsLogin.setCookie.includes("nexus_teli_session="));

      const forbiddenUsers = await httpJson(`${URLS.teli}/api/teli/users`, {
        headers: { Authorization: `Bearer ${opsLogin.json.accessToken}` },
      });
      assert.equal(forbiddenUsers.status, 403);

      const onErp = await httpJson(`${URLS.erp}/api/auth/me`, {
        headers: { Authorization: `Bearer ${opsLogin.json.accessToken}` },
      });
      assert.equal(onErp.status, 403);

      const teliAdmin = await httpJson(`${URLS.teli}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "teli.supervisor@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(teliAdmin.status, 200);

      const created = await httpJson(`${URLS.teli}/api/teli/users`, {
        method: "POST",
        headers: { Authorization: `Bearer ${teliAdmin.json.accessToken}` },
        body: JSON.stringify({
          email: "teli.agent2@nexus.internal",
          fullName: "TELI Desk Agent",
          password: "InitialPassword#1",
          role: "call_operator",
        }),
      });
      assert.equal(created.status, 201);
      assert.deepEqual(created.json.user.allowedPlatforms, ["teli"]);

      const resetReq = await httpJson(`${URLS.teli}/api/auth/reset-password`, {
        method: "POST",
        body: JSON.stringify({ email: "teli.agent2@nexus.internal" }),
      });
      assert.equal(resetReq.status, 200);
      const resetDone = await httpJson(`${URLS.teli}/api/auth/reset-password`, {
        method: "PATCH",
        body: JSON.stringify({
          email: "teli.agent2@nexus.internal",
          resetToken: resetReq.json.resetToken,
          newPassword: "RotatedTeliPass#2026",
        }),
      });
      assert.equal(resetDone.status, 200);
      const relogin = await httpJson(`${URLS.teli}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "teli.agent2@nexus.internal", password: "RotatedTeliPass#2026" }),
      });
      assert.equal(relogin.status, 200);

      // Dedicated user requested portal credential: teli11 / 7788
      const teli11Login = await httpJson(`${URLS.teli}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ username: "teli11", password: "7788" }),
      });
      assert.equal(teli11Login.status, 200);
      assert.equal(teli11Login.json.issuedForPlatform, "teli");
      assert.equal(teli11Login.json.user.username, "teli11");
      assert.equal(
        (
          await httpJson(`${URLS.erp}/api/auth/login`, {
            method: "POST",
            body: JSON.stringify({ username: "teli11", password: "7788" }),
          })
        ).status,
        403
      );
    });

    // TEST 7: Isolated logout vs explicit centralized SSO logout
    await runTest("TEST 7: Isolated platform logout preserves others; SSO logout revokes all", async () => {
      const mErp = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "manager@nexus.internal", password: DEFAULT_PASS }),
      });
      const mCrm = await httpJson(`${URLS.crm}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "manager@nexus.internal", password: DEFAULT_PASS }),
      });
      const mTeli = await httpJson(`${URLS.teli}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "manager@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(mErp.status, 200);
      assert.equal(mCrm.status, 200);
      assert.equal(mTeli.status, 200);

      // Token issued on ERP must still be blocked on CRM even for manager@nexus.internal!
      const erpTokenOnCrm = await httpJson(`${URLS.crm}/api/auth/me`, {
        headers: { Authorization: `Bearer ${mErp.json.accessToken}` },
      });
      assert.equal(erpTokenOnCrm.status, 403);

      // Standard ERP logout revokes ONLY ERP session
      const erpOut = await httpJson(`${URLS.erp}/api/auth/me`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${mErp.json.accessToken}` },
      });
      assert.equal(erpOut.status, 200);
      assert.equal(erpOut.json.ssoLogout, false);

      const checkErp = await httpJson(`${URLS.erp}/api/auth/me`, {
        headers: { Authorization: `Bearer ${mErp.json.accessToken}` },
      });
      assert.equal(checkErp.status, 401);

      const checkCrm = await httpJson(`${URLS.crm}/api/auth/me`, {
        headers: { Authorization: `Bearer ${mCrm.json.accessToken}` },
      });
      assert.equal(checkCrm.status, 200);
      const checkTeli = await httpJson(`${URLS.teli}/api/auth/me`, {
        headers: { Authorization: `Bearer ${mTeli.json.accessToken}` },
      });
      assert.equal(checkTeli.status, 200);

      // Optional SSO exchange from Unified login
      const mUnified = await httpJson(`${URLS.unified}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "manager@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(mUnified.status, 200);
      const ssoErp = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ ssoToken: mUnified.json.accessToken }),
      });
      assert.equal(ssoErp.status, 200);
      assert.equal(ssoErp.json.issuedForPlatform, "erp");

      // Explicit centralized SSO logout revokes ALL active sessions for manager@nexus.internal
      const globalOut = await httpJson(`${URLS.crm}/api/auth/me?ssoLogout=true`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${mCrm.json.accessToken}` },
      });
      assert.equal(globalOut.status, 200);
      assert.equal(globalOut.json.ssoLogout, true);

      for (const [url, tok] of [
        [URLS.crm, mCrm.json.accessToken],
        [URLS.teli, mTeli.json.accessToken],
        [URLS.erp, ssoErp.json.accessToken],
        [URLS.unified, mUnified.json.accessToken],
      ]) {
        const res = await httpJson(`${url}/api/auth/me`, {
          headers: { Authorization: `Bearer ${tok}` },
        });
        assert.equal(res.status, 401, `Expected 401 after SSO logout at ${url}`);
      }
    });

    // TEST 8 & 9: Independent deployment & operation when other two + Unified are unavailable
    await runTest("TEST 8 & 9: Each platform operates independently with peers & Unified down", async () => {
      await stopService("unified");
      await stopService("crm");
      await stopService("teli");

      // Only ERP running: login + reports/settings work cleanly
      const erpRes = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "erp.admin@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(erpRes.status, 200);
      const erpReports = await httpJson(`${URLS.erp}/api/erp/reports`, {
        headers: { Authorization: `Bearer ${erpRes.json.accessToken}` },
      });
      assert.equal(erpReports.status, 200);

      // Swap to only CRM running
      await stopService("erp");
      await startService("crm", "crm/frontend");
      const crmRes = await httpJson(`${URLS.crm}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "crm.agent@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(crmRes.status, 200);
      const crmCustomers = await httpJson(`${URLS.crm}/api/crm/customers`, {
        headers: { Authorization: `Bearer ${crmRes.json.accessToken}` },
      });
      assert.equal(crmCustomers.status, 200);

      // Swap to only TELI running
      await stopService("crm");
      await startService("teli", "teli/frontend");
      const teliRes = await httpJson(`${URLS.teli}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "teli.ops@nexus.internal", password: DEFAULT_PASS }),
      });
      assert.equal(teliRes.status, 200);
      const teliCalls = await httpJson(`${URLS.teli}/api/teli/calls`, {
        headers: { Authorization: `Bearer ${teliRes.json.accessToken}` },
      });
      assert.equal(teliCalls.status, 200);
    });

    // TEST 10: All three platforms communicate through central integration architecture
    await runTest("TEST 10: Cross-platform central integration across all 3 isolated portals", async () => {
      await startService("unified", "core/frontend");
      await startService("erp", "erp/frontend");
      await startService("crm", "crm/frontend");

      const erpAuth = await httpJson(`${URLS.erp}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "erp.controller@nexus.internal", password: DEFAULT_PASS }),
      });
      const crmAuth = await httpJson(`${URLS.crm}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "crm.manager@nexus.internal", password: DEFAULT_PASS }),
      });
      const teliAuth = await httpJson(`${URLS.teli}/api/auth/login`, {
        method: "POST",
        body: JSON.stringify({ email: "teli.supervisor@nexus.internal", password: DEFAULT_PASS }),
      });

      const cust = await httpJson(`${URLS.crm}/api/crm/customers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${crmAuth.json.accessToken}` },
        body: JSON.stringify({
          name: "Aurora Robotics",
          companyName: "Aurora Robotics Inc",
          email: "billing@aurorarobotics.io",
          phone: "+1-555-0199",
        }),
      });
      assert.equal(cust.status, 201);
      const custId = cust.json.customer.id;

      const erpCheck = await httpJson(`${URLS.erp}/api/erp/customers`, {
        headers: { Authorization: `Bearer ${erpAuth.json.accessToken}` },
      });
      assert.equal(erpCheck.status, 200);
      assert.ok(
        erpCheck.json.customerRefs.some((c) => c.customerId === custId),
        "CRM customer should synchronize to ERP customerRefs"
      );

      const call = await httpJson(`${URLS.crm}/api/crm/calls/click-to-call`, {
        method: "POST",
        headers: { Authorization: `Bearer ${crmAuth.json.accessToken}` },
        body: JSON.stringify({
          customerId: custId,
          purpose: "Onboarding kickoff call",
        }),
      });
      assert.equal(call.status, 201);

      const teliCalls = await httpJson(`${URLS.teli}/api/teli/calls`, {
        headers: { Authorization: `Bearer ${teliAuth.json.accessToken}` },
      });
      assert.equal(teliCalls.status, 200);
      assert.ok(
        teliCalls.json.calls.some((c) => c.customerId === custId),
        "Click-to-call from CRM should execute and store in TELI"
      );

      const erpAfter = await httpJson(`${URLS.erp}/api/erp/customers`, {
        headers: { Authorization: `Bearer ${erpAuth.json.accessToken}` },
      });
      assert.equal(erpAfter.status, 200);
      assert.ok(
        erpAfter.json.expenses.some((e) => e.customerId === custId),
        "TELI call expense should synchronize to ERP"
      );
    });

    console.log(`\nALL ${passedCount}/9 TEST SUITES (10 ACCEPTANCE CRITERIA) PASSED!`);
  } finally {
    await stopAll();
    try {
      fs.rmSync(DATA_DIR, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error("\nSeparate Logins E2E Failed:", err);
  process.exit(1);
});
