use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};

const LATEST_RELEASE_API: &str = "https://api.github.com/repos/rngagi/bkuw/releases/latest";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseNotice {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
}

#[derive(Deserialize)]
struct GithubRelease {
    tag_name: String,
}

fn stable_version(value: &str) -> Option<[u64; 3]> {
    let value = value.strip_prefix('v').unwrap_or(value);
    let parts = value.split('.').collect::<Vec<_>>();
    if parts.len() != 3
        || parts
            .iter()
            .any(|part| part.is_empty() || (part.len() > 1 && part.starts_with('0')))
    {
        return None;
    }
    Some([
        parts[0].parse().ok()?,
        parts[1].parse().ok()?,
        parts[2].parse().ok()?,
    ])
}

pub fn check_latest_release(current_version: &str) -> AppResult<ReleaseNotice> {
    check_release_with(current_version, fetch_latest_release)
}

fn fetch_latest_release() -> AppResult<String> {
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(network_error)?;
    client
        .get(LATEST_RELEASE_API)
        .header(reqwest::header::USER_AGENT, "bkuw-release-check")
        .header(reqwest::header::ACCEPT, "application/vnd.github+json")
        .send()
        .and_then(reqwest::blocking::Response::error_for_status)
        .and_then(reqwest::blocking::Response::text)
        .map_err(network_error)
}

fn network_error(error: reqwest::Error) -> AppError {
    AppError::with_details(
        "update_check_failed",
        "Could not check GitHub Releases.",
        error.to_string(),
    )
}

fn check_release_with(
    current_version: &str,
    fetch: impl FnOnce() -> AppResult<String>,
) -> AppResult<ReleaseNotice> {
    let current = stable_version(current_version).ok_or_else(|| {
        AppError::new(
            "update_response_invalid",
            "The current app version is invalid.",
        )
    })?;
    let body = fetch()?;
    let release: GithubRelease = serde_json::from_str(&body).map_err(|error| {
        AppError::with_details(
            "update_response_invalid",
            "GitHub returned an invalid release response.",
            error.to_string(),
        )
    })?;
    let latest = stable_version(&release.tag_name).ok_or_else(|| {
        AppError::new(
            "update_response_invalid",
            "The latest GitHub Release has an invalid version tag.",
        )
    })?;
    Ok(ReleaseNotice {
        current_version: current_version.to_owned(),
        latest_version: release.tag_name.trim_start_matches('v').to_owned(),
        update_available: latest > current,
    })
}

#[cfg(test)]
mod tests {
    use super::check_release_with;
    use crate::error::AppError;

    #[test]
    fn compares_each_stable_version_component() {
        for (current, tag, expected) in [
            ("1.9.9", "v1.10.0", true),
            ("1.10.0", "v1.10.0", false),
            ("2.0.0", "v1.10.0", false),
        ] {
            let notice =
                check_release_with(current, || Ok(format!(r#"{{"tag_name":"{tag}"}}"#))).unwrap();
            assert_eq!(notice.update_available, expected);
            assert_eq!(notice.latest_version, tag.trim_start_matches('v'));
        }
    }

    #[test]
    fn rejects_invalid_tags_and_propagates_network_failures() {
        for body in [
            r#"{"tag_name":"v1.2.3-beta"}"#,
            r#"{"tag_name":"v1.2.3.4"}"#,
            "{}",
        ] {
            assert_eq!(
                check_release_with("1.0.0", || Ok(body.to_owned()))
                    .unwrap_err()
                    .code,
                "update_response_invalid"
            );
        }
        assert_eq!(
            check_release_with("1.0.0", || Err(AppError::new(
                "update_check_failed",
                "offline"
            )))
            .unwrap_err()
            .code,
            "update_check_failed"
        );
    }
}
