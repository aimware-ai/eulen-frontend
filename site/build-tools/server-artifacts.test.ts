import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { caddySnippet, sitePolicy } from "./server-artifacts.ts";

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

  it("connects to its own origin only, and can be framed by no one", () => {
    const policy = sitePolicy(["<p></p>"]);
    expect(policy).toContain("connect-src 'self';");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("trusted-types 'none'");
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
