import crypto from "crypto";
import type { CrossPlatformEventEnvelope, ModuleId } from "@platform/contracts";
import { signServiceHeader } from "./auth";
import { getServiceUrls } from "./config";
import { resilientFetch } from "./resilience";
import { PersistentJsonStore } from "./store";

// ============================================================================
// Shared Cross-Platform Dispatch Helper (Graceful Fallback When Bus Is Down)
// ============================================================================
export interface LocalOutboxItem {
  id: string;
  envelope: CrossPlatformEventEnvelope;
  queuedAt: string;
  flushedAt: string | null;
}

async function emitThroughCentralOrQueue(
  store: PersistentJsonStore<{ localOutbox: LocalOutboxItem[] }>,
  envelope: CrossPlatformEventEnvelope
): Promise<{ dispatchedViaBus: boolean; queuedLocally: boolean }> {
  const urls = getServiceUrls();
  const res = await resilientFetch(`${urls.unified}/api/events/publish`, {
    method: "POST",
    headers: {
      "X-Service-Signature": signServiceHeader(envelope.sourceModule),
      "X-Idempotency-Key": envelope.idempotencyKey,
    },
    body: JSON.stringify(envelope),
    breakerKey: `central:bus`,
    timeoutMs: 2000,
    maxRetries: 1,
  });

  if (res.ok) {
    return { dispatchedViaBus: true, queuedLocally: false };
  }

  // TEST 9: Central integration service unavailable -> queue locally, never crash standalone pillar!
  store.update((db) => {
    if (!db.localOutbox.some((o) => o.envelope.idempotencyKey === envelope.idempotencyKey)) {
      db.localOutbox.push({
        id: crypto.randomUUID(),
        envelope,
        queuedAt: new Date().toISOString(),
        flushedAt: null,
      });
    }
  });
  return { dispatchedViaBus: false, queuedLocally: true };
}

async function flushPendingOutbox(
  store: PersistentJsonStore<{ localOutbox: LocalOutboxItem[] }>
): Promise<{ flushed: number; remaining: number }> {
  const urls = getServiceUrls();
  const pending = store.read().localOutbox.filter((i) => !i.flushedAt);
  let flushed = 0;

  for (const item of pending) {
    const res = await resilientFetch(`${urls.unified}/api/events/publish`, {
      method: "POST",
      headers: {
        "X-Service-Signature": signServiceHeader(item.envelope.sourceModule),
        "X-Idempotency-Key": item.envelope.idempotencyKey,
      },
      body: JSON.stringify(item.envelope),
      breakerKey: `central:bus`,
      timeoutMs: 2000,
      maxRetries: 0,
    });
    if (res.ok) {
      flushed++;
      const now = new Date().toISOString();
      store.update((db) => {
        const rec = db.localOutbox.find((x) => x.id === item.id);
        if (rec) rec.flushedAt = now;
      });
    }
  }
  const remaining = store.read().localOutbox.filter((i) => !i.flushedAt).length;
  return { flushed, remaining };
}

// ============================================================================
// 1. ERP Database & Service (Owns ERP Invoices, Orders, Payments, Expenses)
// ============================================================================
export interface ErpCustomerRef {
  customerId: string;
  name: string;
  email: string;
  companyName: string;
  syncedAt: string;
}

export interface ErpOrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  dealId?: string;
  amount: number;
  currency: string;
  status: "pending" | "invoiced" | "paid";
  createdAt: string;
}

export interface ErpInvoiceRecord {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  companyName: string;
  orderId?: string;
  amount: number;
  currency: string;
  status: "draft" | "issued" | "paid" | "overdue";
  issueDate: string;
  dueDate: string;
  paidAt?: string;
}

export interface ErpCommExpenseRecord {
  id: string;
  callId: string;
  agentId: string;
  customerId?: string;
  durationSeconds: number;
  amount: number;
  currency: string;
  recordedAt: string;
}

