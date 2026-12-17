import dns from "node:dns";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { ContentError } from "./mcp-common.ts";

// Addresses a public image URL must never point at: loopback, private,
// link-local, carrier-grade NAT, documentation, multicast and reserved ranges.
// Two lists: a single BlockList also matches IPv4 addresses against IPv6
// rules, so an IPv6 entry such as ::ffff:0:0/96 would block every IPv4.
const blocked4 = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked4.addSubnet(net, prefix, "ipv4");
const blocked6 = new BlockList();
for (const [net, prefix] of [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["100::", 64],
  ["2001:db8::", 32], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
] as const) blocked6.addSubnet(net, prefix, "ipv6");

// ::ffff:a.b.c.d and its hex form ::ffff:7f00:1 (as URL parsing writes it).
function mappedIPv4(address: string) {
  const dotted = /^::ffff:(?:0:)?(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  if (dotted) return dotted;
  const hex = /^::ffff:(?:0:)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(address);
  if (!hex) return null;
  const [hi, lo] = [parseInt(hex[1], 16), parseInt(hex[2], 16)];
  return [hi >> 8, hi & 255, lo >> 8, lo & 255].join(".");
}

export function isPublicAddress(address: string) {
  const family = isIP(address);
  if (family === 4) return !blocked4.check(address, "ipv4");
  if (family !== 6) return false;
  const mapped = mappedIPv4(address);
  if (mapped) return !blocked4.check(mapped, "ipv4");
  return !blocked6.check(address, "ipv6");
}

/** An https URL without credentials whose host is not local or a private IP literal. */
export function isPublicHttpsUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isIP(host)) return isPublicAddress(host);
  return host.includes(".") && !/(^|\.)(localhost|local|internal|localdomain|home\.arpa)$/.test(host);
}

/** A link target for article text: http(s)/mailto without credentials, or a site path / anchor. */
export function isSafeLinkUrl(value: string) {
  if (/^\/(?!\/)/.test(value) || value.startsWith("#")) return !/[\s<>"]/.test(value);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol === "mailto:") return true;
  return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password && url.hostname.includes(".");
}

// Resolves through DNS and refuses any private answer. Used as the socket's
// lookup, so the address checked is the address connected to (no rebinding).
const publicLookup = ((hostname: string, options: dns.LookupOptions, callback: (...args: unknown[]) => void) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    const list = addresses as dns.LookupAddress[];
    if (!list.length || list.some((a) => !isPublicAddress(a.address))) {
      return callback(Object.assign(new Error("Refusing a private address"), { code: "EPRIVATE" }));
    }
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}) as unknown as LookupFunction;

/**
 * Downloads at most maxBytes from a public https URL, following up to three
 * redirects that are each checked again. Errors become ContentError messages.
 */
export function downloadPublicFile(url: string, maxBytes: number, timeoutMs = 20000, redirects = 3): Promise<Buffer> {
  if (!isPublicHttpsUrl(url)) return Promise.reject(new ContentError("File URL must be a public https URL."));
  return new Promise((resolve, reject) => {
    const fail = (message: string) => reject(new ContentError(message));
    const tooLarge = `Image exceeds ${Math.round(maxBytes / 1048576)} MiB.`;
    const request = https.get(url, { lookup: publicLookup, timeout: timeoutMs, headers: { accept: "image/*" } }, (response) => {
      const status = response.statusCode ?? 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.resume();
        if (!redirects) return fail("Too many redirects while downloading the file.");
        const next = new URL(response.headers.location, url).href;
        return downloadPublicFile(next, maxBytes, timeoutMs, redirects - 1).then(resolve, reject);
      }
      if (status !== 200) {
        response.resume();
        return fail(`Download failed with HTTP ${status}. The link may have expired; attach the file again.`);
      }
      if (Number(response.headers["content-length"]) > maxBytes) {
        response.destroy();
        return fail(tooLarge);
      }
      const chunks: Buffer[] = [];
      let size = 0;
      response.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) {
          response.destroy();
          return fail(tooLarge);
        }
        chunks.push(chunk);
      });
      response.on("end", () => resolve(Buffer.concat(chunks)));
      response.on("error", () => fail("Download was interrupted."));
    });
    request.on("timeout", () => request.destroy(new Error("timeout")));
    request.on("error", (error: NodeJS.ErrnoException) =>
      fail(error.code === "EPRIVATE" ? "File URL must not point to a private address." : "Unable to download the file."),
    );
  });
}
