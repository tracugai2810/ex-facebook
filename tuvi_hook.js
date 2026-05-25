// Hook chạy ở MAIN world để vượt qua CSP và chộp lấy ảnh trước khi bị tải về
(function() {
    console.log("[TUVI-HOOK] Đã tiêm mã chặn tải xuống vào MAIN world.");

    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() {
        if (this.href && (this.hasAttribute('download') || this.href.startsWith('blob:') || this.href.startsWith('data:'))) {
            window.postMessage({ type: 'SA_INTERCEPTED_IMAGE', payload: this.href }, '*');
            return; // Ngăn không cho trình duyệt tải xuống
        }
        return origClick.apply(this, arguments);
    };

    const origDispatch = EventTarget.prototype.dispatchEvent;
    EventTarget.prototype.dispatchEvent = function(event) {
        if (this instanceof HTMLAnchorElement && event.type === 'click' && this.href) {
            if (this.hasAttribute('download') || this.href.startsWith('blob:') || this.href.startsWith('data:')) {
                window.postMessage({ type: 'SA_INTERCEPTED_IMAGE', payload: this.href }, '*');
                return false;
            }
        }
        return origDispatch.apply(this, arguments);
    };

    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function() {
        const res = origToDataURL.apply(this, arguments);
        window.postMessage({ type: 'SA_INTERCEPTED_IMAGE', payload: res }, '*');
        return res;
    };

    // --- CHẶN COPY VĂN BẢN ---
    if (navigator.clipboard && navigator.clipboard.writeText) {
        const origWriteText = navigator.clipboard.writeText;
        navigator.clipboard.writeText = function(text) {
            window.postMessage({ type: 'SA_INTERCEPTED_TEXT', payload: text }, '*');
            return Promise.resolve(); // Fake thành công để không bị lỗi
        };
    }

    const origExecCommand = document.execCommand;
    document.execCommand = function(commandId, showUI, value) {
        if (commandId && commandId.toLowerCase() === 'copy') {
            let text = window.getSelection().toString();
            if (!text && document.activeElement && (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT')) {
                const el = document.activeElement;
                text = el.value.substring(el.selectionStart, el.selectionEnd);
            }
            if (text) {
                window.postMessage({ type: 'SA_INTERCEPTED_TEXT', payload: text }, '*');
            }
            return true; // Fake thành công
        }
        return origExecCommand.apply(this, arguments);
    };
})();
