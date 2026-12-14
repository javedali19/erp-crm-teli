# Database Domain & Migration Map (`core`, `erp`, `crm`, `teli`)

> **Why migrations stay sequential**: PostgreSQL, Docker entrypoint initialization, SQLx, and `scripts/generate_backup.js` execute `database/migrations/0001` through `0047` in strict numeric order. Keep the `.sql` files in `database/migrations/` and use this index to trace ownership across **Core**, **ERP**, **CRM**, and **TELI**.

---

## 1. Migration Ownership by Pillar

| Pillar | Migrations | Primary Purpose |
| :--- | :--- | :--- |
| **Core / Shared Platform** | `0001`, `0003`, `0004` (workflows/audit), `0005`, `0006`, `0007` (canonical base), `0008`, `0009`, `0010`, `0017`, `0018`, `0024`, `0025`, `0032`, `0033`, `0036`, `0039`, `0040`, `0041`, `0042`, `0043`, `0044`, `0048` | Tenants/organizations, business units, RBAC & memberships, RLS helper functions, outbox & idempotency, immutable audit logs, exceptions, workflows, AI control plane & tool gateway, observability, CI/CD, GCP & security telemetry, modular ecosystem schemas (`erp_core`, `crm_core`, `teli_core`, `auth_core`, `registry_core`), module registry, SSO & DLQ |
| **ERP (Finance, Billing, Inventory, OCR)** | `0004` (`erp_invoices`), `0011`, `0012`, `0013`, `0014`, `0019`, `0020`, `0021`, `0022`, `0023`, `0034`, `0035`, `0037` | Invoices & line items, payments/links/reconciliation, Razorpay, accounting connectors (Xero/QBO/Zoho), secure GCS documents, Mathpix OCR & review console, collections & autonomous dunning, SEA country packs, procurement & inventory |
| **CRM (Customer 360, Sales, Support)** | `0002`, `0004` (`crm_deals`), `0026`, `0031`, `0038`, `0045` | Accounts, customers, companies, contacts, leads, deals, quotes, unified timeline, AI sales agent, 9-stage sales flow, customer support cases & support tickets |
| **TELI (Telephony, Voice, WhatsApp, Comms)** | `0004` (`ai_communications`), `0015`, `0016`, `0027`, `0028`, `0029`, `0030`, `0046`, `0047` | Meta WhatsApp Business API, omnichannel inbox, AI WhatsApp agent, provider-neutral voice telephony & SIP/DNC/calling windows, AI voice agent pipelines, call center extensions, and ElevenLabs/Twilio removal |

---

## 2. Table Inventory by Domain (185 Tables)

### Core & Shared Platform
- **Tenancy & Auth**: `tenants`, `organizations`, `business_units`, `users`, `user_identities`, `user_sessions`, `roles`, `permissions`, `role_permissions`, `memberships`, `organization_memberships`, `tenant_custom_roles`, `tenant_settings_and_policies`, `tenant_retention_schedules`
- **Events, Outbox & Workflows**: `outbox_events`, `idempotency_keys`, `processed_events`, `external_events`, `workflows`, `workflow_definitions`, `workflow_steps`, `workflow_executions`, `workflow_audit_logs`, `background_tasks`, `background_dead_letter_queue`, `worker_queue_telemetry`
- **Audit, Security & Ops Studios**: `audit_logs`, `audit_events`, `exceptions`, `command_audit_log`, `universal_commands`, `search_index_entries`, `integration_connections`, `integration_health_checks`, `integration_webhook_deliveries`, `executive_kpi_snapshots`, `executive_operational_alerts`, `analytics_snapshots`, `analytics_touchpoint_attributions`, `roi_metrics`, `roi_agent_impact_ledger`, `observability_metrics`, `sentry_error_events`, `subsystem_health_status`, `trace_spans`, `cicd_deployments`, `cicd_pipeline_runs`, `cicd_validation_gates`, `gcp_environment_configs`, `gcp_infrastructure_resources`, `gcp_secret_vault_catalog`, `security_audit_findings`, `security_compliance_benchmarks`, `credential_leak_scans`, `e2e_lifecycle_audit_runs`, `e2e_lifecycle_step_results`, `e2e_provider_connectivity_snapshots`
- **AI Control Plane & Tool Gateway**: `ai_agents`, `ai_agent_versions`, `ai_agent_capabilities`, `ai_agent_permissions`, `ai_agent_policies`, `ai_agent_tools`, `ai_agent_runs`, `ai_agent_actions`, `ai_agent_approvals`, `ai_agent_failures`, `ai_agent_results`, `ai_agent_audit_logs`, `agent_runs`, `agent_actions`, `ai_tool_catalog`, `ai_tool_invocations`, `ai_tool_rate_limits`, `ai_tool_idempotency`, `ai_tool_audit_trail`

