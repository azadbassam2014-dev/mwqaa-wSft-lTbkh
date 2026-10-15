import { useEffect, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';

type InstallChoice = {
  outcome: 'accepted' | 'dismissed';
  platform: string;
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
}

export function InstallAppPrompt() {
  const [isMobile, setIsMobile] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const updateDeviceState = () => {
      const userAgent = navigator.userAgent;
      const ios =
        /iPad|iPhone|iPod/.test(userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;

      setIsIos(ios);
      setIsMobile(mobileQuery.matches || /Android|iPhone|iPod|Mobile/i.test(userAgent));
      setIsInstalled(standalone);
    };

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    updateDeviceState();
    mobileQuery.addEventListener('change', updateDeviceState);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      mobileQuery.removeEventListener('change', updateDeviceState);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      setShowInstructions(true);
      return;
    }

    const prompt = installPrompt;
    setInstallPrompt(null);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      } else {
        setShowInstructions(true);
      }
    } catch (error) {
      console.error('App installation prompt failed:', error);
      setShowInstructions(true);
    }
  };

  if (!isMobile || isInstalled || dismissed) return null;

  return (
    <aside className="mk-install-banner" aria-label="تثبيت تطبيق أسهل طبخة">
      <div className="mk-install-banner-main">
        <span className="mk-install-icon" aria-hidden="true">
          {isIos ? <Share2 size={20} /> : <Download size={20} />}
        </span>
        <div className="mk-install-copy">
          <strong>ثبّتي أسهل طبخة على هاتفك</strong>
          <p>وصول أسرع إلى وصفاتك المفضلة من الشاشة الرئيسية.</p>
        </div>
        <button
          className="mk-install-close"
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="إغلاق اقتراح التثبيت"
          data-testid="button-dismiss-install"
        >
          <X size={18} />
        </button>
      </div>
      <button
        className="mk-install-action"
        type="button"
        onClick={handleInstall}
        data-testid="button-install-app"
      >
        {isIos ? <Share2 size={17} /> : <Download size={17} />}
        تثبيت التطبيق
      </button>
      {showInstructions && (
        <p className="mk-install-instructions" role="status">
          {isIos
            ? 'في Safari، اضغطي زر المشاركة ثم اختاري «إضافة إلى الشاشة الرئيسية».'
            : 'افتحي قائمة المتصفح ثم اختاري «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». عند توفر التثبيت المباشر سيظهر تأكيد النظام.'}
        </p>
      )}
    </aside>
  );
}