export interface ErpDbState {
  customerRefs: ErpCustomerRef[];
  orders: ErpOrderRecord[];
  invoices: ErpInvoiceRecord[];
  commExpenses: ErpCommExpenseRecord[];
  settings: { companyName: string; defaultCurrency: string; taxRate: number };
  notifications: { id: string; message: string; createdAt: string }[];
  processedEventIds: Record<string, string>;
  localOutbox: LocalOutboxItem[];
}

function seedErpDb(): ErpDbState {
  return {
    customerRefs: [
      {
        customerId: "cust-acme-001",
        name: "Marcus Vance",
        email: "m.vance@acmeglobal.com",
        companyName: "Acme Global Solutions Pte Ltd",
        syncedAt: "2026-10-01T00:00:00Z",
      },
    ],
    orders: [
      {
        id: "ord-2026-001",
        orderNumber: "SO-2026-001",
        customerId: "cust-acme-001",
        customerName: "Acme Global Solutions Pte Ltd",
        amount: 34500,
        currency: "USD",
        status: "invoiced",
        createdAt: "2026-10-01T09:00:00Z",
      },
    ],
    invoices: [
      {
        id: "inv-2026-0814",
        invoiceNumber: "INV-2026-0814",
        customerId: "cust-acme-001",
        customerName: "Marcus Vance",
        customerEmail: "m.vance@acmeglobal.com",
        companyName: "Acme Global Solutions Pte Ltd",
        orderId: "ord-2026-001",
        amount: 37605,
        currency: "USD",
        status: "issued",
        issueDate: "2026-10-01",
        dueDate: "2026-10-31",
      },
    ],
    commExpenses: [],
    settings: {
      companyName: "Acme Global Solutions",
      defaultCurrency: "USD",
      taxRate: 0.09,
    },
    notifications: [],
    processedEventIds: {},
    localOutbox: [],
  };
}

export class ErpPlatformService {
  public readonly store = new PersistentJsonStore<ErpDbState>(
    "erp/db.json",
    "erp",
    seedErpDb
  );

  public getState(): ErpDbState {
    return this.store.read();
  }

  public createInvoice(input: {
    invoiceNumber?: string;
    customerId: string;
    customerName: string;
    customerEmail?: string;
    companyName?: string;
    orderId?: string;
    amount: number;
    currency?: string;
  }): ErpInvoiceRecord {
    const inv: ErpInvoiceRecord = {
      id: `inv-${crypto.randomUUID().slice(0, 8)}`,
      invoiceNumber:
        input.invoiceNumber || `INV-${Date.now().toString().slice(-6)}`,
      customerId: input.customerId,
      customerName: input.customerName,
      customerEmail: input.customerEmail || "billing@customer.internal",
      companyName: input.companyName || input.customerName,
      orderId: input.orderId,
      amount: input.amount,
      currency: input.currency || "USD",
      status: "issued",
      issueDate: new Date().toISOString().split("T")[0],
      dueDate: new Date(Date.now() + 30 * 86400_000).toISOString().split("T")[0],
    };
    this.store.update((db) => {
      db.invoices.unshift(inv);
    });
    return inv;
  }

  public async payInvoice(invoiceId: string): Promise<{
    invoice: ErpInvoiceRecord | null;
    syncStatus: { dispatchedViaBus: boolean; queuedLocally: boolean };
  }> {
    let paidInv: ErpInvoiceRecord | null = null;
    const now = new Date().toISOString();
    this.store.update((db) => {
      const inv = db.invoices.find(
        (i) => i.id === invoiceId || i.invoiceNumber === invoiceId
      );
      if (!inv) return;
      inv.status = "paid";
      inv.paidAt = now;
      if (inv.orderId) {
        const ord = db.orders.find((o) => o.id === inv.orderId);
        if (ord) ord.status = "paid";
      }
      db.notifications.unshift({
        id: crypto.randomUUID(),
        message: `Invoice ${inv.invoiceNumber} paid (${inv.amount} ${inv.currency})`,
        createdAt: now,
      });
      paidInv = inv;
    });

    if (!paidInv) {
      return {
        invoice: null,
        syncStatus: { dispatchedViaBus: false, queuedLocally: false },
      };
    }

    const inv = paidInv as ErpInvoiceRecord;
    const envelope: CrossPlatformEventEnvelope = {
      eventId: crypto.randomUUID(),
      idempotencyKey: `erp.invoice.paid:${inv.id}`,
      eventType: "erp.invoice.paid",
      sourceModule: "erp",
      targetModules: ["crm"],
      organizationId: "00000000-0000-0000-0000-000000000001",
      correlationId: crypto.randomUUID(),
      occurredAt: now,
      payload: {
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerId: inv.customerId,
        amount: inv.amount,
        currency: inv.currency,
        paidAt: now,
      },
    };
    const syncStatus = await emitThroughCentralOrQueue(this.store, envelope);
    return { invoice: inv, syncStatus };
  }

