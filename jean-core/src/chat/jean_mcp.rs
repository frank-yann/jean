//! Jean MCP runtime helper.
//!
//! Builds the `mcpServers.jean` entry and merges it into a CLI's MCP config
//! for callers that explicitly opt into runtime config assembly. Normal Jean
//! CLI sessions use the persistent config writers in `jean_mcp_config` so the
//! server is visible to users. The stdio helper proxies over a Jean-owned local
//! local IPC; no HTTP listener/port is required.

use std::path::{Path, PathBuf};
use std::time::SystemTime;

use serde_json::{json, Value};
use tauri::AppHandle;

use crate::jean_mcp_core::{
    next_depth, JEAN_MCP_DEPTH_ENV, JEAN_MCP_SESSION_ENV, JEAN_MCP_SOCKET_ENV, JEAN_MCP_STDIO_ARG,
    JEAN_MCP_TOKEN_ENV,
};

/// Build the `{"jean": {...}}` MCP server entry for injection.
/// Returns None when the pref is off or the stdio socket isn't running.
pub async fn build_jean_mcp_entry(app: &AppHandle, session_id: &str) -> Option<Value> {
    let prefs = crate::load_preferences(app.clone()).await.ok()?;
    if !prefs.jean_mcp_enabled {
        return None;
    }

    let (running, socket_path, token) =
        crate::jean_mcp_socket::get_socket_status(app.clone()).await;
    if !running {
        return None;
    }

    let command = crate::jean_mcp_config::get_stable_launcher_command();
    let depth = next_depth().to_string();
    let socket_path = socket_path?;
    let token = token?;

    let server_name = crate::jean_mcp_config::current_mode().server_name();

    Some(json!({
        server_name.to_string(): {
            "type": "stdio",
            "command": command,
            "args": [JEAN_MCP_STDIO_ARG],
            "env": {
                JEAN_MCP_SOCKET_ENV: socket_path,
                JEAN_MCP_TOKEN_ENV: token,
                JEAN_MCP_SESSION_ENV: session_id,
                JEAN_MCP_DEPTH_ENV: depth,
            }
        }
    }))
}

/// Merge the Jean MCP entry into an existing `--mcp-config` JSON string.
pub async fn merge_into_mcp_config(
    app: &AppHandle,
    session_id: &str,
    existing: Option<&str>,
) -> Option<String> {
    let entry = build_jean_mcp_entry(app, session_id).await?;
    let entry_obj = entry.as_object()?.clone();

    let mut config: Value = match existing {
        Some(s) if !s.trim().is_empty() => match serde_json::from_str(s) {
            Ok(value) => value,
            Err(e) => {
                let preview: String = s.chars().take(200).collect();
                log::warn!(
                    "Jean MCP: failed to parse existing --mcp-config JSON ({e}); \
                     replacing with a fresh config that only contains the Jean entry. \
                     Preview: {preview:?}"
                );
                json!({ "mcpServers": {} })
            }
        },
        _ => json!({ "mcpServers": {} }),
    };

    let mcp_servers = config
        .as_object_mut()
        .and_then(|root| {
            if !root.contains_key("mcpServers") {
                root.insert(
                    "mcpServers".to_string(),
                    Value::Object(serde_json::Map::new()),
                );
            }
            root.get_mut("mcpServers")
        })
        .and_then(|v| v.as_object_mut())?;

    for (k, v) in entry_obj {
        mcp_servers.insert(k, v);
    }

    serde_json::to_string(&config).ok()
}

/// Return the env var pair (key, value) to set on a spawned child process so
/// it knows its Jean MCP recursion depth.
pub fn child_depth_env() -> (String, String) {
    (JEAN_MCP_DEPTH_ENV.to_string(), next_depth().to_string())
}

/// App-data subdirectory for runtime MCP config files. These hold the Jean
/// MCP token (and any secret of the user's enabled servers), so Jean writes
/// them here and passes only the path on the command line: `argv` is readable
/// by every local account through `ps` / `/proc`.
const PRIVATE_MCP_CONFIG_DIR: &str = "mcp-configs";

