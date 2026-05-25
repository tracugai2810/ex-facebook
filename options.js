const DEFAULT_LINK1 = "https://gemini.google.com/u/0/gem/9c58f20ba4a8";
const DEFAULT_LINK2 = "https://claude.ai/project/019e2adc-2890-7738-9366-85a2977bf2f4";

document.addEventListener("DOMContentLoaded", () => {
  const link1Input = document.getElementById("link1");
  const link2Input = document.getElementById("link2");
  const widthInput = document.getElementById("width");
  const heightInput = document.getElementById("height");
  const saveBtn = document.getElementById("saveBtn");
  const statusEl = document.getElementById("status");

  // Tải cấu hình đã lưu
  chrome.storage.local.get({
    saPopupLink1: DEFAULT_LINK1,
    saPopupLink2: DEFAULT_LINK2,
    saPopupWidth: 1000,
    saPopupHeight: 800
  }, (result) => {
    link1Input.value = result.saPopupLink1;
    link2Input.value = result.saPopupLink2;
    widthInput.value = result.saPopupWidth;
    heightInput.value = result.saPopupHeight;
  });

  // Lưu cấu hình
  saveBtn.addEventListener("click", () => {
    const link1 = link1Input.value.trim() || DEFAULT_LINK1;
    const link2 = link2Input.value.trim() || DEFAULT_LINK2;
    const width = parseInt(widthInput.value) || 1000;
    const height = parseInt(heightInput.value) || 800;

    chrome.storage.local.set({
      saPopupLink1: link1,
      saPopupLink2: link2,
      saPopupWidth: width,
      saPopupHeight: height
    }, () => {
      statusEl.style.display = "block";
      setTimeout(() => {
        statusEl.style.display = "none";
      }, 2000);
    });
  });
});
