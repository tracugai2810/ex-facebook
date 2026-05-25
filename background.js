const DEFAULT_LINK1 = "https://gemini.google.com/u/0/gem/9c58f20ba4a8";
const DEFAULT_LINK2 = "https://claude.ai/project/019e2adc-2890-7738-9366-85a2977bf2f4";

// Lắng nghe tín hiệu từ content.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "open_ai_popup") {
    // Đọc cấu hình từ storage
    chrome.storage.local.get({
      saPopupLink1: DEFAULT_LINK1,
      saPopupLink2: DEFAULT_LINK2,
      saPopupWidth: 1000,
      saPopupHeight: 800
    }, (result) => {
      const link1 = result.saPopupLink1;
      const link2 = result.saPopupLink2;
      
      const width = result.saPopupWidth;
      const height = result.saPopupHeight;
      
      // Tính toán tọa độ để ra giữa màn hình
      const sw = request.sw || 1920;
      const sh = request.sh || 1080;
      const left = Math.round((sw - width) / 2);
      const top = Math.round((sh - height) / 2);

      // Mở Popup 1
      chrome.windows.create({
        url: link1,
        type: "popup",
        width: width,
        height: height,
        left: left > 0 ? left : 0,
        top: top > 0 ? top : 0,
        focused: true
      }, (win) => {
        if (win) {
          // Lưu lại thông tin popup 2 cho popup 1 này vào storage (chống chết Service Worker)
          const key = "pendingPopup_" + win.id;
          chrome.storage.local.set({
            [key]: {
              url: link2,
              width: width,
              height: height,
              left: left > 0 ? left : 0,
              top: top > 0 ? top : 0
            }
          });
        }
      });
    });
  }
});

// Lắng nghe sự kiện đóng cửa sổ
chrome.windows.onRemoved.addListener((windowId) => {
  const key = "pendingPopup_" + windowId;
  chrome.storage.local.get(key, (result) => {
    const nextPopup = result[key];
    if (nextPopup) {
      // Xóa khỏi storage để dọn rác
      chrome.storage.local.remove(key);
      
      // Popup 1 vừa bị đóng -> Mở Popup 2
      if (nextPopup.url) {
        chrome.windows.create({
          url: nextPopup.url,
          type: "popup",
          width: nextPopup.width,
          height: nextPopup.height,
          left: nextPopup.left,
          top: nextPopup.top,
          focused: true
        });
      }
    }
  });
});
