import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyBrowser,
  detectScreenShareSupport,
  screenShareErrorMessage,
} from './screenShareSupport.js';

const DESKTOP_CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ANDROID_CHROME_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IOS_SAFARI_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const IOS_GMAIL_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Gmail/ios';

test('supports desktop browsers when getDisplayMedia exists in a secure context', () => {
  const result = detectScreenShareSupport({ isSecureContext: true, hasGetDisplayMedia: true, userAgent: DESKTOP_CHROME_UA });
  assert.equal(result.supported, true);
  assert.equal(result.reason, 'supported');
  assert.equal(result.environment, 'desktop');
  assert.equal(result.inlineNotice, null);
});

test('API detection decides support rather than user agent alone', () => {
  const ios27 = detectScreenShareSupport({ isSecureContext: true, hasGetDisplayMedia: true, userAgent: IOS_SAFARI_UA });
  assert.equal(ios27.supported, true, 'iOS with getDisplayMedia available is allowed to try');

  const desktopNoApi = detectScreenShareSupport({ isSecureContext: true, hasGetDisplayMedia: false, userAgent: DESKTOP_CHROME_UA });
  assert.equal(desktopNoApi.supported, false);
  assert.equal(desktopNoApi.reason, 'api-unavailable');
});

test('explains insecure context and keeps meeting usable', () => {
  const result = detectScreenShareSupport({ isSecureContext: false, hasGetDisplayMedia: true, userAgent: ANDROID_CHROME_UA });
  assert.equal(result.supported, false);
  assert.equal(result.reason, 'insecure-context');
  assert.match(result.message, /HTTPS/i);
  assert.match(result.inlineNotice, /microphone, camera/i);
});

test('explains Android and iOS limitations without disabling the meeting', () => {
  const android = detectScreenShareSupport({ hasGetDisplayMedia: false, userAgent: ANDROID_CHROME_UA });
  assert.equal(android.supported, false);
  assert.equal(android.environment, 'android');
  assert.match(android.message, /Android browser cannot share/i);
  assert.match(android.message, /MediaProjection/i);
  assert.match(android.inlineNotice, /Microphone, camera/i);

  const ios = detectScreenShareSupport({ hasGetDisplayMedia: false, userAgent: IOS_SAFARI_UA });
  assert.equal(ios.supported, false);
  assert.equal(ios.environment, 'ios');
  assert.match(ios.message, /iOS 27\+/i);
  assert.match(ios.message, /ReplayKit\/ScreenCaptureKit/i);
  assert.match(ios.inlineNotice, /Microphone, camera/i);
});

test('detects in-app email browsers and describes opening a standalone browser', () => {
  const info = classifyBrowser(IOS_GMAIL_UA);
  assert.equal(info.os, 'ios');
  assert.equal(info.inAppBrowser, true);
  const result = detectScreenShareSupport({ hasGetDisplayMedia: false, userAgent: IOS_GMAIL_UA });
  assert.match(result.message, /standalone browser/i);
});

test('maps getDisplayMedia errors to clear messages', () => {
  const android = detectScreenShareSupport({ hasGetDisplayMedia: false, userAgent: ANDROID_CHROME_UA });
  assert.equal(screenShareErrorMessage({ name: 'AbortError' }, android), null);
  assert.match(screenShareErrorMessage({ name: 'NotAllowedError' }, android), /Android browser cannot share/i);
  assert.equal(screenShareErrorMessage({ name: 'NotFoundError' }, android), 'No screen or window was available to share.');
  assert.match(screenShareErrorMessage({ name: 'SecurityError' }, android), /HTTPS/);
  assert.match(screenShareErrorMessage({ name: 'NotSupportedError' }, android), /Android browser cannot share/i);
});
