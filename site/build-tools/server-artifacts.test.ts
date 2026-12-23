import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { apiOrigin, caddySnippet, sitePolicy } from "./server-artifacts.ts";

const hash = (text: string) =>
  `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

describe("sitePolicy", () => {
  it("allows every page's inline scripts and styles by hash, once each, and no external script", () => {
    const pages = [
      '<script>a()</script><script type="module" src="/assets/x.js"></script><style>p{}</style>',
      "<script>b()</script><script>a()</script>",
    ];
    const policy = sitePolicy(pages);
    const script = policy.split("; ").find((directive) => directive.startsWith("script-src "));
    expect(script?.split(" ").toSorted()).toEqual(
      ["script-src", "'self'", hash("a()"), hash("b()")].toSorted(),
    );
    expect(policy).toContain(`style-src 'self' ${hash("p{}")}`);
    expect(policy).not.toContain("unsafe-inline");
    expect(policy).not.toContain("unsafe-eval");
  });

  it("allows each style attribute the pages carry by its exact value, and no other", () => {
    const panel = "--collapsible-panel-height:auto;--collapsible-panel-width:auto";
    const pages = [
      `<div style="${panel}"></div><p style="a:&quot;b&quot;&amp;c"></p>`,
      `<div hidden style="${panel}"></div><p data-style="x:y"></p>`,
    ];
    const style = sitePolicy(pages)
      .split("; ")
      .find((directive) => directive.startsWith("style-src "));
    expect(style?.split(" ").toSorted()).toEqual(
      ["style-src", "'self'", "'unsafe-hashes'", hash(panel), hash('a:"b"&c')].toSorted(),
    );
  });

  it("names 'unsafe-hashes' only where a page carries a style attribute", () => {
    expect(sitePolicy(["<style>p{}</style>"])).not.toContain("unsafe-hashes");
  });

  it("connects to its own origin only, and can be framed by no one", () => {
    const policy = sitePolicy(["<p></p>"]);
    expect(policy).toContain("connect-src 'self';");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("trusted-types 'none'");
  });

  it("also connects to the API origin the pages read the plans from, when there is one", () => {
    expect(sitePolicy(["<p></p>"], "https://api.eulen.ai")).toContain(
      "connect-src 'self' https://api.eulen.ai;",
    );
  });
});

describe("apiOrigin", () => {
  it("is the build's VITE_API_URL as an origin, or none", () => {
    expect(apiOrigin({ VITE_API_URL: "https://api.eulen.ai/" })).toBe("https://api.eulen.ai");
    expect(apiOrigin({})).toBeUndefined();
  });

  it("refuses anything but an origin, and plain http in production", () => {
    expect(() => apiOrigin({ VITE_API_URL: "https://api.eulen.ai/v1" })).toThrow(
      "VITE_API_URL must be an origin, with no path or query",
    );
    expect(() =>
      apiOrigin({ VITE_API_URL: "http://api.eulen.ai", VITE_ENVIRONMENT: "production" }),
    ).toThrow("VITE_API_URL must use https in production");
  });
});

describe("caddySnippet", () => {
  it("sends the policy under the environment's header name, enforcing by default", () => {
    expect(caddySnippet("default-src 'self'")).toContain(
      `header {$CSP_HEADER:Content-Security-Policy} "default-src 'self'"`,
    );
  });

  it("refuses a policy it cannot quote", () => {
    expect(() => caddySnippet('default-src "x"')).toThrow("The policy cannot be quoted for Caddy");
  });
});
