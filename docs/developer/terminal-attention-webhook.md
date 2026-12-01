# Terminal attention webhook

An optional server preference, `attention_webhook_url`, enables a plain-text POST
when a chat session or an instrumented Codex or Claude terminal enters an
attention episode. The default body is `<project> · <session> is waiting for your input`;
`Title` and `Tags` are compatible with ntfy. Repeated signals in one episode
are deduplicated per session. A reply, a new send, or terminal idle re-arms it.
No session deep link is emitted because a public session URL is not available.

`attention_webhook_headers` is an optional map of HTTP header names to values,
for example an `Authorization` header. Configure it through the server preference
patch mechanism or the local preferences file. These values are stored in the
preferences file, so protect that file accordingly. They are excluded from the
server preferences envelope. Use HTTPS for credentials. Redirects are disabled;
request failures are logged without the URL, headers, or response body. There is
no retry, and the request times out after five seconds.

Optional `attention_webhook_title_template` and `attention_webhook_body_template`
preferences can be set in Notifications. Leave either empty to use its default
(`Jean` for the title). Both support `{project}`, `{session}`, and `{event}`;
the event is `waiting`, `done`, or `failed`. Unknown placeholders remain literal,
and substituted values are not interpreted as templates. The title is an HTTP
header and must contain characters accepted by the HTTP client. Avoid supplying
a separate `Title` in custom headers. Successful deliveries log the event and HTTP
status; unsuccessful HTTP responses log the event and status as warnings.

`attention_webhook_on_done` defaults to false. When enabled it also reports chat
completion or errors (`<project> · <session> finished` / `<project> · <session> failed`)
and instrumented terminal closure.
Terminal closure includes a crash or kill, not necessarily successful completion.
Chat waits are derived from emitted question, plan and interactive approval
events; a plan or question followed by `chat:done` remains an attention episode.
Cancellation is not reported as completion. Coverage depends on the backend
emitting these Jean events; a backend that auto-accepts a request does not emit
an interactive wait. Uninstrumented terminals remain outside coverage, and
existing custom CLI hooks can prevent terminal instrumentation. Episode state
is in memory and is reset on Jean restart. Webhook delivery is best effort.
