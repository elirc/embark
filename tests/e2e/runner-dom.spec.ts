import { expect, test } from "@playwright/test";
import { consoleText, evalOp, expectNoErrors, openHarness, runCode } from "./runner-harness";

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

const PAGE = `<!DOCTYPE html>
<html lang="en">
  <head>
    <title>Counter</title>
    <link rel="stylesheet" href="style.css">
  </head>
  <body>
    <h1 id="title">Count: 0</h1>
    <button id="add">Add</button>
    <form id="form"><input id="name" name="name"><button>Save</button></form>
    <p id="greeting"></p>
    <ul id="keys"></ul>
    <script type="module" src="main.js"></script>
  </body>
</html>
`;

const MAIN = `import { label } from "./label.js";
let count = Number(localStorage.getItem("count") ?? 0);
const title = document.querySelector("#title");
title.textContent = label(count);
document.querySelector("#add").addEventListener("click", () => {
  count++;
  title.textContent = label(count);
  localStorage.setItem("count", count);
  console.log("clicked", count);
});
document.querySelector("#form").addEventListener("submit", (event) => {
  event.preventDefault();
  document.querySelector("#greeting").textContent = "Hello, " + document.querySelector("#name").value;
});
document.addEventListener("keydown", (event) => {
  const li = document.createElement("li");
  li.textContent = event.key;
  document.querySelector("#keys").append(li);
});
`;

const FILES = {
  "index.html": PAGE,
  "main.js": MAIN,
  "label.js": 'export const label = (n) => "Count: " + n;\n',
  "style.css": "h1 { color: rgb(200, 0, 0); }\n",
};

