'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Smartphone,
  Monitor,
  CheckCircle2,
  X,
  Share,
  MoreVertical,
  Copy,
  Check,
  Sparkles,
  ExternalLink,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

type Platform = 'android' | 'ios' | 'desktop';

export default function InstallAppButton() {
  const [mounted, setMounted] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isInstalledSuccess, setIsInstalledSuccess] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [platform, setPlatform] = useState<Platform>('android');
  const [copiedLink, setCopiedLink] = useState(false);
  const [apkUrl, setApkUrl] = useState<string | null>(
    process.env.NEXT_PUBLIC_ANDROID_APK_URL || null
  );
  const [checkedApk, setCheckedApk] = useState(false);

  useEffect(() => {
    setMounted(true);

    // Detect if already running as installed standalone app
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    // Detect device platform for tailored instructions
    const ua = window.navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) {
      setPlatform('ios');
    } else if (/android/.test(ua)) {
      setPlatform('android');
    } else {
      setPlatform('desktop');
    }

    // Register Service Worker so browsers enable native PWA/WebAPK installation
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalledSuccess(true);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Check if a hosted .apk exists in /cubiq-attendance.apk when modal opens
  useEffect(() => {
    if (!isOpen || checkedApk || apkUrl) return;
    setCheckedApk(true);
    fetch('/cubiq-attendance.apk', { method: 'HEAD' })
      .then((res) => {
        if (res.ok) {
          setApkUrl('/cubiq-attendance.apk');
        }
      })
      .catch(() => {});
  }, [isOpen, checkedApk, apkUrl]);

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstalledSuccess(true);
    }
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(window.location.origin);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  if (!mounted || isStandalone) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/70 hover:bg-teal-100 dark:hover:bg-teal-900/80 border border-teal-200 dark:border-teal-800 shadow-2xs transition cursor-pointer"
        title="Install CUBIQ as a Mobile or Desktop App"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Download App</span>
        <span className="sm:hidden">App</span>
      </button>

      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setIsOpen(false)}
          >
            <div
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-300 dark:border-slate-800 shadow-2xl overflow-hidden text-slate-800 dark:text-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-gradient-to-br from-teal-50/70 to-white dark:from-teal-950/40 dark:to-slate-900">
                <div className="flex items-center gap-3.5">
                  <img
                    src="/logo.png"
                    alt="CUBIQ App Icon"
                    className="h-12 w-12 rounded-2xl object-contain bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1 shadow-xs shrink-0"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        Get CUBIQ App
                      </h3>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/70 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                        Android • iOS • PC
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Use full-screen from your home screen with GPS ready.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  aria-label="Close install modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 sm:p-6 space-y-4">
                {isInstalledSuccess ? (
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 text-sm font-medium text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      CUBIQ Attendance has been installed! You can now launch it from your home screen or app drawer.
                    </span>
                  </div>
                ) : (
                  <>
                    {/* 1-Tap Native Browser Install (when supported) */}
                    {deferredPrompt && (
                      <button
                        type="button"
                        onClick={handleNativeInstall}
                        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-500 hover:to-teal-600 text-white text-sm font-bold shadow-md transition cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Install CUBIQ App Now (1-Tap)</span>
                      </button>
                    )}

                    {/* Optional Direct APK Download (shown if .apk file or URL is hosted) */}
                    {apkUrl && (
                      <a
                        href={apkUrl}
                        download="CUBIQ-Attendance.apk"
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 shadow-xs transition"
                      >
                        <Download className="w-4 h-4 text-teal-400" />
                        <span>Download Android Installer (.APK)</span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                      </a>
                    )}

                    {/* Platform Selector Tabs */}
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setPlatform('android')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                          platform === 'android'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        Android
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlatform('ios')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                          platform === 'ios'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        iPhone / iOS
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlatform('desktop')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                          platform === 'desktop'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        Desktop
                      </button>
                    </div>

                    {/* Platform Steps */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                      {platform === 'android' && (
                        <>
                          <p className="font-bold text-slate-900 dark:text-white">
                            Install on Android (No Play Store needed):
                          </p>
                          <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                            <li>
                              Open this page in <strong>Google Chrome</strong> or <strong>Edge</strong> on Android.
                            </li>
                            <li>
                              Tap the <MoreVertical className="w-3.5 h-3.5 inline text-teal-600 dark:text-teal-400" />{' '}
                              menu in the top-right corner of Chrome.
                            </li>
                            <li>
                              Tap <strong>&ldquo;Install app&rdquo;</strong> or{' '}
                              <strong>&ldquo;Add to Home screen&rdquo;</strong> → <strong>Install</strong>.
                            </li>
                          </ol>
                        </>
                      )}

                      {platform === 'ios' && (
                        <>
                          <p className="font-bold text-slate-900 dark:text-white">
                            Install on iPhone / iPad:
                          </p>
                          <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                            <li>
                              Open this page in <strong>Safari</strong>.
                            </li>
                            <li>
                              Tap the <Share className="w-3.5 h-3.5 inline text-teal-600 dark:text-teal-400" />{' '}
                              <strong>Share</strong> button at the bottom bar.
                            </li>
                            <li>
                              Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong> →{' '}
                              <strong>Add</strong>.
                            </li>
                          </ol>
                        </>
                      )}

                      {platform === 'desktop' && (
                        <>
                          <p className="font-bold text-slate-900 dark:text-white">
                            Install on Windows / Mac:
                          </p>
                          <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                            <li>
                              Open in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.
                            </li>
                            <li>
                              Click the <strong>Install app</strong> icon in the right side of the browser address bar.
                            </li>
                            <li>
                              Click <strong>Install</strong> to launch CUBIQ in its own standalone window.
                            </li>
                          </ol>
                        </>
                      )}
                    </div>
                  </>
                )}

                {/* Share App Link Helper */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Share app link with site supervisors:
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Copied Link
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy App URL
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