pub(crate) fn private_mcp_config_dir(app_data: &Path) -> PathBuf {
    app_data.join(PRIVATE_MCP_CONFIG_DIR)
}

/// Write `contents` to a new owner-only file (0600, in a 0700 directory) and
/// return its path. The file is created complete: it is written under a
/// `.partial` name with `create_new` (never follows or reuses a path), then
/// renamed into place.
pub(crate) fn write_private_mcp_config(
    app_data: &Path,
    label: &str,
    contents: &str,
) -> std::io::Result<PathBuf> {
    use std::io::Write;

    let dir = private_mcp_config_dir(app_data);
    std::fs::create_dir_all(&dir)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700))?;
    }

    let label: String = label
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(64)
        .collect();
    let stem = format!("{label}-{}", uuid::Uuid::new_v4());
    let path = dir.join(format!("{stem}.json"));
    let partial = dir.join(format!("{stem}.json.partial"));

    let mut options = std::fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let written = options.open(&partial).and_then(|mut file| {
        file.write_all(contents.as_bytes())?;
        file.sync_all()
    });
    if let Err(error) = written.and_then(|()| std::fs::rename(&partial, &path)) {
        let _ = std::fs::remove_file(&partial);
        return Err(error);
    }
    Ok(path)
}

/// Runtime MCP config file that is deleted when dropped (end of the run).
/// Files left by a Jean that exited mid-run are removed at the next startup by
/// [`sweep_private_mcp_configs`].
#[derive(Debug)]
pub(crate) struct PrivateMcpConfigFile(PathBuf);

impl PrivateMcpConfigFile {
    pub(crate) fn write(app_data: &Path, label: &str, contents: &str) -> std::io::Result<Self> {
        write_private_mcp_config(app_data, label, contents).map(Self)
    }

    pub(crate) fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for PrivateMcpConfigFile {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

/// Delete runtime MCP config files last modified before `cutoff`. Called at
/// startup with the startup time, so files of runs started by this Jean
/// instance are kept. CLIs read the file when they start, so a run that
/// survived the restart no longer needs it.
pub fn sweep_private_mcp_configs(app_data: &Path, cutoff: SystemTime) {
    let Ok(entries) = std::fs::read_dir(private_mcp_config_dir(app_data)) else {
        return;
    };
    for entry in entries.flatten() {
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        if !meta.is_file() {
            continue;
        }
        if meta.modified().is_ok_and(|modified| modified < cutoff) {
            let _ = std::fs::remove_file(entry.path());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn private_mcp_config_is_owner_only_and_removed_on_drop() {
        let temp = tempfile::tempdir().unwrap();
        let file = PrivateMcpConfigFile::write(temp.path(), "sess/../1", "{\"k\":1}").unwrap();
        let path = file.path().to_path_buf();
        assert_eq!(path.parent().unwrap(), private_mcp_config_dir(temp.path()));
        assert!(path
            .file_name()
            .unwrap()
            .to_string_lossy()
            .starts_with("sess1-"));
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "{\"k\":1}");
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = |p: &Path| std::fs::metadata(p).unwrap().permissions().mode() & 0o777;
            assert_eq!(mode(&path), 0o600);
            assert_eq!(mode(&private_mcp_config_dir(temp.path())), 0o700);
        }
        drop(file);
        assert!(!path.exists());
    }

    #[test]
    fn sweep_removes_only_files_older_than_cutoff() {
        let temp = tempfile::tempdir().unwrap();
        let old = write_private_mcp_config(temp.path(), "old", "{}").unwrap();
        let cutoff = SystemTime::now() + std::time::Duration::from_secs(1);
        sweep_private_mcp_configs(temp.path(), cutoff);
        assert!(!old.exists());

        let fresh = write_private_mcp_config(temp.path(), "fresh", "{}").unwrap();
        sweep_private_mcp_configs(temp.path(), SystemTime::UNIX_EPOCH);
        assert!(fresh.exists());
    }
}
