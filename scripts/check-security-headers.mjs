// Smoke test for the security headers of a running production build.
// Usage: node scripts/check-security-headers.mjs [base-url]

const baseUrl = process.argv[2] ?? "http://127.0.0.1:3000";

// Mirrors headers() in next.config.ts.
const STATIC_HEADERS = {
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-content-type-options": "nosniff",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
};

const failures = [];

for (const path of ["/", "/streams/1"]) {
  const { headers } = await fetch(new URL(path, baseUrl));
  const csp = headers.get("content-security-policy") ?? "";

  if (!/'nonce-[^']+'/.test(csp)) failures.push(`${path}: Content-Security-Policy nonce`);
  if (!csp.includes("frame-ancestors 'none'")) {
    failures.push(`${path}: Content-Security-Policy frame-ancestors 'none'`);
  }
  for (const [name, value] of Object.entries(STATIC_HEADERS)) {
    if (headers.get(name) !== value) failures.push(`${path}: ${name}`);
  }
}

if (failures.length > 0) {
  console.error(`Missing or wrong security headers:\n${failures.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log("Security headers are present.");
}
