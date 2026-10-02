/**
 * Content tooling pass 3: dom snapshots reflect live form state (properties set from code), and
 * `domEvents.props` reads live element properties.
 */
import { afterEach, describe, expect, it } from "vitest";
import { readProperties, snapshotHtml } from "@/lib/runner/sandbox/dom-events";
import { validateHostMessage } from "@/lib/runner/sandbox/validate";
import { parseSandboxMessage } from "@/lib/runner/types";

afterEach(() => {
  document.head.innerHTML = "";
  document.body.innerHTML = "";
});

const $ = <T extends Element>(selector: string) => document.querySelector(selector) as T;

describe("snapshotHtml reflects live form state", () => {
  it("shows values, checked, selected, disabled and open set through properties", () => {
    document.body.innerHTML = [
      '<input id="name" value="start">',
      '<input id="empty">',
      '<input id="ok" type="checkbox">',
      '<input id="was" type="checkbox" checked>',
      '<input id="r" type="radio" name="r">',
      '<textarea id="note">first</textarea>',
      '<select id="size"><option value="s">S</option><option value="m">M</option></select>',
      '<button id="go">Go</button>',
      '<details id="more"><summary>More</summary></details>',
    ].join("");
    $<HTMLInputElement>("#name").value = "Ada";
    $<HTMLInputElement>("#ok").checked = true;
    $<HTMLInputElement>("#was").checked = false;
    $<HTMLInputElement>("#r").checked = true;
    $<HTMLTextAreaElement>("#note").value = "second";
    $<HTMLSelectElement>("#size").value = "m";
    $<HTMLButtonElement>("#go").disabled = true;
    $<HTMLDetailsElement>("#more").open = true;

    const html = snapshotHtml(document);
    expect(html).toContain('<input id="name" value="Ada">');
    expect(html).toContain('<input id="empty">');
    expect(html).toContain('<input id="ok" type="checkbox" checked="">');
    expect(html).toContain('<input id="was" type="checkbox">');
    expect(html).toContain('<input id="r" type="radio" name="r" checked="">');
    expect(html).toContain('<textarea id="note" value="second">first</textarea>');
    expect(html).toContain('<select id="size" value="m">');
    expect(html).toContain('<option value="m" selected="">M</option>');
    expect(html).toContain('<option value="s">S</option>');
    expect(html).toContain('<button id="go" disabled="">Go</button>');
    expect(html).toContain('<details id="more" open="">');

    // The live page is untouched.
    expect($("#name").getAttribute("value")).toBe("start");
    expect($("#ok").hasAttribute("checked")).toBe(false);
    expect($("#was").hasAttribute("checked")).toBe(true);
  });

  it("leaves untouched controls exactly as authored", () => {
    document.body.innerHTML =
      '<form><input id="a" value="x"><input type="checkbox" checked><textarea>t</textarea></form>';
    expect(snapshotHtml(document)).toBe(
      '<html><head></head><body><form><input id="a" value="x"><input type="checkbox" checked=""><textarea>t</textarea></form></body></html>',
    );
  });

  it("still removes runtime elements", () => {
    document.body.innerHTML = '<input id="a"><script data-hoist-runtime>x</script>';
    $<HTMLInputElement>("#a").value = "typed";
    expect(snapshotHtml(document)).toBe(
      '<html><head></head><body><input id="a" value="typed"></body></html>',
    );
  });
});

describe("readProperties", () => {
  it("reads live properties of the first match and skips selectors that match nothing", () => {
    document.body.innerHTML = '<input id="a"><input id="a2" type="checkbox">';
    $<HTMLInputElement>("#a").value = "hi";
    expect(
      readProperties(document, {
        "#a": ["value", "missing"],
        "#a2": ["checked"],
        "#none": ["value"],
        "[bad": ["value"],
      }),
    ).toEqual({ "#a": { value: "hi", missing: undefined }, "#a2": { checked: false } });
  });
});

describe("protocol", () => {
  it("accepts domEvents.props from the host and props/storage in replies", () => {
    const message = {
      v: 1,
      type: "evalRequest",
      runId: "r",
      callId: "c",
      request: { op: "domEvents", events: [], props: { "#a": ["value"] } },
    };
    expect(validateHostMessage(message)).not.toBeNull();
    expect(
      validateHostMessage({
        ...message,
        request: { op: "domEvents", events: [], props: { a: 1 } },
      }),
    ).toBeNull();
    const reply = parseSandboxMessage({
      v: 1,
      type: "domSnapshot",
      runId: "r",
      callId: "c",
      html: "<html></html>",
      props: { "#a": { value: { type: "string", value: "x" } } },
      storage: { k: "v" },
    });
    expect(reply).toMatchObject({
      props: { "#a": { value: { type: "string", value: "x" } } },
      storage: { k: "v" },
    });
  });
});
