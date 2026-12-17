"use client";

import * as React from "react";
import { BellRing, CheckCircle2, Smartphone, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function MobilePushControl({
  variant = "card",
}: {
  variant?: "card" | "compact";
}) {
  const [supported, setSupported] = React.useState<boolean | null>(null);
  const [iosNeedsInstall, setIosNeedsInstall] = React.useState(false);
  const [configured, setConfigured] = React.useState(true);
  const [publicKey, setPublicKey] = React.useState<string | null>(null);
  const [isSubscribed, setIsSubscribed] = React.useState(false);
  const [permission, setPermission] = React.useState<NotificationPermission>("default");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  React.useEffect(() => {
    let active = true;

    async function init() {
      const isIos =
        /iPad|iPhone|iPod/.test(navigator.userAgent) &&
        !(window as unknown as { MSStream?: unknown }).MSStream;
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        Boolean((navigator as unknown as { standalone?: boolean }).standalone);

      if (isIos && !isStandalone) {
        if (active) setIosNeedsInstall(true);
      }

      const hasApis =
        typeof window !== "undefined" &&
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window;

      if (active) {
        setSupported(hasApis);
        if ("Notification" in window) {
          setPermission(Notification.permission);
        }
      }

      let serverSubscribedCount = 0;
      let serverConfigured = false;
      try {
        const res = await fetch("/api/push/subscribe", { cache: "no-store" });
        if (res.ok) {
          const json = (await res.json()) as {
            ok: boolean;
            data?: { configured: boolean; publicKey: string | null; subscribedCount: number };
          };
          if (active && json.ok && json.data) {
            serverConfigured = json.data.configured;
            serverSubscribedCount = json.data.subscribedCount;
            setConfigured(json.data.configured);
            setPublicKey(json.data.publicKey);
          }
        }
      } catch {
        // Ignore transient status fetch failure
      }

      if (hasApis) {
        try {
          const reg = await navigator.serviceWorker.getRegistration("/sw.js");
          const sub = reg ? await reg.pushManager.getSubscription() : null;
          if (sub && serverConfigured && serverSubscribedCount === 0) {
            // Re-bind existing device push subscription to the currently logged-in user
            const subJson = sub.toJSON();
            if (subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
              await fetch("/api/push/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  endpoint: subJson.endpoint,
                  keys: {
                    p256dh: subJson.keys.p256dh,
                    auth: subJson.keys.auth,
                  },
                }),
              }).catch(() => {});
            }
          }
          if (active) setIsSubscribed(Boolean(sub));
        } catch {
          // Ignore
        }
      }
    }

    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleEnable() {
    setBusy(true);
    setMessage(null);
    try {
      if (!publicKey) {
        setMessage({
          type: "err",
          text: "Server push keys are not configured yet. Ask ADMIN to add VAPID keys in Vercel.",
        });
        return;
      }

      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        setMessage({
          type: "err",
          text: "Browser notification permission was blocked. Please allow notifications in your browser settings.",
        });
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const subJson = sub.toJSON();
      if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
        throw new Error("Browser returned an incomplete push subscription.");
      }

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: {
            p256dh: subJson.keys.p256dh,
            auth: subJson.keys.auth,
          },
        }),
      });

      const data = (await res.json()) as { ok: boolean; error?: { message: string } };
      if (!res.ok || !data.ok) {
        throw new Error(data.error?.message || "Failed to save mobile alert subscription.");
      }

      setIsSubscribed(true);
      setMessage({
        type: "ok",
        text: "Mobile pop-up alerts enabled on this device! Tap 'Send Test Alert' to verify.",
      });
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "Could not enable mobile notifications.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint }),
        });
      }
      setIsSubscribed(false);
      setMessage({ type: "ok", text: "Mobile alerts disabled on this device." });
    } catch {
      setMessage({ type: "err", text: "Could not disable notifications on this device." });
    } finally {
      setBusy(false);
    }
  }

  async function handleTestPush() {
    setBusy(true);
    setMessage(null);
    try {
      // Ensure this device's push subscription is bound to the currently signed-in account
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          const subJson = sub.toJSON();
          if (subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
            await fetch("/api/push/subscribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                endpoint: subJson.endpoint,
                keys: {
                  p256dh: subJson.keys.p256dh,
                  auth: subJson.keys.auth,
                },
              }),
            });
          }
        }
      }

      const res = await fetch("/api/push/test", { method: "POST" });
      const data = (await res.json()) as {
        ok: boolean;
        data?: { sent: number; failed?: number; lastError?: string };
        error?: { message: string };
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error?.message || "Test alert failed.");
      }
      if ((data.data?.sent ?? 0) > 0) {
        setMessage({
          type: "ok",
          text: "Test pop-up alert sent! Check your phone notification banner.",
        });
      } else if ((data.data?.failed ?? 0) > 0) {
        setMessage({
          type: "err",
          text: `Push delivery failed (${data.data?.lastError ?? "unknown error"}). Try Disable → Enable again.`,
        });
      } else {
        setMessage({
          type: "err",
          text: "No active device subscription found. Click Disable and then Enable Mobile Alerts again.",
        });
      }
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "Could not send test alert.",
      });
    } finally {
      setBusy(false);
    }
  }

  if (variant === "compact") {
    if (supported === false || !configured) return null;
    return (
      <div className="flex items-center justify-between gap-2 border-t border-border bg-blue-50/60 px-3.5 py-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <Smartphone className="h-3.5 w-3.5 text-blue-600" />
          {isSubscribed ? "Mobile alerts ON" : "Get pop-up alerts on phone"}
        </span>
        {isSubscribed ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleTestPush}
            className="font-semibold text-blue-700 hover:underline disabled:opacity-50"
          >
            Test
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || iosNeedsInstall}
            onClick={handleEnable}
            className="rounded bg-blue-600 px-2 py-0.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "..." : "Enable"}
          </button>
        )}
      </div>
    );
  }

  return (
    <Card className="border-blue-200 bg-blue-50/40">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-blue-600" />
            <div>
              <CardTitle className="text-base">
                Mobile &amp; Desktop Pop-Up Alerts (PWA Push)
              </CardTitle>
              <CardDescription>
                Receive instant lock-screen alerts on your phone whenever a task is assigned or a team member asks ICC / ICCA for help.
              </CardDescription>
            </div>
          </div>
          {isSubscribed ? (
            <Badge variant="success" className="gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> Active on this device
            </Badge>
          ) : (
            <Badge variant="outline">Not enabled on this device</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {iosNeedsInstall && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            <strong>iPhone / iPad step:</strong> Tap Safari&apos;s <strong>Share</strong> button
            → <strong>Add to Home Screen</strong>, then open <strong>Project Kochi</strong> from
            your Home Screen icon and tap <strong>Enable Mobile Alerts</strong> below.
          </div>
        )}

        {supported === false && !iosNeedsInstall && (
          <div className="rounded-md border border-border bg-card p-2.5 text-xs text-muted-foreground">
            This browser does not support Web Push notifications. Try Chrome, Edge, or Safari (via Add to Home Screen on iPhone).
          </div>
        )}

        {!configured && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            Web Push keys (<code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> &amp;{" "}
            <code>VAPID_PRIVATE_KEY</code>) are not set on the server yet.
          </div>
        )}

        {permission === "denied" && (
          <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
            Notifications are currently blocked for this site in your browser settings. Please
            enable notifications for this website in your phone/browser settings and reload.
          </div>
        )}

        {message && (
          <div
            className={`rounded-md border p-2.5 text-xs ${
              message.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {!isSubscribed ? (
            <Button
              type="button"
              size="sm"
              disabled={busy || supported === false || !configured || iosNeedsInstall}
              onClick={handleEnable}
            >
              <BellRing className="h-4 w-4" />
              {busy ? "Enabling..." : "Enable Mobile Alerts on This Device"}
            </Button>
          ) : (
            <>
              <Button type="button" size="sm" disabled={busy} onClick={handleTestPush}>
                <BellRing className="h-4 w-4" />
                {busy ? "Sending..." : "Send Test Alert"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={handleDisable}
              >
                <Trash2 className="h-4 w-4" />
                Disable on This Device
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
