export function classifyBrowser(userAgent = '', maxTouchPoints = 0) {
  const ua = typeof userAgent === 'string' ? userAgent : '';
  const touch = Number(maxTouchPoints) > 1;
  const ios = /iP(hone|ad|od)/i.test(ua) || (/Macintosh/i.test(ua) && touch);
  const android = /Android/i.test(ua);
  const inAppBrowser = /Gmail|Outlook|Mail\.ru|Instagram|Facebook|Line\/|Twitter/i.test(ua) && !/Chrome\/|Firefox\/|Edg\/|Safari\//i.test(ua);

  let os = 'other';
  if (ios) os = 'ios';
  else if (android) os = 'android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macos';
  else if (/Windows/i.test(ua)) os = 'windows';
  else if (/Linux/i.test(ua)) os = 'linux';

  let browser = 'other';
  if (/Edg\//i.test(ua)) browser = 'edge';
  else if (/Firefox\/|FxiOS\//i.test(ua)) browser = 'firefox';
  else if (/Chrome\/|CriOS\//i.test(ua)) browser = 'chrome';
  else if (/Safari\//i.test(ua)) browser = 'safari';
  else if (/SamsungBrowser\//i.test(ua)) browser = 'samsung';

  return {
    os,
    browser,
    isMobile: ios || android,
    inAppBrowser: inAppBrowser || (/Android/i.test(ua) && /Version\//i.test(ua) && !/Chrome\//i.test(ua)),
  };
}

export function detectScreenShareSupport({
  isSecureContext = true,
  hasMediaDevices = true,
  hasGetDisplayMedia = true,
  userAgent = '',
  maxTouchPoints = 0,
} = {}) {
  const info = classifyBrowser(userAgent, maxTouchPoints);
  const secureContext = Boolean(isSecureContext);
  const apiAvailable = Boolean(hasMediaDevices && hasGetDisplayMedia);
  const supported = secureContext && apiAvailable;
  const environment = info.isMobile ? info.os : info.os === 'other' ? 'other' : 'desktop';
  const desktopHint = 'Use a desktop browser (Chrome, Edge, Firefox, or Safari) over HTTPS to present.';
  const continueHint = 'You can still join with microphone, camera, and view shared screens.';

  let reason = 'supported';
  let message = '';
  let title = 'Share your screen';

  if (!secureContext) {
    reason = 'insecure-context';
    message = `Screen sharing requires a secure (HTTPS) context. Open this meeting over an https:// link in a supported browser. ${continueHint}`;
    title = 'Screen sharing requires HTTPS';
  } else if (!hasMediaDevices) {
    reason = 'media-devices-unavailable';
    message = info.isMobile
      ? `This mobile browser does not expose media capture APIs and cannot share its screen. ${desktopHint} ${continueHint}`
      : `This browser does not expose media capture APIs and cannot share its screen. ${desktopHint}`;
    title = 'Screen sharing is unavailable in this browser';
  } else if (!hasGetDisplayMedia) {
    reason = 'api-unavailable';
    const inAppHint = info.inAppBrowser
      ? ' If you opened this link inside an email app, open it in a standalone browser or on a desktop computer.'
      : '';
    if (info.os === 'ios') {
      message = `This iPhone/iPad browser cannot share its screen. iOS screen capture is available through Safari on iOS 27+ or a native app using ReplayKit/ScreenCaptureKit, not this web browser. ${desktopHint} ${continueHint}${inAppHint}`;
    } else if (info.os === 'android') {
      message = `This Android browser cannot share its screen. Android browsers do not expose web screen capture; native apps use MediaProjection. ${desktopHint} ${continueHint}${inAppHint}`;
    } else if (info.inAppBrowser) {
      message = `Screen sharing is unavailable in this in-app browser. Open the meeting link in a standalone browser or on a desktop computer. ${continueHint}`;
    } else {
      message = `Screen sharing is not available in this browser. ${desktopHint}`;
    }
    title = 'Screen sharing is not supported in this browser';
  }

  const inlineNotice = supported
    ? null
    : reason === 'insecure-context'
      ? 'Screen sharing requires HTTPS. Microphone, camera, and viewing shared screens still work.'
      : info.isMobile
        ? `Screen sharing is unavailable in this ${info.os === 'ios' ? 'iPhone/iPad' : 'Android'} browser. Microphone, camera, and viewing shared screens still work.`
        : 'Screen sharing is unavailable in this browser. Meeting audio, video, and viewing shared screens still work.';

  return {
    supported,
    reason,
    secureContext,
    apiAvailable,
    environment,
    os: info.os,
    browser: info.browser,
    inAppBrowser: info.inAppBrowser,
    message,
    title,
    inlineNotice,
  };
}

export function screenShareErrorMessage(error, support = detectScreenShareSupport()) {
  if (!error || error.name === 'AbortError') return null;
  const mobileHint = support.environment === 'ios'
    ? 'On iPhone/iPad, screen capture requires Safari on iOS 27+ or a native app using ReplayKit/ScreenCaptureKit.'
    : support.environment === 'android'
      ? 'Android browsers cannot share their screen; native Android apps use MediaProjection.'
      : '';

  switch (error.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      if (support.environment === 'ios' || support.environment === 'android') {
        return `${support.message} ${mobileHint}`.trim();
      }
      return 'Screen sharing permission was denied, or this browser blocked screen capture. Check browser permissions and try again.';
    case 'NotFoundError':
      return 'No screen or window was available to share.';
    case 'NotReadableError':
      return 'The selected screen could not be captured.';
    case 'SecurityError':
      return 'Screen sharing requires a secure (HTTPS) context. Open the meeting over https://.';
    case 'NotSupportedError':
      return support.message || 'Screen sharing is not supported in this browser.';
    default:
      return `Could not start screen sharing.${mobileHint ? ` ${mobileHint}` : ''}`;
  }
}
