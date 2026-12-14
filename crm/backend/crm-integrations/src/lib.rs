pub mod salesforce;

pub use salesforce::SalesforceConnector;

// Re-export core connector & auth primitives for CRM adapters
pub use platform_core_integrations::{auth, connector, resilience};