### ERP
- **Billing, Invoicing & Tax**: `erp_invoices`, `invoices`, `invoice_items`, `invoice_line_items`, `invoice_payments`, `invoice_timeline_events`, `invoice_extractions`, `einvoice_transmission_ledger`, `tenant_country_pack_configs`
- **Payments & Razorpay**: `payments`, `payment_transactions`, `payment_allocations`, `payment_attempts`, `payment_links`, `payment_reconciliations`, `razorpay_credentials`, `razorpay_orders`, `razorpay_payments`, `razorpay_webhook_deliveries`
- **Accounting & Regional Connectors**: `accounting_connections`, `accounting_entity_mappings`, `accounting_reconciliation_ledgers`, `accounting_sync_logs`, `erp_external_connector_configs`, `regional_connector_configurations`, `regional_integration_audit_log`
- **Collections & Dunning**: `collections_cases`, `collections_executions`, `collections_policies`, `collections_promises_to_pay`, `autonomous_collections_runs`, `autonomous_collections_stage_logs`
- **Inventory & Procurement**: `erp_products`, `erp_warehouses`, `erp_inventory_levels`, `erp_suppliers`, `erp_purchase_orders`, `erp_purchase_order_items`, `erp_stock_movements`
- **Documents & OCR**: `documents`, `document_versions`, `document_access_audits`, `ocr_extractions`, `ocr_extracted_invoices`, `ocr_extracted_line_items`, `ocr_anomalies`, `ocr_provider_credentials`, `ocr_review_audit_logs`

### CRM
- **Customer 360 & Pipeline**: `accounts`, `customers`, `companies`, `contacts`, `leads`, `deals`, `crm_deals`, `quotes`, `quote_line_items`, `timeline_entries`, `customer_timeline_events`, `sales_flow_instances`, `sales_flow_stage_transitions`, `consents`
- **AI Sales & Support**: `ai_sales_configs`, `ai_sales_leads`, `ai_sales_conversations`, `ai_sales_handoffs`, `support_cases`, `support_case_messages`, `support_case_notes`, `support_case_attachments`, `support_case_audit_events`, `support_tickets`, `support_ticket_activities`, `support_ticket_comments`

### TELI
- **WhatsApp & Omnichannel**: `ai_communications`, `conversations`, `messages`, `omnichannel_threads`, `omnichannel_messages`, `omnichannel_tags`, `omnichannel_thread_tags`, `whatsapp_configs`, `whatsapp_contacts_consent`, `whatsapp_conversations`, `whatsapp_messages`, `whatsapp_templates`, `whatsapp_webhook_events`, `ai_whatsapp_agent_configs`, `ai_whatsapp_sessions`, `ai_whatsapp_flow_logs`, `ai_whatsapp_support_cases`
- **Voice Telephony & Call Center**: `calls`, `telephony_configs`, `telephony_phone_numbers`, `telephony_queues`, `telephony_calling_windows`, `telephony_calls`, `telephony_call_sessions`, `telephony_recordings`, `telephony_transcripts`, `telephony_summaries`, `telephony_consent_records`, `telephony_escalations`, `telephony_call_audit_events`, `tenant_dnc_suppression_list`, `voice_agent_configs`, `voice_agent_pipelines`, `voice_agent_turns`, `voice_provider_credentials`
