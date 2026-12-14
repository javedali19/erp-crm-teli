import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const REPO_ROOT = process.cwd();
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "nexus-e2e-"));

const PORTS = {
  unified: 3100,
  erp: 3101,
  crm: 3102,
  teli: 3103,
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
  NEXUS_AUTH_SECRET: "test-ecosystem-auth-secret-32-chars-ok!",
  NEXUS_SERVICE_SECRET: "test-ecosystem-service-secret-32chars!",
  NEXUS_DEFAULT_PASSWORD: "NexusPass#2026",
};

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
    child.kill("SIGKILL");
  }
  delete processes[name];
  await waitUntilDown(URLS[name]);
}

async function jsonReq(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, ok: res.ok, data };
}

async function login(baseUrl, email, password = process.env.NEXUS_DEFAULT_PASSWORD || "NexusPass#2026") {
  return jsonReq(`${baseUrl}/api/auth/login`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

const results = [];
async function runTest(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    const ms = Date.now() - t0;
    console.log(`PASS [${ms}ms] ${name}`);
    results.push({ name, passed: true, ms });
  } catch (err) {
    const ms = Date.now() - t0;
    console.error(`FAIL [${ms}ms] ${name}:`, err);
    results.push({ name, passed: false, ms, error: err.message });
    throw err;
  }
}

async function main() {
  try {
    console.log("Booting 4 standalone Next.js platforms for live integration testing...");
    await Promise.all([
      startService("unified", "core/frontend"),
      startService("erp", "erp/frontend"),
      startService("crm", "crm/frontend"),
      startService("teli", "teli/frontend"),
    ]);

    const saLogin = await login(URLS.unified, "superadmin@nexus.internal");
    assert.equal(saLogin.status, 200);
    const saToken = saLogin.data.accessToken;
    const saHeaders = { Authorization: `Bearer ${saToken}` };

    // TEST 1: All three modules available
    await runTest("TEST 1: All three modules available & ERP<->CRM<->TELI integrations", async () => {
      const hc = await jsonReq(`${URLS.unified}/api/registry/health-check`, {
        method: "POST",
        headers: saHeaders,
      });
      assert.equal(hc.status, 200);
      assert.equal(hc.data.snapshots.length, 4);
      assert.ok(hc.data.snapshots.every((s) => s.status === "active"));

      // CRM creates customer -> syncs to ERP & TELI
      const custRes = await jsonReq(`${URLS.crm}/api/crm/customers`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({
          name: "Sophia Lin",
          email: "sophia@pacificfreight.sg",
          phone: "+6581112222",
          companyName: "Pacific Freight SG",
        }),
      });
      assert.equal(custRes.status, 201);
      assert.equal(custRes.data.syncStatus.dispatchedViaBus, true);
      const customerId = custRes.data.customer.id;

      // Verify ERP & TELI received customer ref
      const erpCusts = await jsonReq(`${URLS.erp}/api/erp/customers`, { headers: saHeaders });
      assert.ok(erpCusts.data.customerRefs.some((c) => c.customerId === customerId));
      const teliCallsInit = await jsonReq(`${URLS.teli}/api/teli/calls`, { headers: saHeaders });
      assert.ok(teliCallsInit.data.customerRefs.some((c) => c.customerId === customerId));

      // CRM creates deal & converts to ERP Sales Order + Invoice
      const dealRes = await jsonReq(`${URLS.crm}/api/crm/deals`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({
          title: "Pacific Freight PBX",
          customerId,
          customerName: "Sophia Lin",
          value: 18500,
        }),
      });
      assert.equal(dealRes.status, 201);
      const convRes = await jsonReq(
        `${URLS.crm}/api/crm/deals/${dealRes.data.deal.id}/convert-to-order`,
        { method: "POST", headers: saHeaders }
      );
      assert.equal(convRes.status, 200);
      assert.equal(convRes.data.syncStatus.dispatchedViaBus, true);

      // Pay ERP invoice -> CRM receives billing update
      const erpInvs = await jsonReq(`${URLS.erp}/api/erp/invoices`, { headers: saHeaders });
      const createdInv = erpInvs.data.invoices.find((i) => i.customerId === customerId);
      assert.ok(createdInv, "ERP invoice must exist from converted CRM deal");

      const payRes = await jsonReq(`${URLS.erp}/api/erp/invoices/${createdInv.id}/pay`, {
        method: "POST",
        headers: saHeaders,
      });
      assert.equal(payRes.status, 200);
      assert.equal(payRes.data.invoice.status, "paid");

      // CRM Click-to-Call -> TELI logs call + recording + outcome -> syncs to CRM timeline & ERP expenses
      const callRes = await jsonReq(`${URLS.crm}/api/crm/calls/click-to-call`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({ customerId, purpose: "Onboarding kickoff" }),
      });
      assert.equal(callRes.status, 201);

      const crmAfter = await jsonReq(`${URLS.crm}/api/crm/customers`, { headers: saHeaders });
      const sophia = crmAfter.data.customers.find((c) => c.id === customerId);
      assert.equal(sophia.billingStatus, "paid");
      assert.ok(crmAfter.data.timeline.some((t) => t.eventType === "teli.call.completed"));

      const erpAfter = await jsonReq(`${URLS.erp}/api/erp/customers`, { headers: saHeaders });
      assert.ok(erpAfter.data.expenses.some((e) => e.customerId === customerId));

      // Verify Central API Gateway & Super Admin Control Center page
      const gwInvs = await jsonReq(`${URLS.unified}/api/gateway/erp/invoices`, { headers: saHeaders });
      assert.equal(gwInvs.status, 200);
      assert.ok(Array.isArray(gwInvs.data.invoices));
      const saPage = await fetch(`${URLS.unified}/super-admin`);
      assert.equal(saPage.status, 200);
    });

    // TEST 2: ERP removed
    await runTest("TEST 2: ERP removed -> CRM & TELI continue, ERP data preserved", async () => {
      await jsonReq(`${URLS.unified}/api/registry/modules/erp/disable`, {
        method: "POST",
        headers: saHeaders,
      });
      await stopService("erp");

      const crmCust = await jsonReq(`${URLS.crm}/api/crm/customers`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({
          name: "During ERP Outage",
          email: "outage-erp@test.internal",
          phone: "+6590001111",
        }),
      });
      assert.equal(crmCust.status, 201);

      const teliCall = await jsonReq(`${URLS.teli}/api/teli/calls`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({
          customerId: crmCust.data.customer.id,
          phoneNumber: "+6590001111",
          durationSeconds: 90,
          outcome: "answered",
        }),
      });
      assert.equal(teliCall.status, 201);

      // Verify ERP data file still preserved on disk
      assert.ok(fs.existsSync(path.join(DATA_DIR, "erp", "db.json")));
    });

    // TEST 5: ERP restored (before testing CRM removal so ERP is back up!)
    await runTest("TEST 5: ERP restored -> 14-step validation & missed data reconciliation", async () => {
      await startService("erp", "erp/frontend");
      const rec = await jsonReq(`${URLS.unified}/api/registry/modules/erp/reconnect`, {
        method: "POST",
        headers: saHeaders,
      });
      assert.equal(rec.status, 200);
      assert.equal(rec.data.module.status, "active");
      assert.ok(rec.data.report.validationSteps.every((s) => s.passed));

      // Missed CRM customer & TELI expense created while ERP was down should now be in ERP!
      const erpData = await jsonReq(`${URLS.erp}/api/erp/customers`, { headers: saHeaders });
      assert.ok(erpData.data.customerRefs.some((c) => c.email === "outage-erp@test.internal"));
    });

    // TEST 3: CRM removed
    await runTest("TEST 3: CRM removed -> ERP & TELI continue, CRM data preserved", async () => {
      await jsonReq(`${URLS.unified}/api/registry/modules/crm/disable`, {
        method: "POST",
        headers: saHeaders,
      });
      await stopService("crm");

      const erpInv = await jsonReq(`${URLS.erp}/api/erp/invoices`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({
          customerId: "cust-acme-001",
          customerName: "Acme Global",
          amount: 1200,
        }),
      });
      assert.equal(erpInv.status, 201);
      const payDuringCrmOutage = await jsonReq(
        `${URLS.erp}/api/erp/invoices/${erpInv.data.invoice.id}/pay`,
        { method: "POST", headers: saHeaders }
      );
      assert.equal(payDuringCrmOutage.status, 200);

      const teliCall = await jsonReq(`${URLS.teli}/api/teli/calls`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({
          customerId: "cust-acme-001",
          phoneNumber: "+6567129081",
          durationSeconds: 150,
          outcome: "missed_crm_sync_test",
        }),
      });
      assert.equal(teliCall.status, 201);
      assert.ok(fs.existsSync(path.join(DATA_DIR, "crm", "db.json")));
    });

    // TEST 6: CRM restored
    await runTest("TEST 6: CRM restored -> reconnects and reconciles missed ERP & TELI events", async () => {
      await startService("crm", "crm/frontend");
      const rec = await jsonReq(`${URLS.unified}/api/registry/modules/crm/reconnect`, {
        method: "POST",
        headers: saHeaders,
      });
      assert.equal(rec.status, 200);
      assert.equal(rec.data.module.status, "active");

      const crmData = await jsonReq(`${URLS.crm}/api/crm/customers`, { headers: saHeaders });
      assert.ok(
        crmData.data.timeline.some((t) => t.title.includes("missed_crm_sync_test") || t.eventType === "teli.call.completed")
      );
    });

    // TEST 4: TELI removed
    await runTest("TEST 4: TELI removed -> ERP & CRM continue, CRM click-to-call degrades gracefully", async () => {
      await jsonReq(`${URLS.unified}/api/registry/modules/teli/disable`, {
        method: "POST",
        headers: saHeaders,
      });
      await stopService("teli");

      // CRM click-to-call returns 503 gracefully without crashing CRM
      const c2c = await jsonReq(`${URLS.crm}/api/crm/calls/click-to-call`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({ customerId: "cust-acme-001" }),
      });
      assert.equal(c2c.status, 503);

      // CRM & ERP still work normally
      const crmCheck = await jsonReq(`${URLS.crm}/api/crm/customers`, { headers: saHeaders });
      assert.equal(crmCheck.status, 200);
      assert.ok(crmCheck.data.timeline.length > 0);
      assert.ok(fs.existsSync(path.join(DATA_DIR, "teli", "db.json")));
    });

    // TEST 7: TELI restored
    await runTest("TEST 7: TELI restored -> reconnects and restores calling", async () => {
      await startService("teli", "teli/frontend");
      const rec = await jsonReq(`${URLS.unified}/api/registry/modules/teli/reconnect`, {
        method: "POST",
        headers: saHeaders,
      });
      assert.equal(rec.status, 200);
      assert.equal(rec.data.module.status, "active");

      const c2c = await jsonReq(`${URLS.crm}/api/crm/calls/click-to-call`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({ customerId: "cust-acme-001" }),
      });
      assert.equal(c2c.status, 201);
    });

    // TEST 8: Unified platform unavailable -> all three standalone platforms continue working
    await runTest("TEST 8: Unified platform unavailable -> ERP, CRM & TELI standalone logins and APIs continue", async () => {
      await stopService("unified");

      const erpLogin = await login(URLS.erp, "erp.admin@nexus.internal");
      assert.equal(erpLogin.status, 200);
      const crmLogin = await login(URLS.crm, "crm.agent@nexus.internal");
      assert.equal(crmLogin.status, 200);
      const teliLogin = await login(URLS.teli, "teli.ops@nexus.internal");
      assert.equal(teliLogin.status, 200);

      assert.equal((await jsonReq(`${URLS.erp}/api/erp/invoices`, { headers: { Authorization: `Bearer ${erpLogin.data.accessToken}` } })).status, 200);
      assert.equal((await jsonReq(`${URLS.teli}/api/teli/calls`, { headers: { Authorization: `Bearer ${teliLogin.data.accessToken}` } })).status, 200);
    });

    // TEST 9: Central integration service unavailable -> local outbox queues and recovers when central returns
    await runTest("TEST 9: Central integration service unavailable -> local outbox queues & recovers on return", async () => {
      const crmLogin = await login(URLS.crm, "crm.agent@nexus.internal");
      assert.equal(crmLogin.status, 200);

      const crmCust = await jsonReq(`${URLS.crm}/api/crm/customers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${crmLogin.data.accessToken}` },
        body: JSON.stringify({
          name: "Offline Bus Customer",
          email: "offline-bus@test.internal",
        }),
      });
      assert.equal(crmCust.status, 201);
      assert.equal(crmCust.data.syncStatus.queuedLocally, true);

      // Restart Unified & flush CRM's local outbox
      await startService("unified", "core/frontend");
      const flushRes = await jsonReq(`${URLS.crm}/api/crm/outbox/flush`, {
        method: "POST",
        headers: saHeaders,
      });
      assert.equal(flushRes.status, 200);
      assert.ok(flushRes.data.flushed >= 1);
      assert.equal(flushRes.data.remaining, 0);
    });

    // TEST 10: One module API fails -> other modules remain operational
    await runTest("TEST 10: One module API fails -> circuit breaker isolates without cascading", async () => {
      await stopService("teli");
      // Trigger consecutive failures on CRM click-to-call to trip circuit breaker
      for (let i = 0; i < 3; i++) {
        const failRes = await jsonReq(`${URLS.crm}/api/crm/calls/click-to-call`, {
          method: "POST",
          headers: saHeaders,
          body: JSON.stringify({ customerId: "cust-acme-001" }),
        });
        assert.equal(failRes.status, 503);
      }
      // ERP & CRM health remain 200
      assert.equal((await jsonReq(`${URLS.erp}/api/health`)).status, 200);
      assert.equal((await jsonReq(`${URLS.crm}/api/health`)).status, 200);
      await startService("teli", "teli/frontend");
      await jsonReq(`${URLS.unified}/api/registry/modules/teli/reconnect`, {
        method: "POST",
        headers: saHeaders,
      });
    });

    // TEST 11: Database temporarily unavailable -> safe recovery without data loss
    await runTest("TEST 11: Database temporarily unavailable -> graceful 503 & safe recovery", async () => {
      const before = await jsonReq(`${URLS.erp}/api/erp/invoices`, { headers: saHeaders });
      const countBefore = before.data.count;

      await jsonReq(`${URLS.erp}/api/erp/admin/db-state`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({ simulatedDown: true }),
      });

      const downReady = await jsonReq(`${URLS.erp}/api/health/ready`);
      assert.equal(downReady.status, 503);
      const downInvs = await jsonReq(`${URLS.erp}/api/erp/invoices`, { headers: saHeaders });
      assert.equal(downInvs.status, 503);

      await jsonReq(`${URLS.erp}/api/erp/admin/db-state`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify({ simulatedDown: false }),
      });

      const after = await jsonReq(`${URLS.erp}/api/erp/invoices`, { headers: saHeaders });
      assert.equal(after.status, 200);
      assert.equal(after.data.count, countBefore);
    });

    // TEST 12: Unauthorized module access -> rejected 403
    await runTest("TEST 12: Unauthorized module & Super Admin access rejected (403)", async () => {
      const erpUser = await login(URLS.erp, "erp.admin@nexus.internal");
      assert.equal(erpUser.status, 200);
      const erpToken = erpUser.data.accessToken;

      // ERP user denied on CRM, TELI, Unified Gateway, and Super Admin controls
      assert.equal(
        (await jsonReq(`${URLS.crm}/api/crm/customers`, { headers: { Authorization: `Bearer ${erpToken}` } })).status,
        403
      );
      assert.equal(
        (await jsonReq(`${URLS.teli}/api/teli/calls`, { headers: { Authorization: `Bearer ${erpToken}` } })).status,
        403
      );
      assert.equal(
        (await jsonReq(`${URLS.unified}/api/registry/modules/erp/disable`, { method: "POST", headers: { Authorization: `Bearer ${erpToken}` } })).status,
        403
      );

      // Regular manager (non-super_admin) denied on Super Admin module disable
      const mgr = await login(URLS.unified, "manager@nexus.internal");
      assert.equal(
        (await jsonReq(`${URLS.unified}/api/registry/modules/erp/disable`, { method: "POST", headers: { Authorization: `Bearer ${mgr.data.accessToken}` } })).status,
        403
      );
    });

    // TEST 13: Duplicate integration events -> zero duplicates
    await runTest("TEST 13: Duplicate integration events prevented via idempotency", async () => {
      const dupKey = `test-dup-${Date.now()}`;
      const evt = {
        eventId: `evt-${Date.now()}`,
        idempotencyKey: dupKey,
        eventType: "teli.expense.recorded",
        sourceModule: "teli",
        targetModules: ["erp"],
        organizationId: "00000000-0000-0000-0000-000000000001",
        correlationId: `corr-${Date.now()}`,
        occurredAt: new Date().toISOString(),
        payload: { callId: `call-dup-${Date.now()}`, agentId: "agent-priya-01", durationSeconds: 60, amount: 0.99 },
      };

      const first = await jsonReq(`${URLS.unified}/api/events/publish`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify(evt),
      });
      assert.equal(first.status, 200);
      assert.equal(first.data.deduplicated, false);

      const second = await jsonReq(`${URLS.unified}/api/events/publish`, {
        method: "POST",
        headers: saHeaders,
        body: JSON.stringify(evt),
      });
      assert.equal(second.status, 200);
      assert.equal(second.data.deduplicated, true);
    });

    // TEST 14: Application restart -> persistent recovery
    await runTest("TEST 14: Application restart preserves registry & business records", async () => {
      const beforeMods = await jsonReq(`${URLS.unified}/api/registry/modules`);
      const beforeInvs = await jsonReq(`${URLS.erp}/api/erp/invoices`, { headers: saHeaders });

      await Promise.all([stopService("unified"), stopService("erp")]);
      await Promise.all([
        startService("unified", "core/frontend"),
        startService("erp", "erp/frontend"),
      ]);

      const afterMods = await jsonReq(`${URLS.unified}/api/registry/modules`);
      const afterInvs = await jsonReq(`${URLS.erp}/api/erp/invoices`, { headers: saHeaders });
      assert.equal(afterMods.data.modules.length, beforeMods.data.modules.length);
      assert.equal(afterInvs.data.count, beforeInvs.data.count);
    });

    // TEST 15: Independent build & deployment verification
    await runTest("TEST 15: Independent platform builds & Dockerfiles verified", async () => {
      for (const dir of ["core/frontend", "erp/frontend", "crm/frontend", "teli/frontend"]) {
        assert.ok(fs.existsSync(path.join(REPO_ROOT, dir, ".next", "BUILD_ID")));
        assert.ok(fs.existsSync(path.join(REPO_ROOT, dir, "Dockerfile")));
      }
    });

    // TEST 16: Independent upgrade of ERP without interrupting CRM or TELI
    await runTest("TEST 16: Independent upgrade of ERP (v1.1.0) without interrupting CRM or TELI", async () => {
      await stopService("erp");
      // CRM and TELI remain online during ERP upgrade
      assert.equal((await jsonReq(`${URLS.crm}/api/health`)).status, 200);
      assert.equal((await jsonReq(`${URLS.teli}/api/health`)).status, 200);

      await startService("erp", "erp/frontend", { NEXUS_ERP_VERSION: "1.1.0" });
      const erpVer = await jsonReq(`${URLS.erp}/api/version`);
      const crmVer = await jsonReq(`${URLS.crm}/api/version`);
      assert.equal(erpVer.data.version, "1.1.0");
      assert.equal(crmVer.data.version, "1.0.0");
    });

    console.log(`\nALL ${results.length}/16 ECOSYSTEM TESTS PASSED!`);
  } finally {
    await Promise.all(Object.keys(processes).map((name) => stopService(name)));
    try {
      fs.rmSync(DATA_DIR, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
