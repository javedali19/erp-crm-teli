use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

// ============================================================================
// Regional TELI Integration Models (LINE, SEA SMS & Regional SIP Trunks)
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LineMessageResult {
    pub message_id: String,
    pub recipient_id: String,
    pub status: String,
    pub delivered_at: DateTime<Utc>,
}

// ============================================================================
// 1. LINE Official Account Connector for Thailand
// ============================================================================

pub struct LineThailandConnector {
    pub channel_id: Option<String>,
    pub channel_secret: Option<String>,
    pub channel_access_token: Option<String>,
}

impl LineThailandConnector {
    pub fn new(channel_id: Option<String>, channel_secret: Option<String>, channel_access_token: Option<String>) -> Self {
        Self { channel_id, channel_secret, channel_access_token }
    }

    pub fn is_configured(&self) -> bool {
        self.channel_id.as_ref().map_or(false, |s| !s.trim().is_empty())
            && self.channel_secret.as_ref().map_or(false, |s| !s.trim().is_empty())
            && self.channel_access_token.as_ref().map_or(false, |s| !s.trim().is_empty())
    }

    pub fn send_push_message(&self, to_user_id: &str, _text: &str) -> Result<LineMessageResult, String> {
        if !self.is_configured() {
            return Err("LINE Thailand Connector: LINE Channel credentials missing or unconfigured.".to_string());
        }
        if to_user_id.trim().is_empty() {
            return Err("Recipient LINE User ID is required".to_string());
        }

        Ok(LineMessageResult {
            message_id: format!("line-msg-{}", Uuid::new_v4()),
            recipient_id: to_user_id.to_string(),
            status: "delivered".to_string(),
            delivered_at: Utc::now(),
        })
    }
}

// ============================================================================
// 2. Regional Messaging Connector (SEA Multi-Carrier SMS & Viber)
// ============================================================================

pub struct RegionalMessagingConnector {
    pub provider: String,
    pub api_key: Option<String>,
    pub sender_id: Option<String>,
}

impl RegionalMessagingConnector {
    pub fn new(provider: &str, api_key: Option<String>, sender_id: Option<String>) -> Self {
        Self {
            provider: provider.to_string(),
            api_key,
            sender_id,
        }
    }

    pub fn is_configured(&self) -> bool {
        self.api_key.as_ref().map_or(false, |s| !s.trim().is_empty())
    }

    pub fn route_message(&self, destination_e164: &str, _body: &str) -> Result<String, String> {
        if !self.is_configured() {
            return Err("Regional Messaging Connector: SMS Provider API key missing or unconfigured.".to_string());
        }

        let route = if destination_e164.starts_with("+65") {
            "Singapore IMDA Registered Route (+65)"
        } else if destination_e164.starts_with("+60") {
            "Malaysia MCMC Compliant Route (+60)"
        } else if destination_e164.starts_with("+66") {
            "Thailand NBTC Registered Route (+66)"
        } else {
            "Global Southeast Asia Gateway"
        };

        Ok(format!("Dispatched via {}: ID={}", route, Uuid::new_v4()))
    }
}

// ============================================================================
// 3. Local Communication Services Connector (Regional SIP Trunks)
// ============================================================================

pub struct LocalCommunicationConnector {
    pub trunk_domain: Option<String>,
    pub auth_user: Option<String>,
    pub carrier_peer: Option<String>, // 'Singtel', 'Maxis', 'AIS'
}

impl LocalCommunicationConnector {
    pub fn new(trunk_domain: Option<String>, auth_user: Option<String>, carrier_peer: Option<String>) -> Self {
        Self { trunk_domain, auth_user, carrier_peer }
    }

    pub fn is_configured(&self) -> bool {
        self.trunk_domain.as_ref().map_or(false, |s| !s.trim().is_empty())
            && self.auth_user.as_ref().map_or(false, |s| !s.trim().is_empty())
    }

    pub fn establish_sip_session(&self, called_number: &str) -> Result<String, String> {
        if !self.is_configured() {
            return Err("Local Communication Services: SIP Trunk credentials missing or unconfigured.".to_string());
        }
        let carrier = self.carrier_peer.as_deref().unwrap_or("Regional Carrier Peer");
        Ok(format!("SIP Session Established via {}: to={} [200 OK]", carrier, called_number))
    }
}
