# Terminal attention webhook

An optional server preference, `attention_webhook_url`, enables a plain-text POST
when an instrumented Codex or Claude terminal enters an attention episode. The
body identifies the project and session; `Title` and `Tags` are compatible with
ntfy. A new notification is allowed after prompt submission or idle. No session
deep link is emitted because a public session URL is not available here.

`attention_webhook_headers` is an optional map of HTTP header names to values,
for example an `Authorization` header. Configure it through the server preference
patch mechanism or the local preferences file. These values are stored in the
preferences file, so protect that file accordingly. They are excluded from the
server preferences envelope. Use HTTPS for credentials. Redirects are disabled;
request failures are logged without the URL, headers, or response body. There is
no retry, and the request times out after five seconds.

`attention_webhook_on_done` also sends a notification when the instrumented
terminal closes; it defaults to false. This is terminal closure, including a
crash or kill, not necessarily successful completion. The feature does not
currently cover Jean's chat backend events or uninstrumented terminals. Existing
custom CLI hooks can prevent terminal instrumentation.
