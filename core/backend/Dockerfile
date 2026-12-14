# Multi-stage Dockerfile for NEXUS Rust Services (Core, ERP, CRM, TELI, Worker)
# Build context must be the repository root (.)
FROM rust:1.80-slim as builder

WORKDIR /usr/src/platform

RUN apt-get update && apt-get install -y pkg-config libssl-dev && rm -rf /var/lib/apt/lists/*

COPY Cargo.toml ./
COPY core/backend ./core/backend
COPY erp/backend ./erp/backend
COPY crm/backend ./crm/backend
COPY teli/backend ./teli/backend

RUN cargo build --release

# Runtime Stage
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y ca-certificates libssl3 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /usr/src/platform/target/release/platform-core-api /app/platform-core-api
COPY --from=builder /usr/src/platform/target/release/platform-erp-api /app/platform-erp-api
COPY --from=builder /usr/src/platform/target/release/platform-crm-api /app/platform-crm-api
COPY --from=builder /usr/src/platform/target/release/platform-teli-api /app/platform-teli-api
COPY --from=builder /usr/src/platform/target/release/platform-worker /app/platform-worker

ENV PORT=8080
EXPOSE 8080 8081 8082 8083 8084

CMD ["/app/platform-core-api"]
