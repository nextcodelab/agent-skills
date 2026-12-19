import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const base = "http://127.0.0.1:5199/api/";
const [action = "inbox", name, ...args] = process.argv.slice(2);
if (action === "inbox" || action === "reply") {
  const headers = { "x-editor-local": "1", "content-type": "application/json" };
  if (action === "reply" && (!name || !args.length))
    throw Error("reply ID TEXT");
  const r = await fetch(
    base + "codex-inbox",
    action === "inbox"
      ? { headers }
      : {
          headers,
          method: "POST",
          body: JSON.stringify({ id: name, reply: args.join(" ") }),
        },
  );
  if (!r.ok) throw Error(String(r.status));
  console.log(await r.text());
} else {
  const client = new Client({ name: "codex", version: "1.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(base + "external-mcp/mcp")),
  );
  try {
    if (action === "tools")
      console.log(
        (await client.listTools()).tools
          .map((t) => (name ? (t.name === name ? t : null) : t.name))
          .filter(Boolean),
      );
    else if (action === "call")
      console.log(
        JSON.stringify(
          (
            await client.callTool({
              name,
              arguments: JSON.parse(args.join(" ") || "{}"),
            })
          ).content,
        ),
      );
    else if (action === "batch") {
      const calls = JSON.parse([name, ...args].join(" "));
      if (
        !Array.isArray(calls) ||
        !calls.length ||
        calls.length > 50 ||
        calls.some(
          (c) =>
            typeof c?.name !== "string" ||
            !c.arguments?.editorProjectId ||
            c.arguments.editorProjectId !== calls[0].arguments.editorProjectId,
        )
      )
        throw Error("Use 1-50 calls for one explicit editorProjectId");
      for (const c of calls) {
        const response = await client.callTool(c);
        console.log(JSON.stringify(response.content));
        if (response.isError)
          throw Error("Batch stopped. Check completed calls before retrying.");
      }
    } else throw Error("Use inbox, reply, tools, batch, or call");
  } finally {
    await client.close();
  }
}
