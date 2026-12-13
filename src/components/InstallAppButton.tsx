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
  ExternalLink,
  ChevronRight,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

type Platform = 'android' | 'ios' | 'desktop';

interface InstallAppButtonProps {
  variant?: 'primary' | 'outline' | 'text';
  label?: string;
  compactOnMobile?: boolean;
  className?: string;
}

export default function InstallAppButton({
  variant = 'outline',
  label = 'Download app',
  compactOnMobile = false,
  className = '',
}: InstallAppButtonProps) {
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

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) {
      setPlatform('ios');
    } else if (/android/.test(ua)) {
      setPlatform('android');
    } else {
      setPlatform('desktop');
    }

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

  const baseButtonClasses =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#A63608] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] cursor-pointer'
      : variant === 'text'
      ? 'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 py-2 rounded-xl text-sm font-medium text-[#A3AAB7] hover:text-[#F4F5F7] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] cursor-pointer'
      : 'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-storm-800 dark:text-storm-100 bg-white/90 dark:bg-matte-850/90 hover:bg-storm-100 dark:hover:bg-matte-800 border border-storm-300 dark:border-white/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-safety-500 cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`${baseButtonClasses} ${className}`.trim()}
        title="Install CUBIQ as a Mobile or Desktop App"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {compactOnMobile ? (
          <>
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">App</span>
          </>
        ) : (
          <span>{label}</span>
        )}
      </button>

      {isOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install CUBIQ App"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
            onClick={() => setIsOpen(false)}
          >
            <div
              className="w-full max-w-md glass-modal rounded-2xl overflow-hidden text-storm-900 dark:text-storm-50"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="p-5 sm:p-6 border-b border-storm-200 dark:border-white/[0.08] flex items-start justify-between gap-4 bg-storm-100/60 dark:bg-matte-850/80">
                <div className="flex items-center gap-3.5">
                  <img
                    src="/logo.png"
                    alt="CUBIQ App Icon"
                    className="h-12 w-12 rounded-xl object-contain bg-white dark:bg-matte-800 border border-storm-200 dark:border-white/10 p-1 shadow-xs shrink-0"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-storm-900 dark:text-white">
                        Install CUBIQ App
                      </h3>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-safety-500/15 text-safety-700 dark:text-safety-300 border border-safety-500/30">
                        PWA / Mobile
                      </span>
                    </div>
                    <p className="text-xs text-storm-600 dark:text-storm-300 mt-0.5">
                      Run full-screen from your home screen with GPS enabled.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-lg text-storm-500 hover:text-storm-900 dark:text-storm-400 dark:hover:text-white hover:bg-storm-200/60 dark:hover:bg-matte-800 transition"
                  aria-label="Close install modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 sm:p-6 space-y-4">
                {isInstalledSuccess ? (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>
                      CUBIQ Attendance has been installed. Launch it directly from your home screen or app drawer.
                    </span>
                  </div>
                ) : (
                  <>
                    {deferredPrompt && (
                      <button
                        type="button"
                        onClick={handleNativeInstall}
                        className="w-full flex items-center justify-center gap-2 min-h-[44px] py-3 px-4 rounded-xl bg-[#C2410C] hover:bg-[#A63608] text-white text-sm font-bold shadow-md transition cursor-pointer"
                      >
                        <Smartphone className="w-4 h-4" />
                        <span>Install CUBIQ App Now</span>
                      </button>
                    )}

                    {apkUrl && (
                      <a
                        href={apkUrl}
                        download="CUBIQ-Attendance.apk"
                        className="w-full flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-xl bg-matte-900 hover:bg-matte-800 text-white text-xs font-bold border border-white/10 shadow-xs transition"
                      >
                        <Download className="w-4 h-4 text-safety-400" />
                        <span>Download Android Installer (.APK)</span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                      </a>
                    )}

                    {/* Platform Selector Tabs */}
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-storm-100 dark:bg-matte-850 border border-storm-200 dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => setPlatform('android')}
                        className={`flex-1 flex items-center justify-center gap-1.5 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold transition ${
                          platform === 'android'
                            ? 'bg-white dark:bg-matte-800 text-[#B83609] dark:text-safety-300 shadow-xs'
                            : 'text-storm-600 dark:text-storm-400 hover:text-storm-900 dark:hover:text-white'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        Android
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlatform('ios')}
                        className={`flex-1 flex items-center justify-center gap-1.5 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold transition ${
                          platform === 'ios'
                            ? 'bg-white dark:bg-matte-800 text-[#B83609] dark:text-safety-300 shadow-xs'
                            : 'text-storm-600 dark:text-storm-400 hover:text-storm-900 dark:hover:text-white'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        iPhone / iOS
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlatform('desktop')}
                        className={`flex-1 flex items-center justify-center gap-1.5 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold transition ${
                          platform === 'desktop'
                            ? 'bg-white dark:bg-matte-800 text-[#B83609] dark:text-safety-300 shadow-xs'
                            : 'text-storm-600 dark:text-storm-400 hover:text-storm-900 dark:hover:text-white'
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        Desktop
                      </button>
                    </div>

                    {/* Platform Steps */}
                    <div className="p-4 rounded-xl bg-storm-100/70 dark:bg-matte-850/90 border border-storm-200 dark:border-white/[0.07] space-y-2.5 text-xs text-storm-700 dark:text-storm-300">
                      {platform === 'android' && (
                        <>
                          <p className="font-bold text-storm-900 dark:text-white">
                            Install on Android (Direct WebAPK):
                          </p>
                          <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                            <li>
                              Open this site in <strong>Google Chrome</strong> or <strong>Edge</strong> on Android.
                            </li>
                            <li>
                              Tap the <MoreVertical className="w-3.5 h-3.5 inline text-safety-500" /> menu in the top-right corner of Chrome.
                            </li>
                            <li className="inline-flex flex-wrap items-center gap-1">
                              <span>
                                Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>
                              </span>
                              <ChevronRight className="w-3 h-3 text-safety-500" />
                              <strong>Install</strong>.
                            </li>
                          </ol>
                        </>
                      )}

                      {platform === 'ios' && (
                        <>
                          <p className="font-bold text-storm-900 dark:text-white">
                            Install on iPhone / iPad:
                          </p>
                          <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                            <li>
                              Open this page in <strong>Safari</strong>.
                            </li>
                            <li>
                              Tap <Share className="w-3.5 h-3.5 inline text-safety-500" /> <strong>Share</strong> on the bottom toolbar.
                            </li>
                            <li className="inline-flex flex-wrap items-center gap-1">
                              <span>
                                Tap <strong>Add to Home Screen</strong>
                              </span>
                              <ChevronRight className="w-3 h-3 text-safety-500" />
                              <strong>Add</strong>.
                            </li>
                          </ol>
                        </>
                      )}

                      {platform === 'desktop' && (
                        <>
                          <p className="font-bold text-storm-900 dark:text-white">
                            Install on Windows / macOS:
                          </p>
                          <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                            <li>
                              Open in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.
                            </li>
                            <li>
                              Click the <strong>Install app</strong> icon in the address bar.
                            </li>
                            <li>
                              Confirm <strong>Install</strong> to run CUBIQ in its own standalone window.
                            </li>
                          </ol>
                        </>
                      )}
                    </div>
                  </>
                )}

                {/* Share App Link Helper */}
                <div className="pt-2 border-t border-storm-200 dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <span className="text-xs text-storm-600 dark:text-storm-300">
                    Share app URL with site supervisors:
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-storm-100 hover:bg-storm-200 dark:bg-matte-800 dark:hover:bg-matte-700 text-storm-800 dark:text-storm-200 border border-storm-200 dark:border-white/10 transition cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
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
