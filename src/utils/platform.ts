type NavigatorWithUAData = Navigator & {
  userAgentData?: { platform?: string };
};

export const isMac: boolean = (() => {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as NavigatorWithUAData;
  const platform =
    nav.userAgentData?.platform || navigator.platform || navigator.userAgent;
  return /mac|iphone|ipad/i.test(platform);
})();