  public receiveEvent(envelope: CrossPlatformEventEnvelope): {
    accepted: boolean;
    deduplicated: boolean;
  } {
    const db = this.store.read();
    if (db.processedEventIds[envelope.idempotencyKey]) {
      return { accepted: true, deduplicated: true };
    }

    this.store.update((state) => {
      state.processedEventIds[envelope.idempotencyKey] =
        new Date().toISOString();

      if (envelope.eventType === "crm.customer.created") {
        const p = envelope.payload as {
          customerId: string;
          name: string;
          email: string;
          companyName?: string;
        };
        if (!state.customerRefs.some((c) => c.customerId === p.customerId)) {
          state.customerRefs.push({
            customerId: p.customerId,
            name: p.name,
            email: p.email,
            companyName: p.companyName || p.name,
            syncedAt: new Date().toISOString(),
          });
        }
      } else if (envelope.eventType === "crm.deal.converted") {
        const p = envelope.payload as {
          dealId: string;
          customerId: string;
          customerName: string;
          amount: number;
          currency?: string;
        };
        const orderId = `ord-${p.dealId}`;
        if (!state.orders.some((o) => o.id === orderId)) {
          state.orders.unshift({
            id: orderId,
            orderNumber: `SO-${Date.now().toString().slice(-6)}`,
            customerId: p.customerId,
            customerName: p.customerName,
            dealId: p.dealId,
            amount: p.amount,
            currency: p.currency || "USD",
            status: "invoiced",
            createdAt: new Date().toISOString(),
          });
          state.invoices.unshift({
            id: `inv-${p.dealId}`,
            invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
            customerId: p.customerId,
            customerName: p.customerName,
            customerEmail: "billing@customer.internal",
            companyName: p.customerName,
            orderId,
            amount: p.amount,
            currency: p.currency || "USD",
            status: "issued",
            issueDate: new Date().toISOString().split("T")[0],
            dueDate: new Date(Date.now() + 30 * 86400_000)
              .toISOString()
              .split("T")[0],
          });
        }
      } else if (envelope.eventType === "teli.expense.recorded") {
        const p = envelope.payload as {
          callId: string;
          agentId: string;
          customerId?: string;
          durationSeconds: number;
          amount: number;
          currency?: string;
        };
        if (!state.commExpenses.some((e) => e.callId === p.callId)) {
          state.commExpenses.unshift({
            id: `exp-${crypto.randomUUID().slice(0, 8)}`,
            callId: p.callId,
            agentId: p.agentId,
            customerId: p.customerId,
            durationSeconds: p.durationSeconds,
            amount: p.amount,
            currency: p.currency || "USD",
            recordedAt: new Date().toISOString(),
          });
        }
      }
    });

    return { accepted: true, deduplicated: false };
  }

  public reconcileFromPeers(snapshot: {
    customers?: { id: string; name: string; email: string; companyName?: string }[];
    calls?: { id: string; agentId: string; customerId?: string; durationSeconds: number; costAmount: number }[];
  }): number {
    let reconciled = 0;
    this.store.update((state) => {
      for (const c of snapshot.customers || []) {
        if (!state.customerRefs.some((x) => x.customerId === c.id)) {
          state.customerRefs.push({
            customerId: c.id,
            name: c.name,
            email: c.email,
            companyName: c.companyName || c.name,
            syncedAt: new Date().toISOString(),
          });
          reconciled++;
        }
      }
      for (const call of snapshot.calls || []) {
        if (!state.commExpenses.some((e) => e.callId === call.id)) {
          state.commExpenses.push({
            id: `exp-${call.id}`,
            callId: call.id,
            agentId: call.agentId,
            customerId: call.customerId,
            durationSeconds: call.durationSeconds,
            amount: call.costAmount,
            currency: "USD",
            recordedAt: new Date().toISOString(),
          });
          reconciled++;
        }
      }
    });
    return reconciled;
  }

