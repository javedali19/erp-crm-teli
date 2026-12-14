pub mod communications;
pub mod deepgram;
pub mod regional_comms;

pub use communications::*;
pub use deepgram::DeepgramConnector;
pub use regional_comms::*;

// Re-export core connector & auth primitives for TELI adapters
pub use platform_core_integrations::{auth, connector, resilience};
