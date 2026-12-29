import { describe, expect, it } from "vitest";
import { sha256 } from "../../build-tools/csp.ts";
import { adminPolicy } from "./server-artifacts.ts";

describe("adminPolicy", () => {
  it("allows the page's own inline script and style by hash, and nothing inline besides", () => {
    const policy = adminPolicy(
      '<script>a()</script><script type="module" src="/assets/x.js"></script><style>p{}</style>',
    );
    expect(policy).toContain(`script-src 'self' ${sha256("a()")};`);
    expect(policy).toContain(`style-src 'self' ${sha256("p{}")};`);
    expect(policy).not.toContain("unsafe");
  });

  it("reaches its own origin only, and can be framed by no one", () => {
    const policy = adminPolicy("<p></p>");
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("connect-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain("http");
  });
});
