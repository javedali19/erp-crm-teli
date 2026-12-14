pub mod accounting;
pub mod ocr;
pub mod payments;
pub mod regional_payments_tax;
pub mod storage;
pub mod stripe;

pub use accounting::*;
pub use ocr::*;
pub use payments::*;
pub use regional_payments_tax::*;
pub use storage::*;
pub use stripe::StripeConnector;

// Re-export core connector & auth primitives for ERP adapters
pub use platform_core_integrations::{auth, connector, resilience};
