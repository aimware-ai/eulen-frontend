import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { caddySnippet, contentSecurityPolicy, inlineCode, reportEndpoint } from "./csp.ts";
import { precompress } from "./precompress.ts";
import { type PublicConfig, resolvePublicConfig } from "./public-config.ts";

const CONFIG: PublicConfig = {
  VITE_API_URL: "https://api.eulen.ai",
  VITE_AUTH_URL: "https://auth.eulen.ai",
  VITE_STORAGE_URL: "https://storage.eulen.ai",
  VITE_TURNSTILE_SITE_KEY: "0x4AAAAAAAreal",
  VITE_ENVIRONMENT: "production",
  VITE_SENTRY_DSN: "https://key123@o1.ingest.sentry.io/456",
  VITE_RELEASE: "abc",
  VITE_SENTRY_TRACES_SAMPLE_RATE: "0.1",
  VITE_FACEBOOK_SIGN_IN: "true",
};

const HTML = `<!doctype html><html><head><script>boot();</script><style>.boot{display:block}</style>
<script type="module" crossorigin src="/assets/index.js"></script></head><body></body></html>`;

function hash(text: string): string {
  return `'sha256-${createHash("sha256").update(text).digest("base64")}'`;
}

describe("the build's configuration", () => {
  it("fills in the local stack for the development server and tests", () => {
    const config = resolvePublicConfig({}, true);
    expect(config.VITE_API_URL).toBe("http://localhost:8000");
    expect(config.VITE_AUTH_URL).toBe("http://localhost:9999");
    expect(config.VITE_SENTRY_DSN).toBe("");
  });

  it("stops a build with every missing value named", () => {
    expect(() => resolvePublicConfig({}, false)).toThrow(
      /VITE_API_URL is not set[\s\S]*VITE_AUTH_URL is not set[\s\S]*VITE_STORAGE_URL is not set[\s\S]*VITE_TURNSTILE_SITE_KEY is not set[\s\S]*VITE_ENVIRONMENT is not set/,
    );
  });

  it("requires https origins and a real captcha key in production, and an origin, not a path", () => {
    const env = {
      ...CONFIG,
      VITE_API_URL: "http://api.eulen.ai",
      VITE_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
    };
    expect(() => resolvePublicConfig(env, false)).toThrow(
      /VITE_API_URL must use https in production[\s\S]*test key/,
    );
    expect(() =>
      resolvePublicConfig({ ...CONFIG, VITE_AUTH_URL: "https://auth.eulen.ai/v1" }, false),
    ).toThrow(/must be an origin/);
    expect(() =>
      resolvePublicConfig({ ...CONFIG, VITE_SENTRY_DSN: "https://o1.ingest.sentry.io/456" }, false),
    ).toThrow(/VITE_SENTRY_DSN/);
    // A key Sentry itself would refuse, which would leave monitoring silently off.
    expect(() =>
      resolvePublicConfig(
        { ...CONFIG, VITE_SENTRY_DSN: "https://a-b@o1.ingest.sentry.io/456" },
        false,
      ),
    ).toThrow(/VITE_SENTRY_DSN/);
    expect(
      resolvePublicConfig({ ...CONFIG, VITE_API_URL: "https://api.eulen.ai/" }, false).VITE_API_URL,
    ).toBe("https://api.eulen.ai");
  });
});

describe("the content security policy", () => {
  it("allows exactly the built page's inline script and style by hash, never 'unsafe-inline'", () => {
    expect(inlineCode(HTML)).toEqual({ scripts: ["boot();"], styles: [".boot{display:block}"] });
    const policy = contentSecurityPolicy(HTML, CONFIG);
    expect(policy).toContain(
      `script-src 'self' ${hash("boot();")} https://challenges.cloudflare.com`,
    );
    expect(policy).toContain(`style-src 'self' ${hash(".boot{display:block}")}`);
    expect(policy).not.toContain("unsafe-inline");
    expect(policy).not.toContain("unsafe-eval");
  });

  it("names every origin the app talks to, and nothing else", () => {
    const policy = contentSecurityPolicy(HTML, CONFIG);
    expect(policy).toContain(
      "connect-src 'self' https://api.eulen.ai https://auth.eulen.ai https://storage.eulen.ai https://o1.ingest.sentry.io",
    );
    for (const directive of [
      "default-src 'self'",
      "img-src 'self' data: blob:",
      "media-src 'self' https://storage.eulen.ai",
      "frame-src https://challenges.cloudflare.com",
      "worker-src 'self'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "require-trusted-types-for 'script'",
      "trusted-types eulen",
      "report-to csp-endpoint",
    ]) {
      expect(policy).toContain(directive);
    }
  });

  it("reports to the Sentry project's security endpoint, and nowhere without a DSN", () => {
    expect(reportEndpoint(CONFIG)).toBe(
      "https://o1.ingest.sentry.io/api/456/security/?sentry_key=key123&sentry_environment=production",
    );
    const quiet = { ...CONFIG, VITE_SENTRY_DSN: "" };
    expect(reportEndpoint(quiet)).toBeNull();
    expect(contentSecurityPolicy(HTML, quiet)).not.toContain("report-");
  });

  it("is sent by Caddy under the header the environment names, enforcing by default", () => {
    const snippet = caddySnippet(HTML, CONFIG);
    expect(snippet).toContain('header {$CSP_HEADER:Content-Security-Policy} "default-src');
    expect(snippet).toContain(
      'header Reporting-Endpoints `csp-endpoint="https://o1.ingest.sentry.io/api/456/security/',
    );
  });
});

describe("precompression", () => {
  it("writes a Brotli and a gzip copy beside every text file, and leaves fonts and source maps alone", () => {
    const directory = mkdtempSync(join(tmpdir(), "eulen-precompress-"));
    try {
      writeFileSync(join(directory, "index.html"), HTML);
      writeFileSync(join(directory, "font.woff2"), "binary");
      writeFileSync(join(directory, "index-abc.js.map"), "{}");
      precompress(directory);
      expect(brotliDecompressSync(readFileSync(join(directory, "index.html.br"))).toString()).toBe(
        HTML,
      );
      expect(gunzipSync(readFileSync(join(directory, "index.html.gz"))).toString()).toBe(HTML);
      expect(() => readFileSync(join(directory, "font.woff2.br"))).toThrow(/ENOENT/);
      expect(() => readFileSync(join(directory, "index-abc.js.map.br"))).toThrow(/ENOENT/);
      expect(() => readFileSync(join(directory, "index-abc.js.map.gz"))).toThrow(/ENOENT/);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