  public async flushOutbox(): Promise<{ flushed: number; remaining: number }> {
    return flushPendingOutbox(this.store);
  }
}

// ============================================================================
// 2. CRM Database & Service (Owns Customers, Leads, Contacts, Deals, Follow-ups)
// ============================================================================
export interface CrmCustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  companyName: string;
  lifecycleStage: "lead" | "prospect" | "customer";
  billingStatus: "none" | "issued" | "paid";
  createdAt: string;
}

export interface CrmDealRecord {
  id: string;
  title: string;
  customerId: string;
  customerName: string;
  value: number;
  currency: string;
  stage: "qualified" | "proposal" | "negotiation" | "closed_won";
  erpOrderId?: string;
  createdAt: string;
}

export interface CrmTimelineItem {
  id: string;
  customerId: string;
  sourceModule: ModuleId;
  eventType: string;
  title: string;
  detail: string;
  recordingUrl?: string;
  createdAt: string;
}

export interface CrmFollowUpRecord {
  id: string;
  customerId: string;
  title: string;
  dueAt: string;
  status: "pending" | "completed";
  sourceModule: ModuleId;
}

export interface CrmDbState {
  customers: CrmCustomerRecord[];
  deals: CrmDealRecord[];
  timeline: CrmTimelineItem[];
  followUps: CrmFollowUpRecord[];
  settings: { pipelineName: string; autoSyncErp: boolean; autoSyncTeli: boolean };
  notifications: { id: string; message: string; createdAt: string }[];
  processedEventIds: Record<string, string>;
  localOutbox: LocalOutboxItem[];
}

function seedCrmDb(): CrmDbState {
  return {
    customers: [
      {
        id: "cust-acme-001",
        name: "Marcus Vance",
        email: "m.vance@acmeglobal.com",
        phone: "+6567129081",
        companyName: "Acme Global Solutions Pte Ltd",
        lifecycleStage: "customer",
        billingStatus: "issued",
        createdAt: "2026-10-01T00:00:00Z",
      },
    ],
    deals: [
      {
        id: "deal-acme-01",
        title: "Enterprise Omnichannel Expansion",
        customerId: "cust-acme-001",
        customerName: "Marcus Vance",
        value: 34500,
        currency: "USD",
        stage: "negotiation",
        createdAt: "2026-10-01T09:00:00Z",
      },
    ],
    timeline: [],
    followUps: [],
    settings: {
      pipelineName: "Enterprise Sales Pipeline",
      autoSyncErp: true,
      autoSyncTeli: true,
    },
    notifications: [],
    processedEventIds: {},
    localOutbox: [],
  };
}

export class CrmPlatformService {
  public readonly store = new PersistentJsonStore<CrmDbState>(
    "crm/db.json",
    "crm",
    seedCrmDb
  );

  public getState(): CrmDbState {
    return this.store.read();
  }

