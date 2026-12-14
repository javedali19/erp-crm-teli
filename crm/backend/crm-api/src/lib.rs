pub mod customers;

pub use customers::{
    create_customer_handler, get_customer_timeline_handler, list_customers_handler,
};

use axum::{
    extract::{Extension, State},
    http::StatusCode,
    middleware as axum_middleware,
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use platform_common::TenantContext;
use platform_core_api::{
    correlation_and_request_id_middleware, idempotency_guard_middleware,
    structured_logging_middleware, trusted_auth_middleware,
};
use serde_json::json;
use std::time::Instant;
use tower_http::cors::{Any, CorsLayer};

#[derive(Clone)]
pub struct CrmAppState {
    pub db_pool: Option<sqlx::PgPool>,
    pub start_time: Instant,
}

pub fn create_crm_router(state: CrmAppState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let public_routes = Router::new()
        .route("/health/live", get(health_live_handler))
        .route("/health/ready", get(health_ready_handler))
        .with_state(state.clone());

    let protected_routes = Router::new()
        .route("/crm/status", get(crm_status_handler))
        .route("/customers", get(list_customers_handler).post(create_customer_handler))
        .route("/customers/:id/timeline", get(get_customer_timeline_handler))
        .layer(axum_middleware::from_fn(idempotency_guard_middleware))
        .layer(axum_middleware::from_fn(trusted_auth_middleware))
        .with_state(state.clone());

    Router::new()
        .merge(public_routes.clone())
        .nest("/api/v1", public_routes.merge(protected_routes))
        .layer(axum_middleware::from_fn(structured_logging_middleware))
        .layer(axum_middleware::from_fn(correlation_and_request_id_middleware))
        .layer(cors)
}

pub async fn health_live_handler(State(state): State<CrmAppState>) -> impl IntoResponse {
    (
        StatusCode::OK,
        Json(json!({
            "status": "alive",
            "service": "platform-crm-api",
            "uptime_seconds": state.start_time.elapsed().as_secs(),
            "timestamp": chrono::Utc::now().to_rfc3339()
        })),
    )
}

pub async fn health_ready_handler(State(state): State<CrmAppState>) -> impl IntoResponse {
    let db_status = if let Some(ref pool) = state.db_pool {
        match sqlx::query("SELECT 1").execute(pool).await {
            Ok(_) => json!({ "status": "up" }),
            Err(err) => json!({ "status": "down", "message": err.to_string() }),
        }
    } else {
        json!({ "status": "up", "message": "in-memory / mock pool ready" })
    };

    (
        StatusCode::OK,
        Json(json!({
            "status": "ready",
            "service": "platform-crm-api",
            "checks": { "database": db_status },
            "timestamp": chrono::Utc::now().to_rfc3339()
        })),
    )
}

pub async fn crm_status_handler(Extension(ctx): Extension<TenantContext>) -> impl IntoResponse {
    (
        StatusCode::OK,
        Json(json!({
            "pillar": "crm",
            "tenant_id": ctx.tenant_id,
            "modules": ["customers", "companies", "contacts", "leads", "deals", "quotes", "sales_flow", "ai_sales", "support"],
        })),
    )
}