test.describe("dom mode runner", () => {
  test("renders the page, runs its module scripts and inlines its stylesheet", async ({ page }) => {
    const result = await runCode(page, "dom", FILES, { storage: { count: "4" } });
    expectNoErrors(result);
    expect(result.dom?.html).toContain('<h1 id="title">Count: 4</h1>');
    expect(result.dom?.html).not.toContain("data-hoist-runtime");
    expect(result.dom?.html).not.toContain("<script");
    expect(result.globals.count).toEqual({ type: "number", value: 4 });
    const frame = page.frameLocator("#sandbox-container iframe");
    await expect(frame.locator("#title")).toHaveText("Count: 4");
    await expect(frame.locator("#title")).toHaveCSS("color", "rgb(200, 0, 0)");
    const sandboxAttr = await page.locator("#sandbox-container iframe").getAttribute("sandbox");
    expect(sandboxAttr).not.toContain("allow-same-origin");
  });

  test("domEvents dispatch click, input, submit and keydown, then snapshot the page", async ({
    page,
  }) => {
    const result = await runCode(page, "dom", FILES);
    expectNoErrors(result);
    const reply = await evalOp(page, result.id, {
      op: "domEvents",
      events: [
        { type: "click", selector: "#add" },
        { type: "click", selector: "#add" },
        { type: "input", selector: "#name", value: "Ada" },
        { type: "submit", selector: "#form" },
        { type: "keydown", selector: "body", key: "Enter" },
        { type: "click", selector: "#missing" },
      ],
      styles: { h1: ["color", "font-weight"], "#none": ["color"] },
    });
    expect(reply.op).toBe("domEvents");
    if (reply.op !== "domEvents") return;
    expect(reply.html).toContain("Count: 2");
    expect(reply.styles).toEqual({ h1: { color: "rgb(200, 0, 0)", "font-weight": "700" } });
    expect(reply.html).toContain("Hello, Ada");
    expect(reply.html).toContain("<li>Enter</li>");
    expect(
      reply.console.map((c) => c.args.map((a) => ("value" in a ? a.value : "")).join(" ")),
    ).toEqual(["clicked 1", "clicked 2"]);
    expect(reply.console[0]).toMatchObject({ file: "main.js", line: 9 });
    expect(reply.errors).toHaveLength(1);
    expect(reply.errors[0]!.message).toContain('"#missing"');
    const read = await evalOp(page, result.id, { op: "read", name: "count" });
    expect(read).toEqual({ op: "read", found: true, value: { type: "number", value: 2 } });
  });

  test("storage changes after the run are streamed to the host", async ({ page }) => {
    await page.evaluate(async (files) => {
      const hoist = window.__hoist!;
      const sandbox = hoist.createSandbox("dom", { container: hoist.container });
      (window as unknown as { __storage: unknown[] }).__storage = [];
      const result = await sandbox.run(
        { id: "storage-run", mode: "dom", files, entry: "index.html", helpers: [] },
        { onStorage: (s) => (window as unknown as { __storage: unknown[] }).__storage.push(s) },
      );
      (window as unknown as { __sb: unknown }).__sb = sandbox;
      return result;
    }, FILES);
    await page.frameLocator("#sandbox-container iframe").locator("#add").click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __storage: unknown[] }).__storage))
      .toEqual([{ count: "1" }]);
  });

  test("an error in an inline script points at its line in index.html", async ({ page }) => {
    const result = await runCode(page, "dom", {
      "index.html":
        "<!DOCTYPE html>\n<html>\n<body>\n<p>hi</p>\n<script>\nconst items = [];\nitems.first.name;\n</script>\n</body>\n</html>\n",
    });
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({
      kind: "runtime",
      name: "TypeError",
      file: "index.html",
      line: 7,
    });
  });

  test("inline onclick handlers reach page-script functions; timers use the fake clock with wait events", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "dom",
      {
        "index.html":
          '<button id="go" onclick="start()">Go</button><p id="out">idle</p><script src="main.js"></script>',
        "main.js":
          'function start() {\n  document.querySelector("#out").textContent = "waiting";\n  setTimeout(() => { document.querySelector("#out").textContent = "done"; }, 3000);\n}\n',
      },
      { fakeClock: true },
    );
    expectNoErrors(result);
    const before = await evalOp(page, result.id, {
      op: "domEvents",
      events: [
        { type: "click", selector: "#go" },
        { type: "wait", selector: "body", ms: 1000 },
      ],
    });
    // After the last event the run settles, which lets pending timers finish.
    expect(before.op === "domEvents" && before.html).toContain(">done<");
  });

  test("snapshots reflect live form state; domEvents report props and storage (tooling pass 3)", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "dom",
      {
        "index.html":
          '<input id="name" value="start"><input id="ok" type="checkbox" checked><select id="size"><option value="s">S</option><option value="m">M</option></select><textarea id="note">first</textarea><details id="more"><summary>m</summary></details><button id="go">Go</button><script type="module" src="main.js"></script>',
        "main.js":
          'document.querySelector("#name").value = "Ada";\ndocument.querySelector("#go").addEventListener("click", () => {\n  document.querySelector("#ok").checked = false;\n  document.querySelector("#size").value = "m";\n  document.querySelector("#note").value = "second";\n  document.querySelector("#more").open = true;\n  document.querySelector("#go").disabled = true;\n  localStorage.setItem("saved", document.querySelector("#name").value);\n});\n',
      },
      { storage: { visits: "1" } },
    );
    expectNoErrors(result);
    expect(result.dom?.html).toContain('<input id="name" value="Ada">');
    expect(result.storage).toEqual({ visits: "1" });
    const reply = await evalOp(page, result.id, {
      op: "domEvents",
      events: [{ type: "click", selector: "#go" }],
      props: { "#name": ["value"], "#ok": ["checked"], "#size": ["value", "selectedIndex"] },
    });
    expect(reply.op).toBe("domEvents");
    if (reply.op !== "domEvents") return;
    expect(reply.html).toContain('<input id="ok" type="checkbox">');
    expect(reply.html).toContain('<select id="size" value="m">');
    expect(reply.html).toContain('<option value="m" selected="">M</option>');
    expect(reply.html).toContain('<textarea id="note" value="second">first</textarea>');
    expect(reply.html).toContain('<details id="more" open="">');
    expect(reply.html).toContain('<button id="go" disabled="">Go</button>');
    expect(reply.props).toEqual({
      "#name": { value: { type: "string", value: "Ada" } },
      "#ok": { checked: { type: "boolean", value: false } },
      "#size": {
        value: { type: "string", value: "m" },
        selectedIndex: { type: "number", value: 1 },
      },
    });
    expect(reply.storage).toEqual({ visits: "1", saved: "Ada" });
    // The visible page keeps its attributes: only the snapshot reflects properties.
    const frame = page.frameLocator("#sandbox-container iframe");
    await expect(frame.locator("#name")).toHaveAttribute("value", "start");
    await expect(frame.locator("#name")).toHaveValue("Ada");
  });

  test("forms submitted without preventDefault and clicked links stay in the preview", async ({
    page,
  }) => {
    const result = await runCode(page, "dom", {
      "index.html":
        '<form action="/api/hoist-form" method="post"><button id="send">Send</button></form><a id="away" href="/elsewhere">away</a><script src="main.js"></script>',
      "main.js": 'console.log("ready");\n',
    });
    expectNoErrors(result);
    const reply = await evalOp(page, result.id, {
      op: "domEvents",
      events: [
        { type: "click", selector: "#send" },
        { type: "click", selector: "#away" },
      ],
    });
    expect(reply.op === "domEvents" && consoleText({ ...result, console: reply.console })).toEqual([
      "The form was submitted, which would reload the page. Call event.preventDefault() in your submit handler to keep the page as it is.",
      'Links do not open in the preview (clicked a link to "/elsewhere").',
    ]);
  });
});