  public async createCustomer(input: {
    name: string;
    email: string;
    phone?: string;
    companyName?: string;
  }): Promise<{
    customer: CrmCustomerRecord;
    syncStatus: { dispatchedViaBus: boolean; queuedLocally: boolean };
  }> {
    const now = new Date().toISOString();
    const customer: CrmCustomerRecord = {
      id: `cust-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      email: input.email,
      phone: input.phone || "+15550100",
      companyName: input.companyName || input.name,
      lifecycleStage: "lead",
      billingStatus: "none",
      createdAt: now,
    };

    this.store.update((db) => {
      db.customers.unshift(customer);
      db.timeline.unshift({
        id: crypto.randomUUID(),
        customerId: customer.id,
        sourceModule: "crm",
        eventType: "crm.customer.created",
        title: `Customer Created: ${customer.name}`,
        detail: `${customer.companyName} (${customer.email})`,
        createdAt: now,
      });
    });

    const envelope: CrossPlatformEventEnvelope = {
      eventId: crypto.randomUUID(),
      idempotencyKey: `crm.customer.created:${customer.id}`,
      eventType: "crm.customer.created",
      sourceModule: "crm",
      targetModules: ["erp", "teli"],
      organizationId: "00000000-0000-0000-0000-000000000001",
      correlationId: crypto.randomUUID(),
      occurredAt: now,
      payload: {
        customerId: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        companyName: customer.companyName,
      },
    };
    const syncStatus = await emitThroughCentralOrQueue(this.store, envelope);
    return { customer, syncStatus };
  }

  public async convertDealToErpOrder(dealId: string): Promise<{
    deal: CrmDealRecord | null;
    syncStatus: { dispatchedViaBus: boolean; queuedLocally: boolean };
  }> {
    let converted: CrmDealRecord | null = null;
    const now = new Date().toISOString();

    this.store.update((db) => {
      const deal = db.deals.find((d) => d.id === dealId);
      if (!deal) return;
      deal.stage = "closed_won";
      deal.erpOrderId = `ord-${deal.id}`;
      const cust = db.customers.find((c) => c.id === deal.customerId);
      if (cust) {
        cust.lifecycleStage = "customer";
        cust.billingStatus = "issued";
      }
      db.timeline.unshift({
        id: crypto.randomUUID(),
        customerId: deal.customerId,
        sourceModule: "crm",
        eventType: "crm.deal.converted",
        title: `Deal Won & Sent to ERP: ${deal.title}`,
        detail: `Value: ${deal.value} ${deal.currency}`,
        createdAt: now,
      });
      converted = deal;
    });

    if (!converted) {
      return {
        deal: null,
        syncStatus: { dispatchedViaBus: false, queuedLocally: false },
      };
    }

    const d = converted as CrmDealRecord;
    const envelope: CrossPlatformEventEnvelope = {
      eventId: crypto.randomUUID(),
      idempotencyKey: `crm.deal.converted:${d.id}`,
      eventType: "crm.deal.converted",
      sourceModule: "crm",
      targetModules: ["erp"],
      organizationId: "00000000-0000-0000-0000-000000000001",
      correlationId: crypto.randomUUID(),
      occurredAt: now,
      payload: {
        dealId: d.id,
        customerId: d.customerId,
        customerName: d.customerName,
        amount: d.value,
        currency: d.currency,
      },
    };
    const syncStatus = await emitThroughCentralOrQueue(this.store, envelope);
    return { deal: d, syncStatus };
  }

  public async clickToCall(input: {
    customerId: string;
    agentId?: string;
    purpose?: string;
  }): Promise<{
    ok: boolean;
    status: number;
    call?: unknown;
    error?: string;
  }> {
    const db = this.store.read();
    const customer = db.customers.find((c) => c.id === input.customerId);
    if (!customer) {
      return { ok: false, status: 404, error: "Customer not found in CRM." };
    }

    const urls = getServiceUrls();

    // Optional registry check: if Unified Registry is reachable and TELI is disabled, fail fast
    const regCheck = await resilientFetch(`${urls.unified}/api/registry/modules`, {
      timeoutMs: 800,
      maxRetries: 0,
    });
    if (regCheck.ok && regCheck.data && typeof regCheck.data === "object" && "modules" in regCheck.data) {
      const mods = (regCheck.data as { modules: { moduleId: string; enabled: boolean; status: string }[] }).modules || [];
      const teliMod = mods.find((m) => m.moduleId === "teli");
      if (teliMod && (!teliMod.enabled || teliMod.status === "disabled")) {
        return {
          ok: false,
          status: 503,
          error: "TELI module is disabled in the Module Registry. CRM remains operational.",
        };
      }
    }

    const res = await resilientFetch(`${urls.teli}/api/teli/calls`, {
      method: "POST",
      headers: { "X-Service-Signature": signServiceHeader("crm") },
      body: JSON.stringify({
        customerId: customer.id,
        customerName: customer.name,
        phoneNumber: customer.phone,
        agentId: input.agentId || "agent-priya-01",
        outcome: "connected_qualified",
        durationSeconds: 185,
        followUpNote: input.purpose || "CRM click-to-call follow-up",
      }),
      breakerKey: "crm:teli_click_to_call",
      timeoutMs: 2500,
      maxRetries: 1,
    });

    if (!res.ok) {
      return {
        ok: false,
        status: 503,
        error: `TELI service unavailable (${res.error || "offline"}). CRM remains operational.`,
      };
    }

    return { ok: true, status: 201, call: res.data };
  }

  public receiveEvent(envelope: CrossPlatformEventEnvelope): {
    accepted: boolean;
    deduplicated: boolean;
  } {
    const db = this.store.read();
    if (db.processedEventIds[envelope.idempotencyKey]) {
      return { accepted: true, deduplicated: true };
    }

    const now = new Date().toISOString();
    this.store.update((state) => {
      state.processedEventIds[envelope.idempotencyKey] = now;

      if (envelope.eventType === "erp.invoice.paid") {
        const p = envelope.payload as {
          invoiceNumber: string;
          customerId: string;
          amount: number;
          currency: string;
        };
        const cust = state.customers.find((c) => c.id === p.customerId);
        if (cust) cust.billingStatus = "paid";
        state.timeline.unshift({
          id: crypto.randomUUID(),
          customerId: p.customerId,
          sourceModule: "erp",
          eventType: "erp.invoice.paid",
          title: `Invoice Paid: ${p.invoiceNumber}`,
          detail: `Settled ${p.amount} ${p.currency}`,
          createdAt: now,
        });
        state.notifications.unshift({
          id: crypto.randomUUID(),
          message: `ERP Invoice ${p.invoiceNumber} paid by customer`,
          createdAt: now,
        });
      } else if (envelope.eventType === "teli.call.completed") {
        const p = envelope.payload as {
          callId: string;
          customerId?: string;
          agentId: string;
          outcome: string;
          durationSeconds: number;
          recordingUrl: string;
          followUpAt?: string;
          followUpNote?: string;
        };
        const cid = p.customerId || "unknown";
        state.timeline.unshift({
          id: crypto.randomUUID(),
          customerId: cid,
          sourceModule: "teli",
          eventType: "teli.call.completed",
          title: `TELI Call (${p.outcome}) · ${p.durationSeconds}s`,
          detail: `Agent: ${p.agentId} · ${p.followUpNote || "Call logged"}`,
          recordingUrl: p.recordingUrl,
          createdAt: now,
        });
        if (p.followUpAt) {
          state.followUps.unshift({
            id: `fu-${p.callId}`,
            customerId: cid,
            title: p.followUpNote || "TELI Call Follow-Up",
            dueAt: p.followUpAt,
            status: "pending",
            sourceModule: "teli",
          });
        }
      }
    });

    return { accepted: true, deduplicated: false };
  }

  public reconcileFromPeers(snapshot: {
    calls?: {
      id: string;
      customerId?: string;
      agentId: string;
      outcome: string;
      durationSeconds: number;
      recordingUrl: string;
    }[];
    invoices?: {
      id: string;
      invoiceNumber: string;
      customerId: string;
      amount: number;
      currency: string;
      status: string;
    }[];
  }): number {
    let reconciled = 0;
    this.store.update((state) => {
      for (const call of snapshot.calls || []) {
        const key = `teli.call.completed:${call.id}`;
        if (!state.processedEventIds[key]) {
          state.processedEventIds[key] = new Date().toISOString();
          state.timeline.unshift({
            id: crypto.randomUUID(),
            customerId: call.customerId || "unknown",
            sourceModule: "teli",
            eventType: "teli.call.completed",
            title: `Reconciled TELI Call (${call.outcome})`,
            detail: `Agent: ${call.agentId} · ${call.durationSeconds}s`,
            recordingUrl: call.recordingUrl,
            createdAt: new Date().toISOString(),
          });
          reconciled++;
        }
      }
      for (const inv of snapshot.invoices || []) {
        if (inv.status === "paid") {
          const key = `erp.invoice.paid:${inv.id}`;
          if (!state.processedEventIds[key]) {
            state.processedEventIds[key] = new Date().toISOString();
            const cust = state.customers.find((c) => c.id === inv.customerId);
            if (cust) cust.billingStatus = "paid";
            state.timeline.unshift({
              id: crypto.randomUUID(),
              customerId: inv.customerId,
              sourceModule: "erp",
              eventType: "erp.invoice.paid",
              title: `Reconciled Invoice Paid: ${inv.invoiceNumber}`,
              detail: `${inv.amount} ${inv.currency}`,
              createdAt: new Date().toISOString(),
            });
            reconciled++;
          }
        }
      }
    });
    return reconciled;
  }

  public async flushOutbox(): Promise<{ flushed: number; remaining: number }> {
    return flushPendingOutbox(this.store);
  }
}

// ============================================================================
// 3. TELI Database & Service (Owns Agents, Calls, Recordings, Outcomes, Providers)
// ============================================================================
export interface TeliAgentRecord {
  id: string;
  name: string;
  extension: string;
  status: "available" | "on_call" | "offline";
}

export interface TeliCallRecord {
  id: string;
  customerId?: string;
  customerName: string;
  phoneNumber: string;
  agentId: string;
  direction: "inbound" | "outbound";
  outcome: string;
  durationSeconds: number;
  costAmount: number;
  recordingUrl: string;
  followUpAt?: string;
  followUpNote?: string;
  createdAt: string;
}

export interface TeliCustomerRef {
  customerId: string;
  name: string;
  phone: string;
}

export interface TeliDbState {
  agents: TeliAgentRecord[];
  calls: TeliCallRecord[];
  customerRefs: TeliCustomerRef[];
  providers: { sipGateway: string; sttProvider: string; whatsappCloud: string };
  settings: { callingWindowStart: string; callingWindowEnd: string; dncEnforced: boolean };
  notifications: { id: string; message: string; createdAt: string }[];
  processedEventIds: Record<string, string>;
  localOutbox: LocalOutboxItem[];
}

function seedTeliDb(): TeliDbState {
  return {
    agents: [
      {
        id: "agent-priya-01",
        name: "Priya Nair",
        extension: "1001",
        status: "available",
      },
    ],
    calls: [],
    customerRefs: [
      {
        customerId: "cust-acme-001",
        name: "Marcus Vance",
        phone: "+6567129081",
      },
    ],
    providers: {
      sipGateway: "provider_neutral_sip",
      sttProvider: "deepgram_nova2",
      whatsappCloud: "meta_v20",
    },
    settings: {
      callingWindowStart: "09:00",
      callingWindowEnd: "20:00",
      dncEnforced: true,
    },
    notifications: [],
    processedEventIds: {},
    localOutbox: [],
  };
}

export class TeliPlatformService {
  public readonly store = new PersistentJsonStore<TeliDbState>(
    "teli/db.json",
    "teli",
    seedTeliDb
  );

  public getState(): TeliDbState {
    return this.store.read();
  }

  public async recordCall(input: {
    customerId?: string;
    customerName?: string;
    phoneNumber: string;
    agentId?: string;
    direction?: "inbound" | "outbound";
    outcome?: string;
    durationSeconds?: number;
    followUpNote?: string;
    followUpAt?: string;
  }): Promise<{
    call: TeliCallRecord;
    syncStatus: { dispatchedViaBus: boolean; queuedLocally: boolean };
  }> {
    const now = new Date().toISOString();
    const duration = input.durationSeconds ?? 120;
    const costAmount = Number(((duration / 60) * 0.04).toFixed(2));
    const callId = `call-${crypto.randomUUID().slice(0, 8)}`;

    const call: TeliCallRecord = {
      id: callId,
      customerId: input.customerId,
      customerName: input.customerName || "External Caller",
      phoneNumber: input.phoneNumber,
      agentId: input.agentId || "agent-priya-01",
      direction: input.direction || "outbound",
      outcome: input.outcome || "completed",
      durationSeconds: duration,
      costAmount,
      recordingUrl: `/recordings/${callId}.wav`,
      followUpAt:
        input.followUpAt ||
        new Date(Date.now() + 86400_000).toISOString(),
      followUpNote: input.followUpNote || "Follow up on call outcome",
      createdAt: now,
    };

    this.store.update((db) => {
      db.calls.unshift(call);
      db.notifications.unshift({
        id: crypto.randomUUID(),
        message: `Call ${call.id} completed (${call.outcome})`,
        createdAt: now,
      });
    });

    const crmEvent: CrossPlatformEventEnvelope = {
      eventId: crypto.randomUUID(),
      idempotencyKey: `teli.call.completed:${call.id}`,
      eventType: "teli.call.completed",
      sourceModule: "teli",
      targetModules: ["crm"],
      organizationId: "00000000-0000-0000-0000-000000000001",
      correlationId: crypto.randomUUID(),
      occurredAt: now,
      payload: {
        callId: call.id,
        customerId: call.customerId,
        agentId: call.agentId,
        outcome: call.outcome,
        durationSeconds: call.durationSeconds,
        recordingUrl: call.recordingUrl,
        followUpAt: call.followUpAt,
        followUpNote: call.followUpNote,
      },
    };

    const erpEvent: CrossPlatformEventEnvelope = {
      eventId: crypto.randomUUID(),
      idempotencyKey: `teli.expense.recorded:${call.id}`,
      eventType: "teli.expense.recorded",
      sourceModule: "teli",
      targetModules: ["erp"],
      organizationId: "00000000-0000-0000-0000-000000000001",
      correlationId: crypto.randomUUID(),
      occurredAt: now,
      payload: {
        callId: call.id,
        agentId: call.agentId,
        customerId: call.customerId,
        durationSeconds: call.durationSeconds,
        amount: call.costAmount,
        currency: "USD",
      },
    };

    const s1 = await emitThroughCentralOrQueue(this.store, crmEvent);
    await emitThroughCentralOrQueue(this.store, erpEvent);
    return { call, syncStatus: s1 };
  }

  public receiveEvent(envelope: CrossPlatformEventEnvelope): {
    accepted: boolean;
    deduplicated: boolean;
  } {
    const db = this.store.read();
    if (db.processedEventIds[envelope.idempotencyKey]) {
      return { accepted: true, deduplicated: true };
    }
    this.store.update((state) => {
      state.processedEventIds[envelope.idempotencyKey] =
        new Date().toISOString();
      if (envelope.eventType === "crm.customer.created") {
        const p = envelope.payload as {
          customerId: string;
          name: string;
          phone?: string;
        };
        if (!state.customerRefs.some((c) => c.customerId === p.customerId)) {
          state.customerRefs.push({
            customerId: p.customerId,
            name: p.name,
            phone: p.phone || "+15550100",
          });
        }
      }
    });
    return { accepted: true, deduplicated: false };
  }

  public reconcileFromPeers(snapshot: {
    customers?: { id: string; name: string; phone?: string }[];
  }): number {
    let reconciled = 0;
    this.store.update((state) => {
      for (const c of snapshot.customers || []) {
        if (!state.customerRefs.some((x) => x.customerId === c.id)) {
          state.customerRefs.push({
            customerId: c.id,
            name: c.name,
            phone: c.phone || "+15550100",
          });
          reconciled++;
        }
      }
    });
    return reconciled;
  }

  public async flushOutbox(): Promise<{ flushed: number; remaining: number }> {
    return flushPendingOutbox(this.store);
  }
}

export function getErpService(): ErpPlatformService {
  return new ErpPlatformService();
}

export function getCrmService(): CrmPlatformService {
  return new CrmPlatformService();
}

export function getTeliService(): TeliPlatformService {
  return new TeliPlatformService();
}
